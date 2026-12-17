// Wiring checks for the Settings usage page: client slot registration, the
// host read-only route, and the rendered empty/data/error states. No DSH host
// or browser is needed.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { apply, inject, name } from '../index.js'
import { createUsageStore } from '../usage.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const dir = await mkdtemp(join(tmpdir(), 'dsh-everything-ui-test-'))
const oldWindow = globalThis.window
const oldDocument = globalThis.document

try {
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.exports?.['./client'], './client.js')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(pkg.files?.includes('client.js'))

  // --- Host entry: route and tool registration -------------------------------
  const usageFile = join(dir, 'usage.json')
  const seed = createUsageStore({ filePath: usageFile })
  seed.record('everything_find', true, 12)
  seed.record('everything_find', false, 100)
  seed.record('everything_status', true, 0)

  const tools = []
  const disposers = []
  const injected = []
  let route
  const registerRoute = (definition) => {
    route = definition
    return () => {}
  }
  const hostCtx = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
      return dispose
    },
    tools: { register(tool) { tools.push(tool); return () => {} } },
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

  const response = await route.fetch(new Request('http://127.0.0.1/api/dsh-plugin-everything/usage'))
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /^application\/json/)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const payload = await response.json()
  assert.equal(payload.total.calls, 3)
  assert.equal(payload.total.succeeded, 2)
  assert.equal(payload.total.failed, 1)
  assert.equal(payload.total.averageMs, 37)
  assert.equal(payload.recent.length, 3)
  assert.equal(payload.recent[0].tool, 'everything_status')

  for (const dispose of disposers) dispose()

  // --- Client entry: slot, locale and render states --------------------------
  let definition
  globalThis.window = { __ModuleLoader__: { load(value) { definition = value } } }
  await import(`${pathToFileURL(join(root, 'client.js')).href}?test=${Date.now()}`)
  assert.equal(definition?.id, 'dsh-plugin-everything')
  assert.equal(typeof definition.factory, 'function')

  let stateQueue = []
  const React = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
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
  assert.deepEqual(Object.keys(dictionaries['everything-usage'].zh).sort(), Object.keys(dictionaries['everything-usage'].en).sort())

  const t = (key) => dictionaries['everything-usage'].zh[key] ?? key
  const text = (node) => {
    if (node === null || node === undefined || node === false) return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(text).join(' ')
    if (typeof node.type === 'function') return text(node.type(node.props))
    return (node.children ?? []).map(text).join(' ')
  }

  stateQueue = [null, null, true, 0]
  const loading = text(registered.component({ t }))
  assert.match(loading, /Everything 调用统计/)
  assert.match(loading, /正在读取本机统计/)

  const snapshot = {
    trackingSince: '2026-01-01T00:00:00.000Z',
    generatedAt: '2026-01-02T00:00:00.000Z',
    total: { calls: 3, succeeded: 2, failed: 1, totalMs: 112, averageMs: 37 },
    byTool: [
      { tool: 'everything_find', calls: 2, succeeded: 1, failed: 1, totalMs: 112, averageMs: 56 },
      { tool: 'everything_content', calls: 0, succeeded: 0, failed: 0, totalMs: 0, averageMs: 0 },
      { tool: 'everything_status', calls: 1, succeeded: 1, failed: 0, totalMs: 0, averageMs: 0 },
    ],
    recent: [
      { at: '2026-01-02T00:00:03.000Z', tool: 'everything_status', ok: true, durationMs: 0 },
      { at: '2026-01-02T00:00:02.000Z', tool: 'everything_find', ok: false, durationMs: 100 },
      { at: '2026-01-02T00:00:01.000Z', tool: 'everything_find', ok: true, durationMs: 12 },
    ],
  }
  stateQueue = [snapshot, null, false, 0]
  const loaded = text(registered.component({ t }))
  assert.match(loaded, /Everything 调用统计/)
  assert.match(loaded, /everything_find/)
  assert.match(loaded, /everything_content/)
  assert.match(loaded, /everything_status/)
  assert.match(loaded, /everything_find.*2.*1.*1.*56 ms/)
  assert.match(loaded, /最近调用/)
  assert.match(loaded, /不统计 everything_usage 自身/)

  const emptySnapshot = {
    ...snapshot,
    total: { calls: 0, succeeded: 0, failed: 0, totalMs: 0, averageMs: 0 },
    byTool: snapshot.byTool.map((item) => ({
      ...item, calls: 0, succeeded: 0, failed: 0, totalMs: 0, averageMs: 0,
    })),
    recent: [],
  }
  stateQueue = [emptySnapshot, null, false, 0]
  const emptyText = text(registered.component({ t }))
  assert.doesNotMatch(emptyText, /读取统计失败/)
  assert.match(emptyText, /还没有调用记录/)
  assert.match(emptyText, /在对话里使用 everything_find/)

  stateQueue = [null, 'HTTP 500', false, 0]
  const failed = text(registered.component({ t }))
  assert.match(failed, /读取统计失败/)
  assert.match(failed, /HTTP 500/)

  console.log('ui wiring tests passed')
} finally {
  if (oldWindow === undefined) delete globalThis.window
  else globalThis.window = oldWindow
  if (oldDocument === undefined) delete globalThis.document
  else globalThis.document = oldDocument
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}
