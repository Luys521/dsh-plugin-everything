import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** The plugin's own tools whose calls are recorded. `everything_usage` is deliberately absent. */
export const TRACKED_TOOLS = ['everything_find', 'everything_content', 'everything_status']

/** The two Everything search families used by the file-type breakdown. */
export const SEARCH_KINDS = ['find', 'content']

/** How many recent search calls are kept in the state file and in the Settings log. */
export const RECENT_LIMIT = 20

/** Number of local calendar days shown in the Everything usage overview. */
export const OVERVIEW_DAYS = 7

/** Longest stored query text, in characters. Longer input is clipped with an ellipsis. */
export const QUERY_LIMIT = 120

/** Longest stored path, sort or extension filter argument, in characters. */
export const ARG_LIMIT = 240

const STATE_VERSION = 4
const RESULT_UNITS = ['files', 'results', 'sources']

const TOOL_KIND = {
  everything_find: 'find',
  everything_content: 'content',
  everything_status: 'status',
}
const TOOL_FOR_KIND = {
  find: 'everything_find',
  content: 'everything_content',
}

const OUTCOMES = ['hit', 'empty', 'incomplete', 'unknown']
const RECENT_KINDS = ['find', 'content', 'status']

function emptySearchCounter() {
  return {
    calls: 0,
    hitCalls: 0,
    emptyCalls: 0,
    incompleteCalls: 0,
    unknownCalls: 0,
    results: 0,
    totalMs: 0,
  }
}

function emptyTypeBucket() {
  return { hits: 0, calls: 0, totalMs: 0 }
}

function localDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function lastDayKeys(date, count = OVERVIEW_DAYS) {
  const keys = []
  for (let offset = 0; offset < count; offset += 1) {
    keys.push(localDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset)))
  }
  return keys
}

function emptyState(at) {
  return {
    version: STATE_VERSION,
    trackingSince: at,
    updatedAt: at,
    search: {
      find: emptySearchCounter(),
      content: emptySearchCounter(),
    },
    status: { calls: 0, totalMs: 0 },
    lastStatus: null,
    fileTypes: [],
    searchTools: {},
    days: [],
    recent: [],
  }
}

const isFiniteNonNegative = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const hasNumbers = (value, keys) => value !== null && typeof value === 'object'
  && keys.every((key) => isFiniteNonNegative(value[key]))

const SEARCH_KEYS = ['calls', 'hitCalls', 'emptyCalls', 'incompleteCalls', 'unknownCalls', 'results', 'totalMs']
const isSearchCounter = (value) => hasNumbers(value, SEARCH_KEYS)
const isStatusCounter = (value) => hasNumbers(value, ['calls', 'totalMs'])
const isTypeBucket = (value) => hasNumbers(value, ['hits', 'calls', 'totalMs'])

function isFileTypeEntry(value) {
  return value !== null && typeof value === 'object'
    && typeof value.type === 'string'
    && isTypeBucket(value.find)
    && isTypeBucket(value.content)
}

function isFileTypeCount(value) {
  return value !== null && typeof value === 'object'
    && typeof value.type === 'string'
    && isFiniteNonNegative(value.count)
}

function isRecentEntry(entry) {
  if (entry === null || typeof entry !== 'object'
    || typeof entry.at !== 'string'
    || typeof entry.tool !== 'string' || entry.tool.length === 0
    || !OUTCOMES.includes(entry.outcome)
    || !isFiniteNonNegative(entry.durationMs)) return false
  if (entry.query !== undefined && typeof entry.query !== 'string') return false
  if (entry.path !== undefined && typeof entry.path !== 'string') return false
  if (entry.sort !== undefined && typeof entry.sort !== 'string') return false
  if (entry.extensions !== undefined && typeof entry.extensions !== 'string') return false
  if (entry.regex !== undefined && typeof entry.regex !== 'boolean') return false
  if (entry.resultCount !== undefined && !isFiniteNonNegative(entry.resultCount)) return false
  if (entry.resultUnit !== undefined && !RESULT_UNITS.includes(entry.resultUnit)) return false
  if (entry.fileTypes !== undefined
    && (!Array.isArray(entry.fileTypes) || !entry.fileTypes.every(isFileTypeCount))) return false
  return true
}

