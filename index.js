import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { promisify } from 'node:util'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { readEverythingSettings } from './everything-settings.js'
import { createUsageStore, defaultUsageFile } from './usage.js'

const execFileAsync = promisify(execFile)

export const inject = ['tools']

export const name = 'everything-search'

/**
 * The default ES binary location: the per-user WindowsApps folder, which ES's
 * installer puts on PATH but which execFile cannot resolve by bare name.
 * Resolved at load time from the environment so the plugin works under any user
 * profile; config.esPath overrides it.
 */
const DEFAULT_ES = join(
  process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'),
  'Microsoft',
  'WindowsApps',
  'es.exe',
)

/**
 * Name the target instance for messages: the default instance has no name.
 */
function describeInstance(config) {
  return config.instanceName ? ` for instance "${config.instanceName}"` : ''
}

/**
 * Run one ES query and return its result paths as UTF-8 strings.
 *
 * ES writes results to stdout in the console code page, which mangles any
 * non-ASCII path. Exporting to a UTF-8 JSON file instead keeps every path
 * intact, so every query goes through that route; the temp file is always
 * removed.
 */
async function runEs(config, args, signal) {
  const esPath = config.esPath || DEFAULT_ES
  const dir = await mkdtemp(join(tmpdir(), 'dsh-es-'))
  const outFile = join(dir, 'out.json')
  const argv = [
    ...(config.instanceName ? ['-instance', config.instanceName] : []),
    '-timeout', String(config.ipcTimeoutMs),
    ...args,
    '-export-json', outFile,
    '-utf8-bom',
  ]
  try {
    await execFileAsync(esPath, argv, {
      encoding: 'buffer',
      maxBuffer: config.maxBufferBytes,
      signal,
      windowsHide: true,
    })
    const text = await readFile(outFile, { encoding: 'utf8' })
    return parseExportedPaths(text)
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    // A missing output file on a non-zero exit means the export never ran; ES
    // reports that through its exit code, so surface it rather than the ENOENT.
    if (error?.code === 'ENOENT' && error?.syscall === 'open') {
      throw new Error(`ES did not write results${describeInstance(config)}.`)
    }
    const code = typeof error?.code === 'number' ? error.code : null
    const stderr = error?.stderr ? Buffer.from(error.stderr).toString('utf8').trim() : ''
    const hint =
      code === 8
        ? `Everything IPC not found${describeInstance(config)}. Everything must be running.`
        : stderr || error?.message || 'unknown ES failure'
    const err = new Error(hint)
    err.esExitCode = code
    throw err
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

/**
 * Run one ES command whose answer is plain ASCII text on stdout, such as the
 * version or a result count. Result-export switches do not apply here.
 */
async function runEsText(config, args, signal) {
  const esPath = config.esPath || DEFAULT_ES
  const argv = [
    ...(config.instanceName ? ['-instance', config.instanceName] : []),
    '-timeout', String(config.ipcTimeoutMs),
    ...args,
  ]
  try {
    const { stdout } = await execFileAsync(esPath, argv, {
      encoding: 'buffer',
      maxBuffer: config.maxBufferBytes,
      signal,
      windowsHide: true,
    })
    return stdout.toString('utf8')
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    const code = typeof error?.code === 'number' ? error.code : null
    const stderr = error?.stderr ? Buffer.from(error.stderr).toString('utf8').trim() : ''
    const hint =
      code === 8
        ? `Everything IPC not found${describeInstance(config)}. Everything must be running.`
        : stderr || error?.message || 'unknown ES failure'
    const err = new Error(hint)
    err.esExitCode = code
    throw err
  }
}

/**
 * Turn an ES JSON export into plain paths.
 *
 * ES writes a JSON array spread over lines: the opening bracket shares the
 * first object's line and the closing bracket shares the last one, with a
 * trailing comma on every object but the last. Stripping that framing per line
 * recovers one object per line, and a malformed line is skipped rather than
 * discarding the whole result.
 */
function parseExportedPaths(text) {
  const cleaned = text.replace(/^\uFEFF/, '').trim()
  if (!cleaned) return []
  // A single-object export may omit the array framing entirely, so fall back to
  // the whole text when it parses as one JSON value.
  if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
    try {
      const list = JSON.parse(cleaned)
      if (Array.isArray(list)) {
        return list.map((item) => item?.filename).filter((p) => typeof p === 'string')
      }
    } catch {
      // Fall through to line-by-line recovery below.
    }
  }
  const paths = []
  for (const raw of cleaned.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line) continue
    if (line.startsWith('[')) line = line.slice(1).trim()
    if (line.endsWith(']')) line = line.slice(0, -1).trim()
    if (line.endsWith(',')) line = line.slice(0, -1).trim()
    if (!line.startsWith('{') || !line.endsWith('}')) continue
    try {
      const record = JSON.parse(line)
      if (typeof record.filename === 'string') paths.push(record.filename)
    } catch {
      // Keep the other lines; one damaged record does not void the export.
    }
  }
  return paths
}

