import { performance } from 'node:perf_hooks'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { readEverythingSettings } from './everything-settings.js'
import { createUsageStore, defaultUsageFile } from './usage.js'
import { DEFAULT_ES, describeInstance, runEs, runEsText } from './es.js'
import { collectSearchTools, isObservedSearchTool } from './search-tools.js'
import { formatUsage, USAGE_OUTPUT_SCHEMA } from './usage-format.js'

export const inject = ['tools']

export const name = 'everything-search'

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

  // Observe the three built-in search tools around their dispatch. Own tools are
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
    description: '按名字查找文件，无视文件路径。',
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
    description: '检索文字所在的文件，无视文件类型。',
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
        description: 'Folder to search within. Strongly recommended: it narrows the results and keeps the search fast.',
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
      'Report local usage statistics for five search tools: everything_find, everything_content, glob, grep and web_search. '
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