function isDayBucket(value) {
  return value !== null && typeof value === 'object'
    && typeof value.date === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
    && isSearchCounter(value)
}

function isLastStatus(value) {
  return value === null || (value !== null && typeof value === 'object'
    && typeof value.at === 'string'
    && typeof value.reachable === 'boolean'
    && typeof value.everythingVersion === 'string'
    && isFiniteNonNegative(value.indexedEntries)
    && typeof value.detail === 'string')
}

function isSearchTools(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.values(value).every(isSearchCounter)
}

function hasStateShape(value) {
  return value !== null && typeof value === 'object'
    && typeof value.trackingSince === 'string'
    && typeof value.updatedAt === 'string'
    && isSearchCounter(value.search?.find)
    && isSearchCounter(value.search?.content)
    && isStatusCounter(value.status)
    && isLastStatus(value.lastStatus)
    && Array.isArray(value.fileTypes)
    && value.fileTypes.every(isFileTypeEntry)
    && isSearchTools(value.searchTools)
    && Array.isArray(value.days)
    && value.days.every(isDayBucket)
    && Array.isArray(value.recent)
    && value.recent.every(isRecentEntry)
}

function isState(value) {
  return hasStateShape(value) && value.version === STATE_VERSION
}

function isStateV3(value) {
  return hasStateShape(value) && value.version === 3
}

// --- Version 1 (1.2.0 / 1.3.0) ------------------------------------------------

function isLegacyCounter(value) {
  return hasNumbers(value, ['calls', 'succeeded', 'failed', 'totalMs'])
}

function isLegacyState(value) {
  return value !== null && typeof value === 'object'
    && value.version === 1
    && typeof value.trackingSince === 'string'
    && TRACKED_TOOLS.every((tool) => isLegacyCounter(value.tools?.[tool]))
    && Array.isArray(value.recent)
    && value.recent.every((entry) => entry !== null && typeof entry === 'object'
      && typeof entry.at === 'string'
      && TRACKED_TOOLS.includes(entry.tool)
      && typeof entry.ok === 'boolean'
      && isFiniteNonNegative(entry.durationMs))
}

/**
 * v1 only knew "succeeded / failed" per tool, so its successful search calls
 * cannot be split into hit and empty. Keep their calls, durations and outcome
 * unknown rather than inventing a result count.
 */
function migrateLegacy(value, at, recentLimit) {
  const state = emptyState(at)
  if (typeof value.trackingSince === 'string') state.trackingSince = value.trackingSince
  if (typeof value.updatedAt === 'string') state.updatedAt = value.updatedAt
  for (const kind of SEARCH_KINDS) {
    const tool = TOOL_FOR_KIND[kind]
    const old = value.tools[tool]
    const counter = state.search[kind]
    counter.calls = old.calls
    counter.incompleteCalls = old.failed
    counter.unknownCalls = old.succeeded
    counter.totalMs = old.totalMs
    state.searchTools[tool] = { ...counter }
  }
  state.status.calls = value.tools.everything_status.calls
  state.status.totalMs = value.tools.everything_status.totalMs
  state.recent = value.recent
    .filter((entry) => TOOL_KIND[entry.tool] !== 'status')
    .slice(0, recentLimit)
    .map((entry) => ({
      at: entry.at,
      tool: entry.tool,
      outcome: entry.ok ? 'unknown' : 'incomplete',
      durationMs: roundMs(entry.durationMs),
      resultUnit: 'files',
    }))
  return state
}

// --- Version 2 (1.3.1) -------------------------------------------------------