// Short labels for the search-related tools we know today. The Settings page is
// driven by the live registry, not by this list: a known tool that is not
// registered is omitted, and another active search-like tool is still counted.
const SEARCH_TOOL_LABELS = new Map([
  ['glob', '按文件名或路径查找'],
  ['grep', '按正则搜索文件内容'],
  ['web_search', '联网搜索'],
  ['everything_content', '用 Everything 按文字搜索'],
  ['everything_find', '用 Everything 按文件名或路径查找'],
  ['search_context', '检索压缩后的会话记录'],
])
const SEARCH_TOOL_ORDER = ['glob', 'grep', 'web_search', 'everything_content', 'everything_find', 'search_context']
const OWN_RECORDED_TOOLS = new Set(['everything_find', 'everything_content', 'everything_status', 'everything_usage'])
const SEARCH_TOOL_NAME = /(?:^|[_-])(?:search|grep|glob)(?:[_-]|$)/i

function isSearchToolName(name) {
  return SEARCH_TOOL_LABELS.has(name) || SEARCH_TOOL_NAME.test(name)
}

function isObservedSearchTool(name) {
  return !OWN_RECORDED_TOOLS.has(name) && isSearchToolName(name)
}

function shortDescription(value) {
  const first = typeof value === 'string' ? value.trim().split(/\r?\n/, 1)[0].trim() : ''
  const chars = Array.from(first)
  return chars.length > 70 ? `${chars.slice(0, 70).join('')}…` : first
}

/**
 * Search-related tools visible to this plugin at this moment. Everything's own
 * two search tools are always included (their calls are always recorded); all
 * others come from the live tool registry. That keeps the Settings table
 * adaptive: installing or disabling a search tool changes its rows.
 */
function collectSearchTools(ctx) {
  const found = new Map()
  const add = (definitions) => {
    for (const definition of definitions) {
      const toolName = definition?.name
      if (typeof toolName !== 'string' || !isSearchToolName(toolName)) continue
      const description = SEARCH_TOOL_LABELS.get(toolName) || shortDescription(definition.description) || toolName
      found.set(toolName, { name: toolName, description })
    }
  }
  const addScope = (scope) => {
    try {
      add(scope === undefined ? ctx.tools.getAll() : ctx.tools.getAll(scope))
    } catch {
      // Keep the remaining scopes (and the two own Everything search tools)
      // when one registry lookup is temporarily unavailable; usage statistics
      // must never block a search.
    }
  }
  // The unscoped root holds global registrations. Per-agent tools (the
  // built-in glob/grep/web_search providers, for example) are only returned
  // when getAll() receives the live Agent that sees them.
  addScope()
  try {
    const agents = typeof ctx.get === 'function' ? ctx.get('agents') : undefined
    if (agents && typeof agents.list === 'function') {
      for (const agent of agents.list()) addScope(agent)
    }
  } catch {
    // The agent service is optional for the Settings page.
  }
  for (const toolName of ['everything_find', 'everything_content']) {
    if (!found.has(toolName)) {
      found.set(toolName, { name: toolName, description: SEARCH_TOOL_LABELS.get(toolName) })
    }
  }
  const rank = (toolName) => {
    const index = SEARCH_TOOL_ORDER.indexOf(toolName)
    return index === -1 ? SEARCH_TOOL_ORDER.length : index
  }
  return [...found.values()]
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
}

const usageDuration = (value, hasData) => (hasData ? `${value} ms` : '—')
const usageFileType = (type) => (type === '' ? '(no extension)' : type)

