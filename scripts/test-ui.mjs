// Wiring checks for the Settings usage page: client slot registration, the
// host read-only route, tool observation, and the rendered loading/data/empty/error states.
// No DSH host or browser is needed.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { apply, inject, name } from '../index.js'
import { everythingSettingsFromValues, parseEverythingIni } from '../everything-settings.js'
import { createUsageStore } from '../usage.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const dir = await mkdtemp(join(tmpdir(), 'dsh-everything-ui-test-'))
const oldWindow = globalThis.window
const oldDocument = globalThis.document
const oldAppData = process.env.APPDATA

const INI = [
  '[Everything]',
  'ntfs_volume_paths=C:,D:',
  'ntfs_volume_includes=1,1',
  'auto_include_fixed_volumes=1',
  'auto_include_removable_volumes=0',
  'auto_include_remote_volumes=0',
  'index_size=1',
  'index_date_modified=1',
  'index_folder_size=1',
  'index_date_created=0',
  'index_date_accessed=0',
  'index_attributes=0',
  'index_recent_changes=0',
  'follow_reparse_points=1',
  'exclude_list_enabled=1',
  'exclude_hidden_files_and_folders=0',
  'exclude_system_files_and_folders=0',
  'exclude_folders=',
  'exclude_files=',
  'include_only_files=',
  'content_indexing_enabled=1',
  'content_indexing_include_only_folders=',
  'content_indexing_exclude_folders=D:\\DesignDrawing;D:\\User\\xwechat_files',
  'content_indexing_include_only_files=*.pdf;*.docx',
  'content_indexing_exclude_files=',
  'content_indexing_max_size=0',
  'content_indexing_max_size_unit=2',
  'content_indexing_exclude_not_content_indexed=1',
  'content_indexing_exclude_recall_on_data_access=0',
  'content_ifilter=1',
  'content_builtin_text_plain_handler=1',
  'content_builtin_eml_handler=1',
  'wildcards=1',
  'match_path_when_search_contains_path_separator2=1',
  'expand_environment_variables2=1',
  'search_as_you_type=1',
  'match_whole_filename_when_using_wildcards=1',
  'match_whole_word=0',
  'match_path=0',
  'match_case=0',
  'match_diacritics=0',
  'match_prefix=0',
  'match_suffix=0',
  'ignore_punctuation=0',
  'ignore_whitespace=0',
  'match_regex=0',
  'pinyin=0',
  'allow_literal_operators=0',
  '',
].join('\r\n')

