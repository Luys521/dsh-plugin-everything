import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

/** The tools whose calls are counted. `everything_usage` is deliberately absent. */
export const TRACKED_TOOLS = ['everything_find', 'everything_content', 'everything_status']

/** How many recent calls are kept in the state file and returned by `everything_usage`. */
export const RECENT_LIMIT = 20

const STATE_VERSION = 1

function emptyCounter() {
  return { calls: 0, succeeded: 0, failed: 0, totalMs: 0 }
}

function emptyState(at) {
  return {
    version: STATE_VERSION,
    trackingSince: at,
    updatedAt: at,
    tools: Object.fromEntries(TRACKED_TOOLS.map((tool) => [tool, emptyCounter()])),
    recent: [],
  }
}

function isCounter(value) {
  return value !== null && typeof value === 'object'
    && ['calls', 'succeeded', 'failed', 'totalMs'].every(
      (key) => typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= 0,
    )
}

function isState(value) {
  return value !== null && typeof value === 'object'
    && value.version === STATE_VERSION
    && typeof value.trackingSince === 'string'
    && TRACKED_TOOLS.every((tool) => isCounter(value.tools?.[tool]))
    && Array.isArray(value.recent)
    && value.recent.every(
      (entry) => entry !== null && typeof entry === 'object'
        && typeof entry.at === 'string'
        && TRACKED_TOOLS.includes(entry.tool)
        && typeof entry.ok === 'boolean'
        && typeof entry.durationMs === 'number' && Number.isFinite(entry.durationMs) && entry.durationMs >= 0,
    )
}

const roundMs = (ms) => Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0))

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
 * The store keeps only counters and (time, tool, ok, duration) entries. Query
 * text, arguments, paths and results never reach the file. It is deliberately
 * synchronous and serialized by the JavaScript event loop: one small atomic
 * rename per recorded call is cheaper than coordinating concurrent writes.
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

  const nowIso = () => {
    const value = now()
    return (value instanceof Date ? value : new Date(value)).toISOString()
  }

  function load() {
    if (state) return state
    try {
      const parsed = JSON.parse(readFileSync(filePath, 'utf8'))
      if (isState(parsed)) {
        state = { ...parsed, recent: parsed.recent.slice(0, recentLimit) }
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

  function record(tool, ok, durationMs) {
    if (!TRACKED_TOOLS.includes(tool)) throw new Error(`unknown tracked tool: ${tool}`)
    const at = nowIso()
    const ms = roundMs(durationMs)
    const current = load()
    const counter = current.tools[tool]
    counter.calls += 1
    if (ok) counter.succeeded += 1
    else counter.failed += 1
    counter.totalMs += ms
    current.updatedAt = at
    current.recent.unshift({ at, tool, ok: Boolean(ok), durationMs: ms })
    if (current.recent.length > recentLimit) current.recent.length = recentLimit
    persist()
  }

  function snapshot(generatedAt = nowIso()) {
    const current = load()
    const byTool = TRACKED_TOOLS.map((tool) => {
      const counter = current.tools[tool]
      return {
        tool,
        calls: counter.calls,
        succeeded: counter.succeeded,
        failed: counter.failed,
        totalMs: counter.totalMs,
        averageMs: counter.calls === 0 ? 0 : Math.round(counter.totalMs / counter.calls),
      }
    })
    const total = { calls: 0, succeeded: 0, failed: 0, totalMs: 0 }
    for (const item of byTool) {
      total.calls += item.calls
      total.succeeded += item.succeeded
      total.failed += item.failed
      total.totalMs += item.totalMs
    }
    return {
      trackingSince: current.trackingSince,
      generatedAt,
      total: {
        ...total,
        averageMs: total.calls === 0 ? 0 : Math.round(total.totalMs / total.calls),
      },
      byTool,
      recent: current.recent.map((entry) => ({ ...entry })),
    }
  }

  return { filePath, record, snapshot }
}
