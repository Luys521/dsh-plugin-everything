import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/**
 * The Everything configuration shown read-only on the Settings page.
 * Everything keeps these values in Everything.ini, not in the Windows
 * registry. Only the [Everything] section is relevant.
 */
export function defaultEverythingIni(env = process.env) {
  const configured = typeof env.APPDATA === 'string' ? env.APPDATA.trim() : ''
  const appData = configured || join(homedir(), 'AppData', 'Roaming')
  return join(appData, 'Everything', 'Everything.ini')
}

/** Parse one [Everything] section into a flat key/value map. */
export function parseEverythingIni(text) {
  const values = {}
  let section = ''
  for (const raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith(';') || line.startsWith('#')) continue
    if (line.startsWith('[') && line.endsWith(']')) {
      section = line.slice(1, -1).trim()
      continue
    }
    if (section !== 'Everything') continue
    const equals = line.indexOf('=')
    if (equals <= 0) continue
    values[line.slice(0, equals).trim()] = line.slice(equals + 1).trim()
  }
  return values
}

const valueOf = (values, key) => (Object.hasOwn(values, key) ? values[key] : '')
const boolValue = (values, key, fallback = false) => {
  const raw = valueOf(values, key)
  if (raw === '') return fallback
  return raw === '1' || raw.toLowerCase() === 'true'
}
const numberValue = (values, key) => {
  const number = Number(valueOf(values, key))
  return Number.isFinite(number) ? number : 0
}
const listValue = (values, key) => {
  const raw = valueOf(values, key)
  if (!raw) return []
  return raw.split(';').map((part) => part.trim()).filter(Boolean)
}
const colonListValue = (values, key) => {
  const raw = valueOf(values, key)
  if (!raw) return []
  return raw.split(',').map((part) => part.trim()).filter(Boolean)
}

function detectVolumes() {
  const found = []
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    try {
      if (existsSync(`${letter}:\\`)) found.push(`${letter}:`)
    } catch {
      // A missing or unavailable drive is simply not listed.
    }
  }
  return found
}

function volumeProjection(values, detected) {
  const paths = colonListValue(values, 'ntfs_volume_paths').map((path) => path.toUpperCase())
  const flags = colonListValue(values, 'ntfs_volume_includes')
  const indexed = paths.filter((path, index) => flags[index] !== '0')
  const listed = new Set(paths)
  const all = [...new Set([...detected.map((path) => path.toUpperCase()), ...paths])]
  const unindexed = all.filter((path) => !listed.has(path))
  return { indexed, unindexed }
}

/** Turn the parsed [Everything] map plus detected drive letters into the UI contract. */
export function everythingSettingsFromValues(values, { volumes = detectVolumes() } = {}) {
  const volumeList = Array.isArray(volumes)
    ? volumes.map((item) => String(item).toUpperCase().replace(/\\+$/, ''))
    : detectVolumes()

  return {
    available: true,
    volumes: volumeProjection(values, volumeList),
    autoInclude: {
      fixed: boolValue(values, 'auto_include_fixed_volumes'),
      removable: boolValue(values, 'auto_include_removable_volumes'),
      remote: boolValue(values, 'auto_include_remote_volumes'),
    },
    indexFields: {
      size: boolValue(values, 'index_size'),
      dateModified: boolValue(values, 'index_date_modified'),
      folderSize: boolValue(values, 'index_folder_size'),
      dateCreated: boolValue(values, 'index_date_created'),
      dateAccessed: boolValue(values, 'index_date_accessed'),
      attributes: boolValue(values, 'index_attributes'),
      recentChanges: boolValue(values, 'index_recent_changes'),
    },
    followReparsePoints: boolValue(values, 'follow_reparse_points'),
    exclude: {
      enabled: boolValue(values, 'exclude_list_enabled'),
      hidden: boolValue(values, 'exclude_hidden_files_and_folders'),
      system: boolValue(values, 'exclude_system_files_and_folders'),
      folders: listValue(values, 'exclude_folders'),
      files: listValue(values, 'exclude_files'),
      includeOnlyFiles: listValue(values, 'include_only_files'),
    },
    content: {
      enabled: boolValue(values, 'content_indexing_enabled'),
      includeFolders: listValue(values, 'content_indexing_include_only_folders'),
      excludeFolders: listValue(values, 'content_indexing_exclude_folders'),
      includeFiles: listValue(values, 'content_indexing_include_only_files'),
      excludeFiles: listValue(values, 'content_indexing_exclude_files'),
      maxSize: numberValue(values, 'content_indexing_max_size'),
      maxSizeUnit: numberValue(values, 'content_indexing_max_size_unit'),
      ifilter: boolValue(values, 'content_ifilter'),
      plainText: boolValue(values, 'content_builtin_text_plain_handler'),
      eml: boolValue(values, 'content_builtin_eml_handler'),
      excludeNotContentIndexed: boolValue(values, 'content_indexing_exclude_not_content_indexed'),
      excludeRecallOnDataAccess: boolValue(values, 'content_indexing_exclude_recall_on_data_access'),
    },
    search: {
      wildcards: boolValue(values, 'wildcards'),
      pathSeparator: boolValue(values, 'match_path_when_search_contains_path_separator2'),
      expandEnv: boolValue(values, 'expand_environment_variables2'),
      asYouType: boolValue(values, 'search_as_you_type'),
      wholeFilenameWildcards: boolValue(values, 'match_whole_filename_when_using_wildcards'),
      wholeWord: boolValue(values, 'match_whole_word'),
      path: boolValue(values, 'match_path'),
      caseSensitive: boolValue(values, 'match_case'),
      diacritics: boolValue(values, 'match_diacritics'),
      prefix: boolValue(values, 'match_prefix'),
      suffix: boolValue(values, 'match_suffix'),
      ignorePunctuation: boolValue(values, 'ignore_punctuation'),
      ignoreWhitespace: boolValue(values, 'ignore_whitespace'),
      regex: boolValue(values, 'match_regex'),
      pinyin: boolValue(values, 'pinyin'),
      literalOperators: boolValue(values, 'allow_literal_operators'),
    },
  }
}

/**
 * Read Everything.ini on each call so the Settings page reflects changes
 * without restarting DSH. A missing/unreadable file is not an error that can
 * break the statistics page: callers get `{ available: false }`.
 */
export function readEverythingSettings({ env = process.env, filePath, volumes } = {}) {
  try {
    const path = filePath || defaultEverythingIni(env)
    const values = parseEverythingIni(readFileSync(path, 'utf8'))
    return everythingSettingsFromValues(values, volumes === undefined ? {} : { volumes })
  } catch {
    return { available: false }
  }
}