try {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.exports?.['./client'], './client.js')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(pkg.files?.includes('client.js'))
  assert.ok(pkg.files?.includes('everything-settings.js'))

  const appData = join(dir, 'appdata')
  await mkdir(join(appData, 'Everything'), { recursive: true })
  await writeFile(join(appData, 'Everything', 'Everything.ini'), INI, 'utf8')
  process.env.APPDATA = appData

  // --- Host entry: route, tool registration, and external search observation ---
  const usageFile = join(dir, 'usage.json')
  const seed = createUsageStore({ filePath: usageFile })
  seed.record('everything_find', {
    ok: true,
    durationMs: 12,
    args: { query: 'report', path: 'E:\\Docs', regex: true, sort: '-size' },
    result: { results: ['a.pdf', 'b.pdf', 'c.docx'], count: 3 },
  })
  seed.record('everything_find', { ok: false, durationMs: 100, args: { query: 'bad' } })
  seed.record('everything_status', {
    ok: true,
    durationMs: 10,
    result: { reachable: true, everythingVersion: '1.5.0.1423', indexedEntries: 1657865, detail: '' },
  })

  const tools = []
  const disposers = []
  const injected = []
  const handlers = new Map()
  let route
  const registerRoute = (definition) => {
    route = definition
    return () => {}
  }
  const extraDefinitions = [
    { name: 'search_context', description: 'Search compacted conversation history' },
    { name: 'read_file', description: 'Not a search tool' },
  ]
  const agent = { id: 'test-agent' }
  const agentDefinitions = [
    { name: 'glob', description: 'Find files by glob pattern' },
    { name: 'grep', description: 'Search file contents with a regex' },
    { name: 'web_search', description: 'Search the web' },
  ]
  const hostCtx = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    on(event, handler) {
      handlers.set(event, handler)
      return () => {}
    },
    tools: {
      register(tool) {
        tools.push(tool)
        return () => {}
      },
      getAll(scope) {
        return [...tools, ...extraDefinitions, ...(scope ? agentDefinitions : [])]
      },
    },
    get(service) {
      return service === 'agents' ? { list: () => [agent] } : undefined
    },
    inject(deps, callback) {
      injected.push(deps)
      callback({
        effect: hostCtx.effect,
        connection: { fetch: { register: registerRoute } },
      })
      return () => {}
    },
  }

  assert.deepEqual(inject, ['tools'])
  assert.equal(name, 'everything-search')
  apply(hostCtx, { usageFile })
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'everything_content',
    'everything_find',
    'everything_status',
    'everything_usage',
  ])
  assert.deepEqual(injected, [['connection']])
  assert.equal(route?.path, '/api/dsh-plugin-everything/usage')
  assert.deepEqual(route?.methods, ['GET'])
  assert.equal(route?.requestBody, 'buffered')
  assert.equal(typeof route?.fetch, 'function')
  const executeHandler = handlers.get('tools/execute')
  assert.equal(typeof executeHandler, 'function')

  // Registered external search tools run through the wrapper and are recorded;
  // the tool result is returned unchanged. Everything's own tools pass through.
  const globResult = { isError: false, value: { paths: ['a.md', 'b.md'] } }
  const globReturn = await executeHandler(
    { name: 'glob', arguments: { pattern: '*.md', path: 'E:\\Docs' } },
    async () => globResult,
  )
  assert.equal(globReturn, globResult)
  const webResult = { isError: false, value: { sources: [{}, {}, {}] } }
  const webReturn = await executeHandler(
    { name: 'web_search', arguments: { queries: ['dsh', 'notes'] } },
    async () => webResult,
  )
  assert.equal(webReturn, webResult)
  let ownCalled = false
  await executeHandler({ name: 'everything_find', arguments: { query: 'ignored' } }, async () => {
    ownCalled = true
    return { isError: false, value: { results: [], count: 0 } }
  })
  assert.equal(ownCalled, true)
  let unrelatedCalled = false
  await executeHandler({ name: 'read_file', arguments: { path: 'x' } }, async () => {
    unrelatedCalled = true
    return { isError: false, value: { content: [] } }
  })
  assert.equal(unrelatedCalled, true)
  let excludedSearchCalled = false
  await executeHandler({ name: 'search_context', arguments: { query: '上下文' } }, async () => {
    excludedSearchCalled = true
    return { isError: false, value: { content: [{ type: 'text', text: 'found' }] } }
  })
  assert.equal(excludedSearchCalled, true)

  const response = await route.fetch(new Request('http://127.0.0.1/api/dsh-plugin-everything/usage'))
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /^application\/json/)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const payload = await response.json()

  assert.deepEqual(payload.total, {
    calls: 2,
    hitCalls: 1,
    emptyCalls: 0,
    incompleteCalls: 1,
    unknownCalls: 0,
    results: 3,
    totalMs: 112,
    averageMs: 56,
  })
  assert.equal(payload.byCallType.find((item) => item.kind === 'find').incompleteCalls, 1)
  assert.equal(payload.byCallType.find((item) => item.kind === 'find').averageMs, 56)
  assert.deepEqual(payload.fileTypes.map((item) => [item.type, item.totalHits]), [
    ['pdf', 2],
    ['docx', 1],
  ])
  assert.deepEqual(payload.statusChecks, { calls: 1, totalMs: 10, averageMs: 10 })
  assert.equal(payload.lastStatus.reachable, true)
  assert.equal(payload.lastStatus.everythingVersion, '1.5.0.1423')
  assert.equal(payload.overview7d.calls, 2)
  assert.equal(payload.overview7d.hitCalls, 1)
  assert.equal(payload.overview7d.incompleteCalls, 1)
  assert.equal(payload.overview7d.results, 3)

  // Only the five allowlisted tools are listed, in the approved order. Tools
  // from the live registry that are not on the list are ignored; zero-call
  // tools remain visible. callShare is a share of the five listed tools.
  assert.deepEqual(payload.searchTools.map((item) => item.name), [
    'glob',
    'grep',
    'web_search',
    'everything_content',
    'everything_find',
  ])
  const row = (toolName) => payload.searchTools.find((item) => item.name === toolName)
  assert.equal(row('glob').calls, 1)
  assert.equal(row('glob').hitCalls, 1)
  assert.equal(row('glob').callShare, 0.25)
  assert.equal(row('glob').hitRate, 1)
  assert.equal(row('web_search').resultUnit, undefined)
  assert.equal(row('web_search').results, 3)
  assert.equal(row('grep').calls, 0)
  assert.equal(row('grep').callShare, 0)
  assert.equal(row('grep').hitRate, 0)
  assert.equal(row('everything_find').calls, 2)
  assert.equal(row('everything_find').callShare, 0.5)
  assert.equal(row('everything_find').hitRate, 0.5)
  assert.equal(payload.searchTools.reduce((sum, item) => sum + item.callShare, 0), 1)

  assert.equal(payload.recent.length, 4)
  assert.deepEqual(payload.recent.map((entry) => [entry.tool, entry.outcome]), [
    ['web_search', 'hit'],
    ['glob', 'hit'],
    ['everything_find', 'incomplete'],
    ['everything_find', 'hit'],
  ])
  assert.equal(payload.recent[0].query, 'dsh · notes')
  assert.equal(payload.recent[0].resultCount, 3)
  assert.equal(payload.recent[0].resultUnit, 'sources')
  assert.equal(payload.recent[1].query, '*.md')
  assert.equal(payload.recent[1].resultCount, 2)
  assert.equal(payload.recent[1].resultUnit, 'files')
  assert.deepEqual(payload.recent[1].fileTypes, [{ type: 'md', count: 2 }])
  assert.equal(payload.recent[2].query, 'bad')
  assert.equal(payload.recent[2].resultCount, undefined)
  assert.equal(payload.recent[3].query, 'report')
  assert.equal(payload.recent[3].fileTypes[0].type, 'pdf')

  assert.equal(payload.everythingSettings.available, true)
  assert.deepEqual(payload.everythingSettings.volumes.indexed, ['C:', 'D:'])
  assert.equal(payload.everythingSettings.volumes.unindexed.includes('C:'), false)
  assert.equal(payload.everythingSettings.volumes.unindexed.includes('D:'), false)
  assert.deepEqual(
    everythingSettingsFromValues(parseEverythingIni(INI), { volumes: ['C:', 'D:', 'E:'] }).volumes,
    { indexed: ['C:', 'D:'], unindexed: ['E:'] },
  )
  assert.equal(payload.everythingSettings.autoInclude.fixed, true)
  assert.deepEqual(payload.everythingSettings.exclude.folders, [])
  assert.deepEqual(payload.everythingSettings.content.excludeFolders, [
    'D:\\DesignDrawing',
    'D:\\User\\xwechat_files',
  ])
  assert.deepEqual(payload.everythingSettings.content.includeFiles, ['*.pdf', '*.docx'])
  assert.equal(payload.everythingSettings.content.enabled, true)
  assert.equal(payload.everythingSettings.content.plainText, true)
  assert.equal(payload.everythingSettings.search.wildcards, true)
  assert.equal(payload.everythingSettings.search.pathSeparator, true)
  assert.equal(payload.everythingSettings.search.expandEnv, true)
  assert.equal(payload.everythingSettings.search.asYouType, true)
  assert.equal(payload.everythingSettings.search.wholeFilenameWildcards, true)
  assert.equal(payload.everythingSettings.search.regex, false)

  const usageTool = tools.find((tool) => tool.name === 'everything_usage')
  const toolResult = await usageTool.execute({}, { signal: new AbortController().signal })
  assert.equal(toolResult.total.calls, 2)
  assert.deepEqual(toolResult.searchTools.map((item) => item.name), payload.searchTools.map((item) => item.name))
  assert.equal(toolResult.everythingSettings.available, true)
  const renderedTool = usageTool.output.render({}, toolResult)[0].text
  assert.match(renderedTool, /Everything usage overview — last 7 days/)
  assert.match(renderedTool, /overview counts only everything_find and everything_content/)
  assert.match(renderedTool, /Search tools \(live registry; zero-call tools are listed too\)/)
  assert.match(renderedTool, /- glob \(按文件名或路径查找\): 1 calls, 1 with results/)
  assert.match(renderedTool, /Recent search calls \(newest first, 4 shown\)/)
  assert.match(renderedTool, /web_search hit/)
  assert.match(renderedTool, /Status checks do not enter the search counts/)

  for (const dispose of disposers) dispose()

  // --- Client entry: slot, locale and render states --------------------------
  let definition
  globalThis.window = { __ModuleLoader__: { load(value) { definition = value } } }
  await import(`${pathToFileURL(join(root, 'client.js')).href}?test=${Date.now()}`)
  assert.equal(definition?.id, 'dsh-plugin-everything')
  assert.equal(typeof definition.factory, 'function')

  let stateQueue = []
  const React = {
    Fragment: Symbol.for('react.fragment'),
    createElement(type, props, ...children) {
      const merged = { ...(props ?? {}) }
      if (children.length === 1) merged.children = children[0]
      else if (children.length > 1) merged.children = children
      return { type, props: merged }
    },
    useState() {
      assert.ok(stateQueue.length > 0, 'unexpected extra useState call')
      return [stateQueue.shift(), () => {}]
    },
    useEffect() {},
    useCallback(fn) { return fn },
  }
  const plugin = definition.factory(() => React)
  assert.deepEqual(plugin.inject, ['slots', 'locale'])

  const dictionaries = {}
  let registered
  const styleElement = { id: '', textContent: '' }
  globalThis.document = {
    baseURI: 'http://127.0.0.1/',
    visibilityState: 'visible',
    getElementById(id) { return id === styleElement.id ? styleElement : null },
    createElement() { return styleElement },
    head: { appendChild() {} },
  }
  const clientCtx = {
    effect(fn) { fn(); return () => {} },
    locale: {
      register(ns, values) { dictionaries[ns] = values; return () => {} },
      bind(ns) { return (key) => dictionaries[ns]?.zh?.[key] ?? key },
    },
    slots: {
      inject(owner, factory) {
        assert.equal(owner, 'settings.section')
        return factory()
      },
      register(options, component) { registered = { options, component }; return () => {} },
    },
  }
  plugin.apply(clientCtx)
  assert.equal(registered?.options.name, 'settings.section')
  assert.equal(registered?.options.id, 'everything-usage')
  assert.equal(registered?.options.locale, 'everything-usage')
  assert.equal(typeof registered?.options.order, 'number')
  assert.equal(registered?.options.label(), 'Everything 统计')
  assert.equal(typeof registered?.component, 'function')
  assert.equal(styleElement.textContent.includes('.dsh-eu-page'), true)
  assert.equal(styleElement.textContent.includes('.dsh-eu-tools'), true)
  assert.equal(styleElement.textContent.includes('.dsh-eu-log'), true)
  assert.equal(styleElement.textContent.includes('@media (max-width: 520px)'), true)
  assert.deepEqual(
    Object.keys(dictionaries['everything-usage'].zh).sort(),
    Object.keys(dictionaries['everything-usage'].en).sort(),
  )

  const t = (key) => dictionaries['everything-usage'].zh[key] ?? key
  const text = (node) => {
    if (node === null || node === undefined || node === false) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(text).filter(Boolean).join(' ')
    if (typeof node.type === 'function') return text(node.type(node.props))
    return text(node.props?.children)
  }

  stateQueue = [null, null, true, 0]
  const loading = text(registered.component({ t }))
  assert.match(loading, /Everything 统计/)
  assert.match(loading, /正在读取本机统计/)

  stateQueue = [payload, null, false, 0]
  const loaded = text(registered.component({ t }))
  assert.match(loaded, /Everything 统计/)
  assert.match(loaded, /Everything使用概览/)
  assert.match(loaded, /Everything设定/)
  assert.doesNotMatch(loaded, /ES工具设定/)
  assert.match(loaded, /更新于 \d{2}:\d{2}:\d{2}/)
  assert.equal((loaded.match(/最近 7 天/g) ?? []).length, 1)
  assert.match(loaded, /搜索调用 2 有结果 1 无结果 0 平均耗时 56 ms/)
  assert.match(
    loaded,
    /索引范围 索引卷 C: D: 内容索引 已开启 索引范围 \.pdf\/\.docx 包含目录 未设定 排除目录 D:\\DesignDrawing\s+D:\\User\\xwechat_files/,
  )
  assert.doesNotMatch(loaded, /自动包含|排除规则|内容引擎|搜索选项|Everything 在线|运行状态尚未获取/)
  assert.match(loaded, /搜索统计/)
  assert.match(loaded, /工具名称 功能描述 调用率 命中率/)
  assert.match(loaded, /glob 按文件名或路径查找 25\.0% 100\.0%/)
  assert.match(loaded, /grep 按正则搜索文件内容 0\.0% —/)
  assert.match(loaded, /web_search 联网搜索 25\.0% 100\.0%/)
  assert.match(loaded, /everything_content 检索文字所在的文件，无视文件类型 0\.0% —/)
  assert.match(loaded, /everything_find 按名字查找文件，无视文件路径 50\.0% 50\.0%/)
  assert.doesNotMatch(loaded, /search_context/)
  assert.match(loaded, /搜索日志/)
  assert.match(loaded, /最近 20 条/)
  assert.match(loaded, /时间 搜索工具 结果 耗时/)
  assert.match(loaded, /web_search 命中 3/)
  assert.match(loaded, /关键词 dsh · notes/)
  assert.match(loaded, /来源 3 个网页/)
  assert.match(loaded, /glob 命中 2/)
  assert.match(loaded, /关键词 \*\.md/)
  assert.match(loaded, /路径 E:\\Docs/)
  assert.match(loaded, /命中文件类型 md ×2/)
  assert.match(loaded, /everything_find 未完成/)
  assert.match(loaded, /everything_find 命中 3/)
  assert.match(loaded, /关键词 report/)
  assert.match(loaded, /正则/)
  assert.match(loaded, /排序 -size/)
  assert.match(loaded, /命中文件类型 pdf ×2 · docx ×1/)
  assert.match(loaded, /返回 3 个文件/)
  assert.doesNotMatch(loaded, /Everything 调用统计/)
  assert.doesNotMatch(loaded, /搜索类型 工具名称|搜索类型 调用率|搜索类型 命中率/)
  assert.doesNotMatch(loaded, /成功|失败/)
  assert.doesNotMatch(loaded, /状态检查/)
  assert.doesNotMatch(loaded, /读取统计失败/)

  const notCheckedSnapshot = {
    ...payload,
    lastStatus: { at: '', reachable: false, everythingVersion: '', indexedEntries: 0, detail: '' },
  }
  stateQueue = [notCheckedSnapshot, null, false, 0]
  const notCheckedText = text(registered.component({ t }))
  assert.doesNotMatch(notCheckedText, /运行状态尚未获取|Everything 尚未检查/)
  assert.match(notCheckedText, /Everything设定/)
  assert.match(notCheckedText, /索引范围 索引卷 C: D: 内容索引 已开启 索引范围 \.pdf\/\.docx 包含目录 未设定/)

  const zeroSearch = {
    calls: 0, hitCalls: 0, emptyCalls: 0, incompleteCalls: 0,
    unknownCalls: 0, results: 0, totalMs: 0, averageMs: 0,
  }
  const emptySnapshot = {
    ...payload,
    overview7d: { days: 7, from: payload.overview7d.from, to: payload.overview7d.to, ...zeroSearch },
    searchTools: payload.searchTools.map((item) => ({
      ...item, ...zeroSearch, callShare: 0, hitRate: 0,
    })),
    recent: [],
  }
  stateQueue = [emptySnapshot, null, false, 0]
  const emptyText = text(registered.component({ t }))
  assert.doesNotMatch(emptyText, /读取统计失败/)
  assert.match(emptyText, /搜索调用 0 有结果 0 无结果 0 平均耗时 —/)
  assert.match(emptyText, /还没有搜索调用记录/)
  assert.match(emptyText, /工具名称 功能描述 调用率 命中率/)
  assert.match(emptyText, /glob 按文件名或路径查找 0\.0% —/)
  assert.doesNotMatch(emptyText, /search_context/)

  const legacySnapshot = {
    ...emptySnapshot,
    overview7d: {
      days: 7, from: payload.overview7d.from, to: payload.overview7d.to,
      ...zeroSearch, calls: 2, unknownCalls: 2, totalMs: 180, averageMs: 90,
    },
    searchTools: emptySnapshot.searchTools.map((item) => item.name === 'everything_find'
      ? { ...item, calls: 2, unknownCalls: 2, callShare: 1, totalMs: 180, averageMs: 90 }
      : { ...item, callShare: item.name === 'everything_find' ? 1 : 0 }),
    recent: [{ at: '2026-01-01T00:00:01.000Z', tool: 'everything_find', outcome: 'unknown', durationMs: 94, resultUnit: 'files' }],
  }
  stateQueue = [legacySnapshot, null, false, 0]
  const legacyText = text(registered.component({ t }))
  assert.match(legacyText, /everything_find 未记录/)
  assert.match(legacyText, /everything_find 按名字查找文件，无视文件路径 100\.0% 0\.0%/)
  assert.match(legacyText, /平均耗时 90 ms/)
  assert.doesNotMatch(legacyText, /成功|失败/)

  stateQueue = [null, 'HTTP 500', false, 0]
  const failed = text(registered.component({ t }))
  assert.match(failed, /读取统计失败/)
  assert.match(failed, /HTTP 500/)

  console.log('ui wiring tests passed')
} finally {
  if (oldAppData === undefined) delete process.env.APPDATA
  else process.env.APPDATA = oldAppData
  if (oldWindow === undefined) delete globalThis.window
  else globalThis.window = oldWindow
  if (oldDocument === undefined) delete globalThis.document
  else globalThis.document = oldDocument
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}