function isV2RecentEntry(entry) {
  if (entry === null || typeof entry !== 'object'
    || typeof entry.at !== 'string'
    || !RECENT_KINDS.includes(entry.kind)
    || typeof entry.ok !== 'boolean'
    || !isFiniteNonNegative(entry.durationMs)) return false
  if (entry.kind === 'status') return true
  if (!OUTCOMES.includes(entry.outcome)) return false
  if (entry.query !== undefined && typeof entry.query !== 'string') return false
  if (entry.path !== undefined && typeof entry.path !== 'string') return false
  if (entry.sort !== undefined && typeof entry.sort !== 'string') return false
  if (entry.extensions !== undefined && typeof entry.extensions !== 'string') return false
  if (entry.regex !== undefined && typeof entry.regex !== 'boolean') return false
  if (entry.resultCount !== undefined && !isFiniteNonNegative(entry.resultCount)) return false
  if (entry.fileTypes !== undefined
    && (!Array.isArray(entry.fileTypes) || !entry.fileTypes.every(isFileTypeCount))) return false
  return true
}

function isStateV2(value) {
  return value !== null && typeof value === 'object'
    && value.version === 2
    && typeof value.trackingSince === 'string'
    && typeof value.updatedAt === 'string'
    && isSearchCounter(value.search?.find)
    && isSearchCounter(value.search?.content)
    && isStatusCounter(value.status)
    && Array.isArray(value.fileTypes)
    && value.fileTypes.every(isFileTypeEntry)
    && Array.isArray(value.recent)
    && value.recent.every(isV2RecentEntry)
}

/**
 * v2 kept cumulative Everything counters, file types and a mixed recent list.
 * Carry the all-time counters into the generic search-tool map and rebuild the
 * recent list from the search entries only. There is no per-day history in v2,
 * so the seven-day window starts empty instead of inventing timestamps.
 */
function migrateV2(value, at, recentLimit) {
  const state = emptyState(at)
  state.trackingSince = value.trackingSince
  state.updatedAt = value.updatedAt
  state.search = {
    find: { ...value.search.find },
    content: { ...value.search.content },
  }
  state.status = { ...value.status }
  state.fileTypes = value.fileTypes.map((entry) => ({
    type: entry.type,
    find: { ...entry.find },
    content: { ...entry.content },
  }))
  for (const kind of SEARCH_KINDS) {
    state.searchTools[TOOL_FOR_KIND[kind]] = { ...value.search[kind] }
  }
  state.recent = value.recent
    .filter((entry) => entry.kind !== 'status')
    .slice(0, recentLimit)
    .map((entry) => {
      const migrated = {
        at: entry.at,
        tool: TOOL_FOR_KIND[entry.kind],
        outcome: entry.outcome,
        durationMs: entry.durationMs,
        resultUnit: 'files',
      }
      if (entry.query !== undefined) migrated.query = entry.query
      if (entry.path !== undefined) migrated.path = entry.path
      if (entry.sort !== undefined) migrated.sort = entry.sort
      if (entry.extensions !== undefined) migrated.extensions = entry.extensions
      if (entry.regex !== undefined) migrated.regex = entry.regex
      if (entry.resultCount !== undefined) migrated.resultCount = entry.resultCount
      if (entry.fileTypes !== undefined) {
        migrated.fileTypes = entry.fileTypes.map((item) => ({ ...item }))
      }
      return migrated
    })
  return state
}

/**
 * v3 kept one day bucket for every search tool, so those buckets cannot tell
 * Everything searches apart from glob, grep, web_search and the like. Rebuild
 * the Everything-only window from the own search entries in the bounded recent
 * list; that can under-count older calls, but it never attributes another
 * tool's call to Everything.
 */
function migrateV3(value, at, recentLimit) {
  const state = emptyState(at)
  state.trackingSince = value.trackingSince
  state.updatedAt = value.updatedAt
  state.search = {
    find: { ...value.search.find },
    content: { ...value.search.content },
  }
  state.status = { ...value.status }
  state.lastStatus = value.lastStatus === null ? null : { ...value.lastStatus }
  state.fileTypes = value.fileTypes.map((entry) => ({
    type: entry.type,
    find: { ...entry.find },
    content: { ...entry.content },
  }))
  state.searchTools = Object.fromEntries(
    Object.entries(value.searchTools).map(([tool, counter]) => [tool, { ...counter }]),
  )
  state.recent = value.recent.slice(0, recentLimit).map((entry) => {
    const migrated = { ...entry }
    if (Array.isArray(entry.fileTypes)) {
      migrated.fileTypes = entry.fileTypes.map((item) => ({ ...item }))
    }
    return migrated
  })

  // Walk oldest first so addToDay's rolling-window pruning keeps every recent
  // day. Only Everything's own search entries feed the overview.
  const keep = new Set(lastDayKeys(new Date(at), OVERVIEW_DAYS))
  for (const entry of [...state.recent].reverse()) {
    if (entry.tool !== 'everything_find' && entry.tool !== 'everything_content') continue
    const when = new Date(entry.at)
    if (Number.isNaN(when.getTime()) || !keep.has(localDateKey(when))) continue
    addToDay(state, when, entry.outcome, entry.durationMs, entry.outcome === 'hit' ? (entry.resultCount ?? 0) : 0)
  }
  return state
}