function formatUsageRecent(entry) {
  const parts = [
    `- ${entry.at} ${entry.tool} ${entry.outcome}`,
    `${entry.durationMs} ms`,
  ]
  if (entry.query !== undefined) parts.push(`query=${JSON.stringify(entry.query)}`)
  if (entry.path !== undefined) parts.push(`path=${JSON.stringify(entry.path)}`)
  if (entry.extensions !== undefined) parts.push(`extensions=${JSON.stringify(entry.extensions)}`)
  if (entry.regex === true) parts.push('regex')
  if (entry.sort !== undefined) parts.push(`sort=${JSON.stringify(entry.sort)}`)
  if (entry.resultCount !== undefined) {
    parts.push(`${entry.resultCount} returned ${entry.resultUnit || 'results'}`)
  }
  if (Array.isArray(entry.fileTypes) && entry.fileTypes.length > 0) {
    parts.push(`types: ${entry.fileTypes.map((item) => `${usageFileType(item.type)}×${item.count}`).join(', ')}`)
  }
  return parts.join('; ')
}

function formatUsage(value) {
  const total = value.total
  const timedCalls = total.hitCalls + total.emptyCalls + total.unknownCalls
  const legacy = total.unknownCalls > 0 ? `, ${total.unknownCalls} legacy unclassified` : ''
  const week = value.overview7d
  const weekCalls = week.hitCalls + week.emptyCalls + week.unknownCalls
  const lines = [
    `Local search usage statistics (as of ${value.generatedAt}):`,
    `Everything usage overview — last 7 days (${week.from} to ${week.to}): ${week.calls} calls, `
      + `${week.hitCalls} with results, ${week.emptyCalls} empty, ${week.incompleteCalls} incomplete, `
      + `${week.unknownCalls} legacy unclassified; ${week.results} returned results; `
      + `average ${usageDuration(week.averageMs, weekCalls > 0)}.`,
    `All recorded Everything searches since ${value.trackingSince}: ${total.calls} calls, `
      + `${total.hitCalls} with results, ${total.emptyCalls} empty, `
      + `${total.incompleteCalls} incomplete${legacy}; ${total.results} returned files; `
      + `average ${usageDuration(total.averageMs, timedCalls + total.incompleteCalls > 0)}.`,
  ]
  for (const item of value.byCallType) {
    const timed = item.hitCalls + item.emptyCalls + item.unknownCalls
    const itemLegacy = item.unknownCalls > 0 ? `, ${item.unknownCalls} legacy unclassified` : ''
    lines.push(
      `- ${item.kind}: ${item.calls} calls, ${item.hitCalls} with results, ${item.emptyCalls} empty, `
        + `${item.incompleteCalls} incomplete${itemLegacy}; ${item.results} returned files; `
        + `average ${usageDuration(item.averageMs, timed > 0)}`,
    )
  }
  if (value.fileTypes.length === 0) {
    lines.push('File types: no returned file entries recorded yet.')
  } else {
    lines.push(
      'File types (returned files, cumulative; a call is counted in each type it returned and its '
        + 'duration is counted for each of those types):',
    )
    for (const item of value.fileTypes) {
      lines.push(
        `- ${usageFileType(item.type)}: ${item.totalHits} hit(s); find ${item.find.hits} hits in `
          + `${item.find.calls} call(s), average ${usageDuration(item.find.averageMs, item.find.calls > 0)}; `
          + `content ${item.content.hits} hits in ${item.content.calls} call(s), average `
          + `${usageDuration(item.content.averageMs, item.content.calls > 0)}`,
      )
    }
  }
  lines.push(value.statusChecks.calls === 0
    ? 'Status checks: none yet.'
    : `Status checks: ${value.statusChecks.calls} calls, average ${value.statusChecks.averageMs} ms.`)
  lines.push('Search tools (live registry; zero-call tools are listed too):')
  if (value.searchTools.length === 0) lines.push('- none')
  else {
    for (const item of value.searchTools) {
      lines.push(
        `- ${item.name} (${item.description}): ${item.calls} calls, ${item.hitCalls} with results, `
          + `${item.emptyCalls} empty, ${item.incompleteCalls} incomplete; `
          + `share ${(item.callShare * 100).toFixed(1)}%, hit rate ${item.calls === 0 ? '—' : `${(item.hitRate * 100).toFixed(1)}%`}, `
          + `average ${usageDuration(item.averageMs, item.calls > 0)}`,
      )
    }
  }
  lines.push(value.everythingSettings?.available
    ? 'Everything settings: read from Everything.ini (read-only).'
    : 'Everything settings: Everything.ini is unavailable.')
  lines.push(`Recent search calls (newest first, ${value.recent.length} shown):`)
  if (value.recent.length === 0) lines.push('- none')
  else for (const entry of value.recent) lines.push(formatUsageRecent(entry))
  lines.push(
    'Counts every search-related tool visible to this plugin (Everything searches, glob, grep, web_search and '
      + 'other active search tools such as search_context); status checks do not enter the search counts or logs. '
      + 'The Everything usage overview counts only everything_find and everything_content, not other search tools. '
      + 'everything_usage is not counted.',
  )
  return lines.join('\n')
}

