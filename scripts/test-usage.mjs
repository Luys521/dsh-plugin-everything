// Unit checks for the local usage store; no DSH host is needed.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { createUsageStore, defaultUsageFile, RECENT_LIMIT, TRACKED_TOOLS } from '../usage.js'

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

  const filePath = join(dir, 'nested', 'usage.json')
  let tick = Date.parse('2026-01-01T00:00:00.000Z')
  const clock = () => new Date((tick += 1000))
  const store = createUsageStore({ filePath, now: clock })

  const initial = store.snapshot()
  assert.equal(initial.total.calls, 0)
  assert.equal(initial.total.averageMs, 0)
  assert.deepEqual(initial.byTool.map((item) => item.tool), TRACKED_TOOLS)
  assert.equal(initial.recent.length, 0)

  store.record('everything_find', true, 12.4)
  store.record('everything_find', false, 100.4)
  store.record('everything_status', true, 0.4)
  const snapshot = store.snapshot()

  assert.deepEqual(snapshot.total, {
    calls: 3,
    succeeded: 2,
    failed: 1,
    totalMs: 112,
    averageMs: 37,
  })
  assert.deepEqual(snapshot.byTool[0], {
    tool: 'everything_find',
    calls: 2,
    succeeded: 1,
    failed: 1,
    totalMs: 112,
    averageMs: 56,
  })
  assert.deepEqual(snapshot.byTool[1], {
    tool: 'everything_content',
    calls: 0,
    succeeded: 0,
    failed: 0,
    totalMs: 0,
    averageMs: 0,
  })
  assert.deepEqual(snapshot.recent.map((entry) => [entry.tool, entry.ok, entry.durationMs]), [
    ['everything_status', true, 0],
    ['everything_find', false, 100],
    ['everything_find', true, 12],
  ])

  const saved = JSON.parse(await readFile(filePath, 'utf8'))
  assert.equal(saved.version, 1)
  assert.equal(saved.tools.everything_find.calls, 2)
  assert.equal(saved.recent.length, 3)
  assert.equal(saved.tools.everything_usage, undefined)

  // A new store instance reads the same totals and recent calls.
  const restored = createUsageStore({ filePath, now: clock })
  assert.deepEqual(restored.snapshot().total, snapshot.total)
  assert.deepEqual(restored.snapshot().recent, snapshot.recent)
  assert.equal(restored.snapshot().trackingSince, snapshot.trackingSince)

  // Only the newest RECENT_LIMIT calls are kept, and only known tools count.
  const boundedPath = join(dir, 'bounded.json')
  const bounded = createUsageStore({ filePath: boundedPath, now: clock })
  for (let i = 0; i < RECENT_LIMIT + 5; i++) bounded.record('everything_content', true, i)
  const boundedSnapshot = bounded.snapshot()
  assert.equal(boundedSnapshot.total.calls, RECENT_LIMIT + 5)
  assert.equal(boundedSnapshot.recent.length, RECENT_LIMIT)
  assert.equal(boundedSnapshot.recent[0].durationMs, RECENT_LIMIT + 4)
  assert.equal(boundedSnapshot.recent.at(-1).durationMs, 5)
  assert.throws(() => bounded.record('everything_usage', true, 1), /unknown tracked tool/)

  // A malformed file starts a fresh record instead of failing the store.
  const corruptPath = join(dir, 'corrupt.json')
  await writeFile(corruptPath, '{not json', 'utf8')
  const recovered = createUsageStore({ filePath: corruptPath, now: clock })
  assert.equal(recovered.snapshot().total.calls, 0)
  recovered.record('everything_status', false, 5)
  assert.equal(recovered.snapshot().total.failed, 1)
  assert.equal(JSON.parse(await readFile(corruptPath, 'utf8')).tools.everything_status.calls, 1)

  console.log('usage tests passed')
} finally {
  await rm(dir, { recursive: true, force: true }).catch(() => {})
}
