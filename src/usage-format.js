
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

export function formatUsage(value) {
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
    'Counts five search tools: glob, grep, web_search, everything_find and everything_content. '
      + 'Status checks do not enter the search counts or logs. '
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

export const USAGE_OUTPUT_SCHEMA = {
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