const USAGE_SEARCH_PROPERTIES = {
  calls: { type: 'number' },
  hitCalls: { type: 'number' },
  emptyCalls: { type: 'number' },
  incompleteCalls: { type: 'number' },
  unknownCalls: { type: 'number' },
  results: { type: 'number' },
  totalMs: { type: 'number' },
  averageMs: { type: 'number' },
}

const USAGE_SEARCH_SCHEMA = {
  type: 'object',
  properties: USAGE_SEARCH_PROPERTIES,
  additionalProperties: false,
}

const USAGE_TYPE_BUCKET_SCHEMA = {
  type: 'object',
  properties: {
    hits: { type: 'number' },
    calls: { type: 'number' },
    totalMs: { type: 'number' },
    averageMs: { type: 'number' },
  },
  additionalProperties: false,
}

const USAGE_TOOL_ROW_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    ...USAGE_SEARCH_PROPERTIES,
    callShare: { type: 'number' },
    hitRate: { type: 'number' },
  },
  additionalProperties: false,
}

const USAGE_LAST_STATUS_SCHEMA = {
  type: 'object',
  properties: {
    at: { type: 'string' },
    reachable: { type: 'boolean' },
    everythingVersion: { type: 'string' },
    indexedEntries: { type: 'number' },
    detail: { type: 'string' },
  },
  additionalProperties: false,
}

const USAGE_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    trackingSince: { type: 'string' },
    generatedAt: { type: 'string' },
    total: USAGE_SEARCH_SCHEMA,
    byCallType: {
      type: 'array',
      items: {
        type: 'object',
        properties: { kind: { type: 'string' }, ...USAGE_SEARCH_PROPERTIES },
        additionalProperties: false,
      },
    },
    fileTypes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          totalHits: { type: 'number' },
          find: USAGE_TYPE_BUCKET_SCHEMA,
          content: USAGE_TYPE_BUCKET_SCHEMA,
        },
        additionalProperties: false,
      },
    },
    statusChecks: {
      type: 'object',
      properties: {
        calls: { type: 'number' },
        totalMs: { type: 'number' },
        averageMs: { type: 'number' },
      },
      additionalProperties: false,
    },
    lastStatus: USAGE_LAST_STATUS_SCHEMA,
    overview7d: {
      type: 'object',
      properties: {
        days: { type: 'number' },
        from: { type: 'string' },
        to: { type: 'string' },
        ...USAGE_SEARCH_PROPERTIES,
      },
      additionalProperties: false,
    },
    searchTools: {
      type: 'array',
      items: USAGE_TOOL_ROW_SCHEMA,
    },
    everythingSettings: { type: 'object', additionalProperties: true },
    recent: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          at: { type: 'string' },
          tool: { type: 'string' },
          durationMs: { type: 'number' },
          outcome: { type: 'string' },
          resultUnit: { type: 'string' },
          query: { type: 'string' },
          path: { type: 'string' },
          sort: { type: 'string' },
          extensions: { type: 'string' },
          regex: { type: 'boolean' },
          resultCount: { type: 'number' },
          fileTypes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                count: { type: 'number' },
              },
              additionalProperties: false,
            },
          },
        },
        additionalProperties: false,
      },
    },
  },
  additionalProperties: false,
}