const roundMs = (ms) => Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0))

/**
 * File type of a returned path: its lower-cased extension without the dot.
 * A missing or empty extension is represented by the empty string. This works
 * on the path string alone, so it never touches the file system.
 */
export function fileTypeOf(filePath) {
  if (typeof filePath !== 'string') return ''
  const base = filePath.slice(Math.max(filePath.lastIndexOf('\\'), filePath.lastIndexOf('/')) + 1)
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

function countFileTypes(results) {
  const counts = new Map()
  for (const result of results) {
    const type = fileTypeOf(result)
    counts.set(type, (counts.get(type) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
}

function clipText(value, limit) {
  if (typeof value !== 'string') return undefined
  const chars = Array.from(value)
  return chars.length > limit ? `${chars.slice(0, limit).join('')}…` : value
}

function addFileType(state, type, kind, count, durationMs) {
  let entry = state.fileTypes.find((item) => item.type === type)
  if (!entry) {
    entry = { type, find: emptyTypeBucket(), content: emptyTypeBucket() }
    state.fileTypes.push(entry)
  }
  const bucket = entry[kind]
  bucket.hits += count
  bucket.calls += 1
  bucket.totalMs += durationMs
}

function bumpCounter(counter, outcome, durationMs, count = 0) {
  counter.calls += 1
  counter.totalMs += durationMs
  if (outcome === 'hit') {
    counter.hitCalls += 1
    counter.results += count
  } else if (outcome === 'empty') {
    counter.emptyCalls += 1
  } else if (outcome === 'incomplete') {
    counter.incompleteCalls += 1
  } else {
    counter.unknownCalls += 1
  }
}

function toolCounter(state, tool) {
  if (!state.searchTools[tool]) state.searchTools[tool] = emptySearchCounter()
  return state.searchTools[tool]
}

function addToDay(state, when, outcome, durationMs, count) {
  const date = localDateKey(when)
  let day = state.days.find((entry) => entry.date === date)
  if (!day) {
    day = { date, ...emptySearchCounter() }
    state.days.push(day)
  }
  bumpCounter(day, outcome, durationMs, count)
  const keep = new Set(lastDayKeys(when, OVERVIEW_DAYS))
  state.days = state.days.filter((entry) => keep.has(entry.date)).sort((a, b) => a.date.localeCompare(b.date))
}

function contentText(result) {
  if (!Array.isArray(result?.content)) return ''
  return result.content
    .filter((part) => part && part.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text)
    .join('\n')
}

const NO_SEARCH_RESULTS = /\bno (?:results?|matches?|files?|hits?|items?)\b|\bnot found\b|\bfound 0\b|没有找到|未找到|无结果|无匹配/i

/**
 * Turn the structured value of a non-Everything search tool into a result
 * count. The built-in DSH schemas are known: glob.paths, grep.matches and
 * web_search.sources. Unknown search tools fall back to a conservative text
 * check instead of dropping the call.
 */
function summarizeSearchResult(tool, result) {
  const value = result?.value
  if (Array.isArray(value?.paths)) {
    return { count: value.paths.length, unit: 'files', fileTypes: countFileTypes(value.paths) }
  }
  if (Array.isArray(value?.matches)) {
    const paths = value.matches.map((match) => match?.path).filter((path) => typeof path === 'string')
    return {
      count: value.matches.length,
      unit: 'results',
      ...(paths.length === 0 ? {} : { fileTypes: countFileTypes(paths) }),
    }
  }
  if (Array.isArray(value?.sources)) {
    return { count: value.sources.length, unit: 'sources' }
  }
  for (const key of ['results', 'items', 'hits']) {
    if (Array.isArray(value?.[key])) return { count: value[key].length, unit: 'results' }
  }
  if (Array.isArray(value)) return { count: value.length, unit: 'results' }

  const text = contentText(result).trim()
  if (!text || NO_SEARCH_RESULTS.test(text)) return { count: 0, unit: tool === 'web_search' ? 'sources' : 'results' }
  return { count: 1, unit: 'results' }
}

function defaultResultUnit(tool) {
  if (tool === 'everything_find' || tool === 'everything_content' || tool === 'glob') return 'files'
  if (tool === 'web_search') return 'sources'
  return 'results'
}

function queryFromArgs(args) {
  if (typeof args?.query === 'string') return args.query
  if (typeof args?.pattern === 'string') return args.pattern
  if (Array.isArray(args?.queries)) {
    return args.queries.filter((item) => typeof item === 'string').join(' · ')
  }
  return undefined
}

/**
 * Default location of the statistics file: the DSH state directory.
 * `DSH_HOME` is normally set by the host; fall back to the documented
 * `~/.dsh` default when it is missing.
 */
export function defaultUsageFile(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  const home = configured || join(homedir(), '.dsh')
  return join(home, 'state', 'dsh-plugin-everything', 'usage.json')
}

/**
 * Create the local usage recorder for one plugin instance.
 *
 * The store keeps aggregate counters (never result contents or full result
 * lists), per-file-type Everything aggregates, seven local-day buckets, the
 * cumulative counters of every search-related tool, and the 20 most recent
 * search calls with a clipped query and filter summary.
 */
export function createUsageStore({
  filePath,
  now = () => new Date(),
  recentLimit = RECENT_LIMIT,
} = {}) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new TypeError('createUsageStore needs a filePath')
  }

  let state

  const getNow = () => {
    const value = now()
    return value instanceof Date ? new Date(value.getTime()) : new Date(value)
  }
  const nowIso = () => getNow().toISOString()

  function load() {
    if (state) return state
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'))
      if (isState(parsed)) {
        state = { ...parsed, recent: parsed.recent.slice(0, recentLimit) }
        return state
      }
  if (isStateV2(parsed)) {
        state = migrateV2(parsed, nowIso(), recentLimit)
        try {
          persist()
        } catch {
          // Migration in memory still works when the file cannot be rewritten.
        }
        return state
      }
      if (isStateV3(parsed)) {
        state = migrateV3(parsed, nowIso(), recentLimit)
        try {
          persist()
        } catch {
          // Migration in memory still works when the file cannot be rewritten.
        }
        return state
      }
      if (isLegacyState(parsed)) {
        state = migrateLegacy(parsed, nowIso(), recentLimit)
        try {
          persist()
        } catch {
          // Migration in memory still works when the file cannot be rewritten.
        }
        return state
      }
    } catch {
      // A missing, unreadable or malformed file starts a fresh record. A
      // damaged statistics file must never stop a search tool from working.
    }
    state = emptyState(nowIso())
    return state
  }

  function persist() {
    mkdirSync(dirname(filePath), { recursive: true })
    const temp = `${filePath}.${process.pid}.tmp`
    writeFileSync(temp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    renameSync(temp, filePath)
  }

  function buildEntry(tool, outcome, durationMs, resultCount, resultUnit, fileTypes) {
    const entry = { at: nowIso(), tool, outcome, durationMs, resultUnit }
    if (resultCount !== undefined) entry.resultCount = resultCount
    if (Array.isArray(fileTypes) && fileTypes.length > 0) entry.fileTypes = fileTypes
    return entry
  }

  /**
   * Record one completed call of the plugin's own tools. `details` is
   * `{ ok, durationMs, args, result }`. Search calls update the long-term
   * Everything counters, file types, the generic search-tool counters, the
   * current-day Everything overview bucket and the recent search list. The
   * recent entry stores a clipped query/filter summary and type counts, never
   * matched paths.
   */
  function record(tool, details = {}) {
    const kind = TOOL_KIND[tool]
    if (!kind) throw new Error(`unknown tracked tool: ${tool}`)
    const { ok = false, durationMs = 0, args, result } = details ?? {}
    const when = getNow()
    const at = when.toISOString()
    const ms = roundMs(durationMs)
    const current = load()
    current.updatedAt = at

    if (kind === 'status') {
      current.status.calls += 1
      current.status.totalMs += ms
      current.lastStatus = {
        at,
        reachable: Boolean(result?.reachable),
        everythingVersion: typeof result?.everythingVersion === 'string' ? result.everythingVersion : '',
        indexedEntries: isFiniteNonNegative(result?.indexedEntries) ? result.indexedEntries : 0,
        detail: typeof result?.detail === 'string' ? result.detail : (ok ? '' : 'incomplete'),
      }
      persist()
      return
    }

    const succeeded = Boolean(ok)
    const results = succeeded && Array.isArray(result?.results) ? result.results : []
    const count = results.length
    const outcome = !succeeded ? 'incomplete' : (count > 0 ? 'hit' : 'empty')
    const entry = buildEntry(tool, outcome, ms, outcome === 'incomplete' ? undefined : count, 'files')

    bumpCounter(current.search[kind], outcome, ms, count)
    bumpCounter(toolCounter(current, tool), outcome, ms, count)
    addToDay(current, when, outcome, ms, count)

    if (outcome === 'hit') {
      const types = countFileTypes(results)
      for (const item of types) addFileType(current, item.type, kind, item.count, ms)
      if (types.length > 0) entry.fileTypes = types
    }

    const query = clipText(args?.query, QUERY_LIMIT)
    if (query !== undefined) entry.query = query
    const path = clipText(args?.path, ARG_LIMIT)
    if (path) entry.path = path
    if (kind === 'find') {
      if (args?.regex === true) entry.regex = true
      const sort = clipText(args?.sort, ARG_LIMIT)
      if (sort) entry.sort = sort
    } else {
      const extensions = clipText(args?.extensions, ARG_LIMIT)
      if (extensions) entry.extensions = extensions
    }

    current.recent.unshift(entry)
    if (current.recent.length > recentLimit) current.recent.length = recentLimit
    persist()
  }

  /**
   * Record one completed call of any other search-related tool (for example
   * glob, grep, web_search or search_context). Generic tools never update the
   * Everything-specific file-type history or the Everything-only seven-day
   * overview; their per-call file types are kept only in the bounded recent
   * list.
   */
  function recordSearch(tool, details = {}) {
    if (TRACKED_TOOLS.includes(tool)) return record(tool, details)
    if (typeof tool !== 'string' || !tool) throw new Error('recordSearch needs a tool name')
    const { ok = false, durationMs = 0, args, result } = details ?? {}
    const when = getNow()
    const at = when.toISOString()
    const ms = roundMs(durationMs)
    const current = load()
    current.updatedAt = at

    let outcome
    let count
    let unit = defaultResultUnit(tool)
    let fileTypes
    if (!ok) {
      outcome = 'incomplete'
    } else {
      const summary = summarizeSearchResult(tool, result)
      count = summary.count
      unit = summary.unit
      fileTypes = summary.fileTypes
      outcome = count > 0 ? 'hit' : 'empty'
    }

    bumpCounter(toolCounter(current, tool), outcome, ms, count ?? 0)

    const entry = buildEntry(tool, outcome, ms, outcome === 'incomplete' ? undefined : count, unit, fileTypes)
    const query = clipText(queryFromArgs(args), QUERY_LIMIT)
    if (query !== undefined) entry.query = query
    const path = clipText(args?.path, ARG_LIMIT)
    if (path) entry.path = path

    current.recent.unshift(entry)
    if (current.recent.length > recentLimit) current.recent.length = recentLimit
    persist()
  }

  const cloneRecent = (entry) => {
    const clone = { ...entry }
    if (Array.isArray(entry.fileTypes)) {
      clone.fileTypes = entry.fileTypes.map((item) => ({ ...item }))
    }
    return clone
  }

  const decorateSearch = (counter) => ({
    ...counter,
    averageMs: counter.calls === 0 ? 0 : Math.round(counter.totalMs / counter.calls),
  })

  const decorateBucket = (bucket) => ({
    ...bucket,
    averageMs: bucket.calls === 0 ? 0 : Math.round(bucket.totalMs / bucket.calls),
  })

  /**
   * Build the JSON sent to the Settings page and returned by everything_usage.
   * `searchTools` is the live list of search-related tools (name + optional
   * fallback description); its length determines how many rows the UI renders.
   * When the caller omits it, only tools that have recorded calls are listed.
   */
  function snapshot(options = {}) {
    const { searchTools = [], generatedAt } = options ?? {}
    const current = load()
    const now = getNow()
    let generated = now
    if (generatedAt !== undefined) {
      const requested = generatedAt instanceof Date ? new Date(generatedAt.getTime()) : new Date(generatedAt)
      if (!Number.isNaN(requested.getTime())) generated = requested
    }

    const byCallType = SEARCH_KINDS.map((kind) => ({ kind, ...decorateSearch(current.search[kind]) }))
    const summed = emptySearchCounter()
    for (const kind of SEARCH_KINDS) {
      for (const key of Object.keys(summed)) summed[key] += current.search[kind][key]
    }
    const fileTypes = current.fileTypes
      .map((entry) => ({
        type: entry.type,
        totalHits: entry.find.hits + entry.content.hits,
        find: decorateBucket(entry.find),
        content: decorateBucket(entry.content),
      }))
      .sort((a, b) => b.totalHits - a.totalHits || a.type.localeCompare(b.type))

    const windowKeys = new Set(lastDayKeys(generated, OVERVIEW_DAYS))
    const week = emptySearchCounter()
    for (const day of current.days) {
      if (!windowKeys.has(day.date)) continue
      for (const key of Object.keys(week)) week[key] += day[key]
    }
    const sortedWindow = [...windowKeys].sort()

    const descriptors = []
    const seen = new Set()
    const provided = Array.isArray(searchTools) ? searchTools : []
    for (const item of provided) {
      const name = typeof item === 'string' ? item : item?.name
      if (typeof name !== 'string' || !name || seen.has(name)) continue
      seen.add(name)
      descriptors.push({
        name,
        description: typeof item === 'object' && typeof item?.description === 'string' ? item.description : '',
      })
    }
    if (descriptors.length === 0) {
      for (const name of Object.keys(current.searchTools)) {
        descriptors.push({ name, description: '' })
      }
    }
    const listed = new Set(descriptors.map((item) => item.name))
    const searchCalls = descriptors.reduce(
      (sum, item) => sum + (current.searchTools[item.name]?.calls ?? 0), 0)
    const tools = descriptors.map((item) => {
      const stats = decorateSearch(current.searchTools[item.name] ?? emptySearchCounter())
      return {
        ...item,
        ...stats,
        callShare: searchCalls === 0 ? 0 : stats.calls / searchCalls,
        hitRate: stats.calls === 0 ? 0 : stats.hitCalls / stats.calls,
      }
    })

    return {
      trackingSince: current.trackingSince,
      generatedAt: generated.toISOString(),
      total: decorateSearch(summed),
      byCallType,
      fileTypes,
      statusChecks: {
        ...current.status,
        averageMs: current.status.calls === 0
          ? 0
          : Math.round(current.status.totalMs / current.status.calls),
      },
      // Keep the shape stable for the tool-output schema. `at` is empty until
      // a real everything_status call has been recorded.
      lastStatus: current.lastStatus === null
        ? { at: '', reachable: false, everythingVersion: '', indexedEntries: 0, detail: '' }
        : { ...current.lastStatus },
      overview7d: {
        days: OVERVIEW_DAYS,
        from: sortedWindow[0],
        to: sortedWindow[sortedWindow.length - 1],
        ...decorateSearch(week),
      },
      searchTools: tools,
      recent: current.recent.filter((entry) => listed.has(entry.tool)).map(cloneRecent),
    }
  }

  return { filePath, record, recordSearch, snapshot }
}
