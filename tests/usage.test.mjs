// Unit checks for the local usage store; no DSH host is needed.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  ARG_LIMIT,
  createUsageStore,
  defaultUsageFile,
  fileTypeOf,
  OVERVIEW_DAYS,
  QUERY_LIMIT,
  RECENT_LIMIT,
  SEARCH_KINDS,
  TRACKED_TOOLS,
} from '../src/usage.js'

const dir = await mkdtemp(join(tmpdir(), 'dsh-usage-test-'))

try {
  // Default location follows DSH_HOME, falling back to ~/.dsh when it is blank.
  assert.equal(
    defaultUsageFile({ DSH_HOME: 'D:\\dsh-home' }),
    join('D:\\dsh-home', 'state', 'dsh-plugin-everything', 'usage.json'),
  )
  assert.equal(
    defaultUsageFile({ DSH_HOME: '   ' }),
    join(homedir(), '.dsh', 'state', 'dsh-plugin-everything', 'usage.json'),
  )

  // File types come from the returned path only; casing is normalized and a
  // missing/leading/trailing dot never becomes a type.
  assert.equal(fileTypeOf('C:\\Docs\\Report.PDF'), 'pdf')
  assert.equal(fileTypeOf('C:/Docs/notes.tar.gz'), 'gz')
  assert.equal(fileTypeOf('C:\\Docs\\README'), '')
  assert.equal(fileTypeOf('C:\\Docs\\.gitignore'), '')
  assert.equal(fileTypeOf('C:\\Docs\\trailing.'), '')
  assert.equal(fileTypeOf('C:\\Docs\\v1.2\\notes.md'), 'md')

  const zeroSearch = {
    calls: 0,
    hitCalls: 0,
    emptyCalls: 0,
    incompleteCalls: 0,
    unknownCalls: 0,
    results: 0,
    totalMs: 0,
    averageMs: 0,
  }

  const filePath = join(dir, 'nested', 'usage.json')
  let tick = Date.parse('2026-01-01T00:00:00.000Z')
  const clock = () => new Date((tick += 1000))
  const store = createUsageStore({ filePath, now: clock })

  const initial = store.snapshot()
  assert.deepEqual(initial.total, zeroSearch)
  assert.deepEqual(initial.byCallType.map((item) => item.kind), SEARCH_KINDS)
  assert.equal(initial.byCallType.every((item) => item.calls === 0), true)
  assert.deepEqual(initial.fileTypes, [])
  assert.equal(initial.statusChecks.calls, 0)
  assert.equal(initial.recent.length, 0)
  assert.equal(initial.overview7d.days, OVERVIEW_DAYS)
  assert.equal(initial.overview7d.calls, 0)
  assert.deepEqual(initial.searchTools, [])
  assert.equal(initial.lastStatus.at, '')
  assert.equal(initial.lastStatus.reachable, false)

  store.record('everything_find', {
    ok: true,
    durationMs: 12.4,
    args: { query: 'report', path: 'E:\\Docs', regex: true, sort: '-size' },
    result: { results: ['a.pdf', 'b.PDF', 'c.docx', 'README'], count: 4 },
  })
  store.record('everything_find', {
    ok: true,
    durationMs: 20,
    args: { query: 'nothing' },
    result: { results: [], count: 0 },
  })
  store.record('everything_find', { ok: false, durationMs: 100.4, args: { query: 'bad' } })
  store.record('everything_content', {
    ok: true,
    durationMs: 30,
    args: { query: '合同', path: 'E:\\Docs', extensions: 'pdf;docx' },
    result: { results: ['x.pdf', 'y.docx', 'z.docx'], count: 3 },
  })
  store.record('everything_status', {
    ok: true,
    durationMs: 10.4,
    result: { reachable: true, everythingVersion: '1.5.0.1423', indexedEntries: 1657865, detail: '' },
  })

  const snapshot = store.snapshot()
  // Averages include every completed call, including incomplete (failed) ones.
  assert.deepEqual(snapshot.total, {
    calls: 4,
    hitCalls: 2,
    emptyCalls: 1,
    incompleteCalls: 1,
    unknownCalls: 0,
    results: 7,
    totalMs: 162,
    averageMs: 41,
  })
  const find = snapshot.byCallType.find((item) => item.kind === 'find')
  const content = snapshot.byCallType.find((item) => item.kind === 'content')
  assert.deepEqual(find, {
    kind: 'find',
    calls: 3,
    hitCalls: 1,
    emptyCalls: 1,
    incompleteCalls: 1,
    unknownCalls: 0,
    results: 4,
    totalMs: 132,
    averageMs: 44,
  })
  assert.deepEqual(content, {
    kind: 'content',
    calls: 1,
    hitCalls: 1,
    emptyCalls: 0,
    incompleteCalls: 0,
    unknownCalls: 0,
    results: 3,
    totalMs: 30,
    averageMs: 30,
  })
  assert.deepEqual(snapshot.statusChecks, { calls: 1, totalMs: 10, averageMs: 10 })
  assert.match(snapshot.lastStatus.at, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(snapshot.lastStatus.reachable, true)
  assert.equal(snapshot.lastStatus.everythingVersion, '1.5.0.1423')
  assert.equal(snapshot.lastStatus.indexedEntries, 1657865)

  // Search-tool counters are all-time, and the rolling seven-day bucket has
  // the same numbers for records made today.
  assert.deepEqual(snapshot.searchTools.map((item) => item.name), ['everything_find', 'everything_content'])
  const ownFind = snapshot.searchTools.find((item) => item.name === 'everything_find')
  const ownContent = snapshot.searchTools.find((item) => item.name === 'everything_content')
  assert.equal(ownFind.calls, 3)
  assert.equal(ownFind.hitCalls, 1)
  assert.equal(ownFind.callShare, 0.75)
  assert.equal(ownFind.hitRate, 1 / 3)
  assert.equal(ownContent.calls, 1)
  assert.equal(ownContent.callShare, 0.25)
  assert.equal(ownContent.hitRate, 1)
  assert.deepEqual(snapshot.overview7d, {
    days: 7,
    from: snapshot.overview7d.from,
    to: snapshot.overview7d.to,
    ...snapshot.total,
  })
  assert.match(snapshot.overview7d.from, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal(snapshot.overview7d.from <= snapshot.overview7d.to, true)

  // A file type has one row per call type. "涉及调用" counts calls that
  // returned that type; a call returning both types adds its full duration
  // to both buckets.
  assert.deepEqual(snapshot.fileTypes.map((item) => item.type), ['docx', 'pdf', ''])
  const docx = snapshot.fileTypes.find((item) => item.type === 'docx')
  const pdf = snapshot.fileTypes.find((item) => item.type === 'pdf')
  const loose = snapshot.fileTypes.find((item) => item.type === '')
  assert.deepEqual(docx, {
    type: 'docx',
    totalHits: 3,
    find: { hits: 1, calls: 1, totalMs: 12, averageMs: 12 },
    content: { hits: 2, calls: 1, totalMs: 30, averageMs: 30 },
  })
  assert.deepEqual(pdf, {
    type: 'pdf',
    totalHits: 3,
    find: { hits: 2, calls: 1, totalMs: 12, averageMs: 12 },
    content: { hits: 1, calls: 1, totalMs: 30, averageMs: 30 },
  })
  assert.deepEqual(loose, {
    type: '',
    totalHits: 1,
    find: { hits: 1, calls: 1, totalMs: 12, averageMs: 12 },
    content: { hits: 0, calls: 0, totalMs: 0, averageMs: 0 },
  })

  // Recent entries are search calls only (no status checks), newest first.
  // They carry the live tool name, outcome and a clipped query/filter summary
  // plus file-type counts — never the list of returned paths.
  assert.deepEqual(snapshot.recent.map((entry) => [entry.tool, entry.outcome, entry.durationMs]), [
    ['everything_content', 'hit', 30],
    ['everything_find', 'incomplete', 100],
    ['everything_find', 'empty', 20],
    ['everything_find', 'hit', 12],
  ])
  const hit = snapshot.recent[3]
  assert.equal(hit.query, 'report')
  assert.equal(hit.path, 'E:\\Docs')
  assert.equal(hit.regex, true)
  assert.equal(hit.sort, '-size')
  assert.equal(hit.resultUnit, 'files')
  assert.equal(hit.resultCount, 4)
  assert.deepEqual(hit.fileTypes, [
    { type: 'pdf', count: 2 },
    { type: '', count: 1 },
    { type: 'docx', count: 1 },
  ])
  assert.equal(snapshot.recent[2].outcome, 'empty')
  assert.equal(snapshot.recent[2].resultCount, 0)
  assert.equal(snapshot.recent[2].fileTypes, undefined)
  assert.equal(snapshot.recent[1].outcome, 'incomplete')
  assert.equal(snapshot.recent[1].resultCount, undefined)
  assert.equal(snapshot.recent[0].query, '合同')
  assert.equal(snapshot.recent[0].extensions, 'pdf;docx')
  assert.equal(snapshot.recent[0].resultUnit, 'files')
  assert.deepEqual(snapshot.recent[0].fileTypes, [
    { type: 'docx', count: 2 },
    { type: 'pdf', count: 1 },
  ])

  const savedText = await readFile(filePath, 'utf8')
  const saved = JSON.parse(savedText)
  assert.equal(saved.version, 4)
  assert.equal(saved.search.find.calls, 3)
  assert.equal(saved.searchTools.everything_find.calls, 3)
  assert.equal(saved.searchTools.everything_content.calls, 1)
  assert.equal(saved.fileTypes.find((item) => item.type === 'pdf').find.hits, 2)
  assert.equal(saved.recent.length, 4)
  assert.equal(saved.tools, undefined)
  assert.equal(saved.days.length, 1)
  assert.equal(saved.days[0].calls, 4)
  assert.equal(saved.recent.some((entry) => JSON.stringify(entry).includes('a.pdf')), false)
  assert.equal(saved.recent.some((entry) => JSON.stringify(entry).includes('b.PDF')), false)
  assert.equal(saved.trackingSince, snapshot.trackingSince)

  // A new store instance reads the same totals, file types and recent calls.
  const restored = createUsageStore({ filePath, now: clock })
  const restoredSnapshot = restored.snapshot()
  assert.deepEqual(restoredSnapshot.total, snapshot.total)
  assert.deepEqual(restoredSnapshot.byCallType, snapshot.byCallType)
  assert.deepEqual(restoredSnapshot.fileTypes, snapshot.fileTypes)
  assert.deepEqual(restoredSnapshot.recent, snapshot.recent)
  assert.equal(restoredSnapshot.trackingSince, snapshot.trackingSince)
  assert.equal(restoredSnapshot.overview7d.calls, snapshot.overview7d.calls)

  // External search tools are recorded through the generic counter and the
  // same bounded recent list, and use the result shape of each tool.
  const externalPath = join(dir, 'external.json')
  const external = createUsageStore({ filePath: externalPath, now: clock })
  external.recordSearch('glob', {
    ok: true,
    durationMs: 7.4,
    args: { pattern: '**/*.md', path: 'E:\\Docs' },
    result: { value: { paths: ['a.md', 'b.txt', 'C.MD'] } },
  })
  external.recordSearch('grep', {
    ok: true,
    durationMs: 6,
    args: { pattern: 'todo', path: 'src' },
    result: { value: { matches: [{ path: 'x.md' }, { path: 'y.md' }, { path: 'z.txt' }] } },
  })
  external.recordSearch('web_search', {
    ok: true,
    durationMs: 1200,
    args: { queries: ['dsh', 'release notes'] },
    result: { value: { sources: [{ url: 'a' }, { url: 'b' }] } },
  })
  external.recordSearch('search_context', {
    ok: true,
    durationMs: 30,
    args: { query: '上下文' },
    result: { content: [{ type: 'text', text: 'No matches found.' }] },
  })
  external.recordSearch('custom_search', {
    ok: false,
    durationMs: 10,
    args: { query: 'bad' },
  })

  const externalSnapshot = external.snapshot()
  // total / byCallType keep their original meaning: Everything searches only.
  assert.deepEqual(externalSnapshot.total, zeroSearch)
  assert.equal(externalSnapshot.fileTypes.length, 0)
  assert.equal(externalSnapshot.statusChecks.calls, 0)
  assert.deepEqual(externalSnapshot.recent.map((entry) => [entry.tool, entry.outcome, entry.resultUnit]), [
    ['custom_search', 'incomplete', 'results'],
    ['search_context', 'empty', 'results'],
    ['web_search', 'hit', 'sources'],
    ['grep', 'hit', 'results'],
    ['glob', 'hit', 'files'],
  ])
  const glob = externalSnapshot.recent[4]
  assert.equal(glob.query, '**/*.md')
  assert.equal(glob.path, 'E:\\Docs')
  assert.equal(glob.resultCount, 3)
  assert.deepEqual(glob.fileTypes, [
    { type: 'md', count: 2 },
    { type: 'txt', count: 1 },
  ])
  const grep = externalSnapshot.recent[3]
  assert.equal(grep.resultCount, 3)
  assert.deepEqual(grep.fileTypes, [
    { type: 'md', count: 2 },
    { type: 'txt', count: 1 },
  ])
  const web = externalSnapshot.recent[2]
  assert.equal(web.query, 'dsh · release notes')
  assert.equal(web.resultCount, 2)
  assert.equal(web.durationMs, 1200)
  assert.equal(externalSnapshot.recent[1].resultCount, 0)
  assert.equal(externalSnapshot.recent[0].resultCount, undefined)

  // The seven-day overview counts Everything's own searches only. Other
  // search tools stay in the per-tool counters and the recent log.
  assert.equal(externalSnapshot.overview7d.calls, 0)
  assert.equal(externalSnapshot.overview7d.hitCalls, 0)
  assert.equal(externalSnapshot.overview7d.emptyCalls, 0)
  assert.equal(externalSnapshot.overview7d.incompleteCalls, 0)
  assert.equal(externalSnapshot.overview7d.results, 0)
  assert.equal(JSON.parse(await readFile(externalPath, 'utf8')).days.length, 0)

  assert.deepEqual(externalSnapshot.searchTools.map((item) => item.name), [
    'glob', 'grep', 'web_search', 'search_context', 'custom_search',
  ])
  const allRows = externalSnapshot.searchTools
  const shares = allRows.reduce((sum, item) => sum + item.callShare, 0)
  assert.ok(Math.abs(shares - 1) < 1e-12)
  assert.equal(externalSnapshot.searchTools.find((item) => item.name === 'search_context').calls, 1)
  assert.equal(externalSnapshot.searchTools.find((item) => item.name === 'search_context').hitRate, 0)
  assert.equal(externalSnapshot.searchTools.find((item) => item.name === 'glob').hitRate, 1)

  // A caller-provided live registry controls the rows and their descriptions.
  // Zero-call tools are included; a registered tool that is not present is not.
  const live = external.snapshot({
    searchTools: [
      { name: 'glob', description: 'G' },
      { name: 'everything_find', description: '' },
      { name: 'web_search', description: 'W' },
    ],
  })
  assert.deepEqual(live.searchTools.map((item) => item.name), ['glob', 'everything_find', 'web_search'])
  assert.equal(live.searchTools[0].description, 'G')
  assert.equal(live.searchTools[0].callShare, 0.5)
  assert.equal(live.searchTools[1].calls, 0)
  assert.equal(live.searchTools[1].callShare, 0)
  assert.equal(live.searchTools[1].hitRate, 0)
  assert.equal(live.searchTools[2].callShare, 0.5)
  assert.equal(live.searchTools[2].hitRate, 1)

  // Long query/path values are clipped, including to the configured length.
  const clipPath = join(dir, 'clip.json')
  const clipStore = createUsageStore({ filePath: clipPath, now: clock })
  clipStore.record('everything_find', {
    ok: true,
    durationMs: 3,
    args: { query: 'x'.repeat(QUERY_LIMIT + 10), path: 'p'.repeat(ARG_LIMIT + 20) },
    result: { results: ['a.txt'], count: 1 },
  })
  const clipped = clipStore.snapshot().recent[0]
  assert.equal(Array.from(clipped.query).length, QUERY_LIMIT + 1)
  assert.equal(clipped.query.endsWith('…'), true)
  assert.equal(Array.from(clipped.path).length, ARG_LIMIT + 1)
  assert.equal(clipped.path.endsWith('…'), true)

  // Only the newest RECENT_LIMIT search calls are kept, and only known own
  // tools count through record(); everything_usage is deliberately excluded.
  const boundedPath = join(dir, 'bounded.json')
  const bounded = createUsageStore({ filePath: boundedPath, now: clock })
  for (let i = 0; i < RECENT_LIMIT + 5; i++) {
    bounded.record('everything_content', {
      ok: true,
      durationMs: i,
      args: { query: `q${i}` },
      result: { results: [], count: 0 },
    })
  }
  const boundedSnapshot = bounded.snapshot()
  assert.equal(boundedSnapshot.total.calls, RECENT_LIMIT + 5)
  assert.equal(boundedSnapshot.total.emptyCalls, RECENT_LIMIT + 5)
  assert.equal(boundedSnapshot.recent.length, RECENT_LIMIT)
  assert.equal(boundedSnapshot.recent[0].durationMs, RECENT_LIMIT + 4)
  assert.equal(boundedSnapshot.recent.at(-1).durationMs, 5)
  assert.throws(() => bounded.record('everything_usage', { ok: true, durationMs: 1 }), /unknown tracked tool/)

  // Records from the Everything-only rolling window: an old bucket is not
  // shown in overview7d and is pruned when the next own search is recorded.
  const weekPath = join(dir, 'week.json')
  let weekNow = new Date(2026, 0, 1, 12, 0, 0).getTime()
  const week = createUsageStore({ filePath: weekPath, now: () => new Date(weekNow) })
  week.recordSearch('glob', {
    ok: true,
    durationMs: 5,
    args: { pattern: '*.txt' },
    result: { value: { paths: ['x.txt'] } },
  })
  let weekSnapshot = week.snapshot({ generatedAt: new Date(weekNow) })
  assert.equal(weekSnapshot.overview7d.calls, 0)
  assert.equal(weekSnapshot.searchTools.find((item) => item.name === 'glob').calls, 1)
  assert.equal(weekSnapshot.overview7d.from, '2025-12-26')
  assert.equal(weekSnapshot.overview7d.to, '2026-01-01')

  week.record('everything_find', {
    ok: true,
    durationMs: 5,
    args: { query: '*.txt' },
    result: { results: ['x.txt'], count: 1 },
  })
  weekSnapshot = week.snapshot({ generatedAt: new Date(weekNow) })
  assert.equal(weekSnapshot.overview7d.calls, 1)
  assert.equal(weekSnapshot.overview7d.hitCalls, 1)
  assert.equal(weekSnapshot.overview7d.results, 1)

  weekNow = new Date(2026, 0, 9, 12, 0, 0).getTime()
  weekSnapshot = week.snapshot({ generatedAt: new Date(weekNow) })
  assert.equal(weekSnapshot.overview7d.calls, 0)
  assert.equal(weekSnapshot.overview7d.hitCalls, 0)
  assert.equal(weekSnapshot.searchTools.find((item) => item.name === 'glob').calls, 1)

  week.record('everything_content', {
    ok: true,
    durationMs: 3,
    args: { query: 'nothing' },
    result: { results: [], count: 0 },
  })
  const pruned = JSON.parse(await readFile(weekPath, 'utf8'))
  assert.equal(pruned.days.length, 1)
  assert.equal(pruned.days[0].date, '2026-01-09')
  weekSnapshot = week.snapshot({ generatedAt: new Date(weekNow) })
  assert.equal(weekSnapshot.overview7d.calls, 1)
  assert.equal(weekSnapshot.overview7d.emptyCalls, 1)
  assert.equal(weekSnapshot.searchTools.find((item) => item.name === 'glob').calls, 1)

  // Version 1 records are migrated: successful searches cannot be split into
  // hit/empty, so their calls and duration are preserved as "unknown".
  const legacyPath = join(dir, 'legacy.json')
  await writeFile(legacyPath, JSON.stringify({
    version: 1,
    trackingSince: '2025-12-01T00:00:00.000Z',
    updatedAt: '2025-12-01T00:00:03.000Z',
    tools: {
      everything_find: { calls: 2, succeeded: 2, failed: 0, totalMs: 180 },
      everything_content: { calls: 1, succeeded: 0, failed: 1, totalMs: 50 },
      everything_status: { calls: 1, succeeded: 1, failed: 0, totalMs: 7 },
    },
    recent: [
      { at: '2025-12-01T00:00:03.000Z', tool: 'everything_status', ok: true, durationMs: 7 },
      { at: '2025-12-01T00:00:02.000Z', tool: 'everything_content', ok: false, durationMs: 50 },
      { at: '2025-12-01T00:00:01.000Z', tool: 'everything_find', ok: true, durationMs: 80 },
      { at: '2025-12-01T00:00:00.000Z', tool: 'everything_find', ok: true, durationMs: 100 },
    ],
  }), 'utf8')
  const migrated = createUsageStore({ filePath: legacyPath, now: clock }).snapshot()
  assert.equal(migrated.trackingSince, '2025-12-01T00:00:00.000Z')
  const migratedFind = migrated.byCallType.find((item) => item.kind === 'find')
  const migratedContent = migrated.byCallType.find((item) => item.kind === 'content')
  assert.equal(migratedFind.calls, 2)
  assert.equal(migratedFind.unknownCalls, 2)
  assert.equal(migratedFind.hitCalls, 0)
  assert.equal(migratedFind.emptyCalls, 0)
  assert.equal(migratedFind.averageMs, 90)
  assert.equal(migratedContent.calls, 1)
  assert.equal(migratedContent.incompleteCalls, 1)
  assert.equal(migratedContent.unknownCalls, 0)
  assert.equal(migratedContent.averageMs, 50)
  assert.deepEqual(migrated.statusChecks, { calls: 1, totalMs: 7, averageMs: 7 })
  assert.deepEqual(migrated.recent.map((entry) => [entry.tool, entry.outcome, entry.resultUnit]), [
    ['everything_content', 'incomplete', 'files'],
    ['everything_find', 'unknown', 'files'],
    ['everything_find', 'unknown', 'files'],
  ])
  assert.deepEqual(migrated.searchTools.map((item) => item.name), ['everything_find', 'everything_content'])
  assert.equal(migrated.searchTools.find((item) => item.name === 'everything_find').unknownCalls, 2)
  assert.equal(migrated.fileTypes.length, 0)
  assert.equal(migrated.overview7d.calls, 0)
  assert.equal(migrated.lastStatus.at, '')
  assert.equal(JSON.parse(await readFile(legacyPath, 'utf8')).version, 4)

  // Version 2 (1.3.1) records are migrated in place: Everything counters and
  // file types survive, the mixed recent list drops status checks and gains
  // live tool names; no timestamps are invented for the seven-day window.
  const v2Path = join(dir, 'v2.json')
  await writeFile(v2Path, JSON.stringify({
    version: 2,
    trackingSince: '2025-12-02T00:00:00.000Z',
    updatedAt: '2025-12-02T00:00:03.000Z',
    search: {
      find: {
        calls: 2, hitCalls: 1, emptyCalls: 0, incompleteCalls: 1,
        unknownCalls: 0, results: 3, totalMs: 30,
      },
      content: {
        calls: 0, hitCalls: 0, emptyCalls: 0, incompleteCalls: 0,
        unknownCalls: 0, results: 0, totalMs: 0,
      },
    },
    status: { calls: 1, totalMs: 9 },
    fileTypes: [{
      type: 'pdf',
      find: { hits: 3, calls: 1, totalMs: 10 },
      content: { hits: 0, calls: 0, totalMs: 0 },
    }],
    recent: [
      { at: '2025-12-02T00:00:03.000Z', kind: 'status', ok: true, durationMs: 9 },
      {
        at: '2025-12-02T00:00:02.000Z', kind: 'find', ok: true, outcome: 'hit', durationMs: 10,
        query: 'x', path: 'E:\\', resultCount: 3, fileTypes: [{ type: 'pdf', count: 3 }],
      },
      { at: '2025-12-02T00:00:01.000Z', kind: 'find', ok: false, outcome: 'incomplete', durationMs: 20, query: 'bad' },
    ],
  }), 'utf8')
  const migratedV2 = createUsageStore({ filePath: v2Path, now: clock }).snapshot()
  assert.equal(migratedV2.total.calls, 2)
  assert.equal(migratedV2.total.hitCalls, 1)
  assert.equal(migratedV2.total.incompleteCalls, 1)
  assert.equal(migratedV2.total.averageMs, 15)
  assert.equal(migratedV2.fileTypes[0].type, 'pdf')
  assert.deepEqual(migratedV2.fileTypes[0].find, { hits: 3, calls: 1, totalMs: 10, averageMs: 10 })
  assert.deepEqual(migratedV2.searchTools.map((item) => item.name), ['everything_find', 'everything_content'])
  assert.equal(migratedV2.searchTools[0].calls, 2)
  assert.deepEqual(migratedV2.recent.map((entry) => [entry.tool, entry.outcome, entry.resultUnit]), [
    ['everything_find', 'hit', 'files'],
    ['everything_find', 'incomplete', 'files'],
  ])
  assert.equal(migratedV2.recent[0].fileTypes[0].type, 'pdf')
  assert.equal(migratedV2.recent[0].query, 'x')
  assert.equal(migratedV2.recent[1].query, 'bad')
  assert.equal(migratedV2.recent[1].resultCount, undefined)
  assert.equal(migratedV2.overview7d.calls, 0)
  assert.equal(migratedV2.lastStatus.at, '')
  assert.equal(migratedV2.statusChecks.calls, 1)
  assert.equal(JSON.parse(await readFile(v2Path, 'utf8')).version, 4)

  // Version 3's day buckets mixed every search tool. They cannot be split
  // reliably, so the Everything-only overview is rebuilt from own search
  // entries in the bounded recent list; all other totals stay intact.
  const v3Path = join(dir, 'v3.json')
  const findCounter = {
    calls: 2, hitCalls: 1, emptyCalls: 0, incompleteCalls: 1,
    unknownCalls: 0, results: 2, totalMs: 112,
  }
  const contentCounter = {
    calls: 1, hitCalls: 0, emptyCalls: 1, incompleteCalls: 0,
    unknownCalls: 0, results: 0, totalMs: 20,
  }
  await writeFile(v3Path, JSON.stringify({
    version: 3,
    trackingSince: '2025-12-02T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:04.000Z',
    search: { find: findCounter, content: contentCounter },
    status: { calls: 1, totalMs: 9 },
    lastStatus: null,
    fileTypes: [],
    searchTools: {
      everything_find: findCounter,
      everything_content: contentCounter,
      glob: {
        calls: 1, hitCalls: 1, emptyCalls: 0, incompleteCalls: 0,
        unknownCalls: 0, results: 1, totalMs: 5,
      },
    },
    days: [{
      date: '2026-01-01', calls: 9, hitCalls: 9, emptyCalls: 0,
      incompleteCalls: 0, unknownCalls: 0, results: 99, totalMs: 999,
    }],
    recent: [
      {
        at: '2026-01-01T00:00:04.000Z', tool: 'everything_find',
        outcome: 'hit', durationMs: 12, resultUnit: 'files', resultCount: 2,
      },
      {
        at: '2026-01-01T00:00:03.000Z', tool: 'glob',
        outcome: 'hit', durationMs: 5, resultUnit: 'files', resultCount: 1,
      },
      {
        at: '2026-01-01T00:00:02.000Z', tool: 'everything_find',
        outcome: 'incomplete', durationMs: 100, resultUnit: 'files',
      },
      {
        at: '2026-01-01T00:00:01.000Z', tool: 'everything_content',
        outcome: 'empty', durationMs: 20, resultUnit: 'files', resultCount: 0,
      },
    ],
  }), 'utf8')
  const migratedV3 = createUsageStore({
    filePath: v3Path,
    now: () => new Date('2026-01-01T00:01:00.000Z'),
  }).snapshot()
  assert.equal(migratedV3.overview7d.calls, 3)
  assert.equal(migratedV3.overview7d.hitCalls, 1)
  assert.equal(migratedV3.overview7d.emptyCalls, 1)
  assert.equal(migratedV3.overview7d.incompleteCalls, 1)
  assert.equal(migratedV3.overview7d.results, 2)
  assert.equal(migratedV3.overview7d.averageMs, 44)
  assert.equal(migratedV3.searchTools.find((item) => item.name === 'glob').calls, 1)
  const savedV3 = JSON.parse(await readFile(v3Path, 'utf8'))
  assert.equal(savedV3.version, 4)
  assert.equal(savedV3.days.length, 1)
  assert.equal(savedV3.days[0].calls, 3)

  // A malformed file starts a fresh record instead of failing the store.
  const corruptPath = join(dir, 'corrupt.json')
  await writeFile(corruptPath, '{not json', 'utf8')
  const recovered = createUsageStore({ filePath: corruptPath, now: clock })
  assert.equal(recovered.snapshot().total.calls, 0)
  recovered.record('everything_status', { ok: false, durationMs: 5 })
  const recoveredSnapshot = recovered.snapshot()
  assert.equal(recoveredSnapshot.statusChecks.calls, 1)
  assert.equal(recoveredSnapshot.recent.length, 0)
  assert.equal(recoveredSnapshot.lastStatus.reachable, false)
  assert.equal(recoveredSnapshot.lastStatus.detail, 'incomplete')
  assert.equal(JSON.parse(await readFile(corruptPath, 'utf8')).version, 4)

  assert.deepEqual(TRACKED_TOOLS, ['everything_find', 'everything_content', 'everything_status'])
  console.log('usage tests passed')
} finally {
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}
