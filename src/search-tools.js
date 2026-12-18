
// The fixed list of five counted search tools. The three DSH tools are checked
// against the live registry, so unavailable ones stay hidden; Everything's own
// two search tools are always listed.
const SEARCH_TOOL_LABELS = new Map([
  ['glob', '按文件名或路径查找'],
  ['grep', '按正则搜索文件内容'],
  ['web_search', '联网搜索'],
  ['everything_content', '检索文字所在的文件，无视文件类型'],
  ['everything_find', '按名字查找文件，无视文件路径'],
])
const SEARCH_TOOL_ORDER = ['glob', 'grep', 'web_search', 'everything_content', 'everything_find']
const OBSERVED_SEARCH_TOOLS = new Set(['glob', 'grep', 'web_search'])
const OWN_RECORDED_TOOLS = new Set(['everything_find', 'everything_content', 'everything_status', 'everything_usage'])

function isSearchToolName(name) {
  return SEARCH_TOOL_LABELS.has(name)
}

export function isObservedSearchTool(name) {
  return OBSERVED_SEARCH_TOOLS.has(name) && !OWN_RECORDED_TOOLS.has(name)
}

/**
 * The five counted search tools that are visible to this plugin at this moment.
 * Everything's own two search tools are always included; the other three come
 * from the live tool registry.
 */
export function collectSearchTools(ctx) {
  const found = new Map()
  const add = (definitions) => {
    for (const definition of definitions) {
      const toolName = definition?.name
      if (typeof toolName !== 'string' || !isSearchToolName(toolName)) continue
      found.set(toolName, { name: toolName, description: SEARCH_TOOL_LABELS.get(toolName) })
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
