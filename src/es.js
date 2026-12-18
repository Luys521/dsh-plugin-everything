import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * The default ES binary location: the per-user WindowsApps folder, which ES's
 * installer puts on PATH but which execFile cannot resolve by bare name.
 * Resolved at load time from the environment so the plugin works under any user
 * profile; config.esPath overrides it.
 */
export const DEFAULT_ES = join(
  process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'),
  'Microsoft',
  'WindowsApps',
  'es.exe',
)

/**
 * Name the target instance for messages: the default instance has no name.
 */
export function describeInstance(config) {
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
export async function runEs(config, args, signal) {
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
export async function runEsText(config, args, signal) {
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
export function parseExportedPaths(text) {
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