export function apply(ctx, config) {
  const settings = {
    esPath: DEFAULT_ES,
    instanceName: '',
    ipcTimeoutMs: 10000,
    maxResults: 200,
    maxBufferBytes: 32 * 1024 * 1024,
    ...config,
  }

  const usage = createUsageStore({
    filePath: settings.usageFile || defaultUsageFile(),
  })

  const snapshot = () => ({
    ...usage.snapshot({ searchTools: collectSearchTools(ctx) }),
    everythingSettings: readEverythingSettings(),
  })

  // Observe the other search-related tools around their dispatch. Own tools are
  // recorded inside `tracked` below; skipping them here avoids double counts.
  // The wrapper only times next(); the tool result and errors are untouched.
  ctx.on('tools/execute', async (exec, next) => {
    if (!isObservedSearchTool(exec.name)) return next()
    const started = performance.now()
    let ok = false
    let result
    try {
      result = await next()
      ok = !result.isError
      return result
    } finally {
      try {
        usage.recordSearch(exec.name, {
          ok,
          durationMs: performance.now() - started,
          args: exec.arguments,
          result,
        })
      } catch {
        // Statistics are best-effort; never change the observed tool outcome.
      }
    }
  })

  // Statistics are best-effort: a failed local write must never break a search.
  const tracked = (toolName, execute) => async (args, exec) => {
    const started = performance.now()
    let ok = false
    let result
    try {
      result = await execute(args, exec)
      ok = true
      return result
    } finally {
      try {
        usage.record(toolName, {
          ok,
          durationMs: performance.now() - started,
          args,
          result,
        })
      } catch {
        // Ignore statistics failures; the tool result or error stays intact.
      }
    }
  }

  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'everything_find',
    description:
      'Find files and folders anywhere on this machine by name, path, extension, size, date, or attributes. '
      + 'Reach for this first whenever you need to locate a file: do not recurse with glob, Get-ChildItem, os.walk '
      + 'or a directory listing to find one. Recursion only sees directories you already guessed, and it is slow. '
      + 'Everything keeps an NTFS index of every file, so this answers in milliseconds without walking directories — '
      + 'it is the fastest way to locate something whose location you do not know, and it reaches every drive at once. '
      + 'An empty result is evidence too: it means the name is absent from the indexed volumes, so report the scope '
      + 'you searched and the count rather than concluding from a single directory. '
      + 'The query language goes far beyond filenames: '
      + '"ext:docx;xlsx report" for Office files, "dm:today" or "dm:2026-11" for dated changes, '
      + '"size:>100mb" for large files, "dupe:size" to find files sharing a size, "/ad" for folders only, '
      + '"!ext:tmp" to exclude noise, "parent:E:\\JX" for direct children. '
      + 'Use everything_content instead when you need to match text inside files.',
    parameters: {
      query: {
        type: 'string',
        required: true,
        description:
          'Everything search syntax. Bare text matches filenames; combine with spaces (AND), | (OR), ! (NOT). '
          + 'Examples: "*.md", "ext:docx;pdf", "\\downloads", "dm:today *.pdf", "size:>1gb", "dupe:size", '
          + '"child:*.mp4" for folders containing mp4s, "/ad" for folders only.',
      },
      path: {
        type: 'string',
        description:
          'Restrict results to this folder. Strongly recommended: it turns a whole-disk scan into a subtree scan and keeps unrelated hits out.',
      },
      limit: {
        type: 'number',
        description: `Maximum results to return. Defaults to ${settings.maxResults}.`,
      },
      sort: {
        type: 'string',
        description: 'Optional sort property, e.g. name, path, size, date-modified. Prefix with "-" for descending, e.g. "-size".',
      },
      regex: {
        type: 'boolean',
        description: 'Treat query as a PCRE regular expression matched against the filename.',
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          results: { type: 'array', items: { type: 'string' } },
          count: { type: 'number' },
        },
        additionalProperties: false,
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.count === 0
          ? 'No files found.'
          : `${value.count} result(s):\n${value.results.join('\n')}`,
      }],
    },
    execute: tracked('everything_find', async (args, exec) => {
      const limit = Math.max(1, Math.min(2000, Math.floor(args.limit ?? settings.maxResults)))
      const argv = ['-n', String(limit)]
      if (args.path) argv.push('-path', args.path)
      if (args.sort) argv.push('-sort', args.sort.replace(/^-/, ''))
      if (args.sort?.startsWith('-')) argv.push('-sort-descending')
      // Regex and plain queries take different ES paths: the -regex switch and
      // the inline regex: modifier behave differently, and the modifier is the
      // one that keeps working alongside other Everything syntax.
      argv.push('-search', args.regex ? `regex:${args.query}` : args.query)

      const results = await runEs(settings, argv, exec.signal)
      return { results, count: results.length }
    }),
  })))

  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'everything_content',
    description:
      'Find which files contain given text, across a folder or the whole machine and across every drive. '
      + 'Unlike a plain text search, Everything routes each file through the system IFilters, so it reads inside '
      + 'Word documents, PDFs, Excel sheets and other container formats that a byte-level search cannot open. '
      + 'Typical uses: which report mentions a project name, which spreadsheets contain an account number, '
      + 'which contracts mention a clause, which document has a person\'s name. '
      + 'It answers which files contain the text, not where inside them, so follow up with a line search when you need '
      + 'the matching lines themselves. It also reads container formats a byte-level search cannot open, which a plain '
      + 'text search will miss entirely. '
      + 'Narrow the search with path, extensions, or a size or date filter to keep it fast.',
    parameters: {
      query: {
        type: 'string',
        required: true,
        description:
          'Text to find inside files. Prefer a short word or two: long runs of underscores or punctuation get split differently '
          + 'and fall back to a slow read-every-file scan that may also miss. Multiple words are all required.',
      },
      path: {
        type: 'string',
        description: 'Folder to search within. Strongly recommended; narrows the scan before any file is opened.',
      },
      extensions: {
        type: 'string',
        description:
          'Restrict to these extensions, without dots, e.g. "docx;pdf" or "md;txt". '
          + 'The most effective way to keep a document search fast.',
      },
      limit: {
        type: 'number',
        description: `Maximum results. Defaults to ${Math.min(50, settings.maxResults)}.`,
      },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          results: { type: 'array', items: { type: 'string' } },
          count: { type: 'number' },
        },
        additionalProperties: false,
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.count === 0
          ? 'No files matched the content.'
          : `${value.count} file(s) contain the text:\n${value.results.join('\n')}`,
      }],
    },
    execute: tracked('everything_content', async (args, exec) => {
      const limit = Math.max(1, Math.min(500, Math.floor(args.limit ?? Math.min(50, settings.maxResults))))
      const terms = []
      if (args.extensions) terms.push(`ext:${args.extensions.replace(/\*/g, '').replace(/^\.+/, '').replace(/[;,]+/g, ';')}`)
      terms.push(`content:${args.query}`)

      const argv = ['-n', String(limit), '-search', terms.join(' ')]
      if (args.path) argv.push('-path', args.path)

      const results = await runEs(settings, argv, exec.signal)
      return { results, count: results.length }
    }),
  })))

  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'everything_status',
    description:
      'Report whether the Everything index is reachable and how large it is. Use it to diagnose a failed everything_find or everything_content call before falling back to slower tools.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        properties: {
          reachable: { type: 'boolean' },
          everythingVersion: { type: 'string' },
          indexedEntries: { type: 'number' },
          detail: { type: 'string' },
        },
        additionalProperties: false,
      },
      render: (_args, value) => [{
        type: 'text',
        text: value.reachable
          ? `Everything ${value.everythingVersion} reachable${describeInstance(settings)}, ${value.indexedEntries} entries indexed.`
          : `Everything unreachable: ${value.detail}`,
      }],
    },
    execute: tracked('everything_status', async (_args, exec) => {
      try {
        const version = (await runEsText(settings, ['-get-everything-version'], exec.signal)).trim()
        const total = (await runEsText(settings, ['-get-result-count', '*'], exec.signal)).trim()
        return {
          reachable: true,
          everythingVersion: version,
          indexedEntries: Number(total) || 0,
          detail: 'ok',
        }
      } catch (error) {
        return {
          reachable: false,
          everythingVersion: '',
          indexedEntries: 0,
          detail: error?.message || String(error),
        }
      }
    }),
  })))

  ctx.effect(() => ctx.tools.register(defineTool({
    name: 'everything_usage',
    description:
      'Report local usage statistics for search-related tools: everything_find, everything_content, and the other '
      + 'active search tools in this DSH installation such as glob, grep, web_search and search_context. '
      + 'Returns an Everything-only last-7-day usage overview, call counts, shares and hit rates by tool, '
      + 'with-results/empty/incomplete counts by Everything search type, '
      + 'returned file counts, cumulative hit counts and average durations by returned file type, status checks, '
      + 'a read-only summary of current Everything settings, '
      + 'and the 20 most recent search calls with their clipped query and filter summary. '
      + 'Read-only; nothing is added to the conversation automatically. Call it only when the user asks about usage '
      + 'or when diagnosing this plugin. everything_usage does not count itself.',
    parameters: {},
    output: {
      schema: USAGE_OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: formatUsage(value) }],
    },
    async execute() {
      return snapshot()
    },
  })))

  // Read-only data source for the Settings page. Connection owns authentication
  // and route matching; keeping this optional lets host-only profiles use the
  // tools without a web client service.
  ctx.inject(['connection'], (scope) => {
    scope.effect(() => scope.connection.fetch.register({
      path: '/api/dsh-plugin-everything/usage',
      methods: ['GET'],
      requestBody: 'buffered',
      fetch: () => Promise.resolve(Response.json(snapshot(), {
        headers: { 'cache-control': 'no-store' },
      })),
    }), 'everything-search: usage route')
  })
}
