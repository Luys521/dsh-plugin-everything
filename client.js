window.__ModuleLoader__.load({
  id: 'dsh-plugin-everything',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'everything-usage'
    const USAGE_ROUTE = 'api/dsh-plugin-everything/usage'
    const STYLE_ID = 'dsh-plugin-everything-usage-style'

    const messages = {
      zh: {
        nav: 'Everything 统计',
        title: 'Everything 统计',
        subtitle: '按搜索类型统计调用与命中 · 本机只读记录，不进入对话上下文',
        refresh: '刷新',
        refreshing: '刷新中…',
        loading: '正在读取本机统计…',
        loadFailed: '读取统计失败',
        overview: 'Everything使用概览',
        last7Days: '最近 7 天',
        searchCalls: '搜索调用',
        withResults: '有结果',
        emptyResults: '无结果',
        avgTime: '平均耗时',
        msUnit: 'ms',
        updatedAt: '更新于',
        settings: 'Everything设定',
        settingsMissing: '未找到 Everything.ini，或文件无法读取。',
        notSet: '未设定',
        everythingOffline: 'Everything 离线',
        everythingOnline: 'Everything 在线',
        indexed: '已索引',
        itemsUnit: '条',
        contentIndexOn: '内容索引已开启',
        contentIndexOff: '内容索引已关闭',
        status: '状态',
        indexScope: '索引范围',
        indexedVolumes: '索引卷',
        unindexed: '未索引',
        autoInclude: '自动包含',
        fixedVolumes: '固定卷',
        removableVolumes: '可移动卷',
        networkVolumes: '网络卷',
        on: '开',
        off: '关',
        indexItems: '索引项目',
        fieldSize: '大小',
        fieldDateModified: '修改时间',
        fieldFolderSize: '文件夹大小',
        unindexedItems: '未索引项目',
        fieldCreatedAccessed: '创建/访问时间',
        fieldDateCreated: '创建时间',
        fieldDateAccessed: '访问时间',
        fieldAttributes: '属性',
        fieldRecentChanges: '最近变更',
        reparsePoints: '重解析点',
        follow: '跟随',
        doNotFollow: '不跟随',
        exclusionRules: '排除规则',
        excludeList: '排除列表',
        enabled: '已启用',
        disabled: '未启用',
        hiddenSystem: '隐藏/系统',
        hiddenNotExcluded: '不排除隐藏文件 / 系统文件',
        hiddenExcluded: '排除隐藏文件',
        systemExcluded: '排除系统文件',
        hiddenSystemExcluded: '排除隐藏文件 / 系统文件',
        excludeFolders: '排除文件夹',
        excludeFiles: '排除文件',
        includeOnlyFiles: '仅包含文件',
        none: '无',
        contentIndex: '内容索引',
        enabledWord: '已开启',
        disabledWord: '未开启',
        includeFolders: '包含目录',
        excludedFolders: '排除目录',
        unlimited: '不限',
        onlyIncludeFiles: '仅包含文件',
        maxSize: '大小上限',
        maxSizeRaw: '单位',
        contentEngines: '内容引擎',
        builtinPlain: '内置纯文本',
        propertyExclusions: '属性排除',
        doNotExcludeWord: '不排除',
        excludeWord: '排除',
        searchOptions: '搜索选项',
        enabledLabel: '开启',
        disabledLabel: '关闭',
        searchWildcards: '通配符',
        searchPathSeparator: '路径分隔符匹配',
        searchExpandEnv: '环境变量展开',
        searchAsYouType: '即输即搜',
        searchWholeFilename: '通配符匹配完整文件名',
        searchWholeWord: '全词',
        searchPath: '路径',
        searchCase: '大小写',
        searchDiacritics: '变音',
        searchPrefix: '前缀',
        searchSuffix: '后缀',
        searchIgnorePunctuation: '忽略标点',
        searchIgnoreWhitespace: '空白',
        searchRegex: '正则',
        searchPinyin: '拼音',
        searchLiteral: '字面操作符',
        searchStats: '搜索统计',
        toolName: '工具名称',
        toolDescription: '功能描述',
        callRate: '调用率',
        hitRate: '命中率',
        searchLog: '搜索日志',
        recent20: '最近 20 条',
        time: '时间',
        searchTool: '搜索工具',
        result: '结果',
        duration: '耗时',
        outcomeHit: '命中',
        outcomeEmpty: '无结果',
        outcomeIncomplete: '未完成',
        outcomeUnknown: '未记录',
        keyword: '关键词',
        path: '路径',
        extensions: '限定类型',
        regex: '正则',
        sort: '排序',
        returned: '返回',
        hitTypes: '命中文件类型',
        filesUnit: '个文件',
        resultsUnit: '条结果',
        webpagesUnit: '个网页',
        sourcesLabel: '来源',
        noExtension: '无扩展名',
        noRecentSearches: '还没有搜索调用记录。',
        noSearchTools: '没有可显示的搜索工具。',
        descGlob: '按文件名或路径查找',
        descGrep: '按正则搜索文件内容',
        descWebSearch: '联网搜索',
        descEverythingContent: '用 Everything 按文字搜索',
        descEverythingFind: '用 Everything 按文件名或路径查找',
        descSearchContext: '检索压缩后的会话记录',
      },
      en: {
        nav: 'Everything usage',
        title: 'Everything statistics',
        subtitle: 'Calls and hits by search type · local read-only record, never added to chat context',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        loading: 'Loading local usage…',
        loadFailed: 'Could not load usage',
        overview: 'Everything usage overview',
        last7Days: 'Last 7 days',
        searchCalls: 'Search calls',
        withResults: 'With results',
        emptyResults: 'No results',
        avgTime: 'Average time',
        msUnit: 'ms',
        updatedAt: 'Updated',
        settings: 'Everything settings',
        settingsMissing: 'Everything.ini was not found or could not be read.',
        notSet: 'Not set',
        everythingOffline: 'Everything offline',
        everythingOnline: 'Everything online',
        indexed: 'indexed',
        itemsUnit: 'items',
        contentIndexOn: 'content index on',
        contentIndexOff: 'content index off',
        status: 'Status',
        indexScope: 'Index scope',
        indexedVolumes: 'Indexed volumes',
        unindexed: 'not indexed',
        autoInclude: 'Auto include',
        fixedVolumes: 'fixed',
        removableVolumes: 'removable',
        networkVolumes: 'network',
        on: 'on',
        off: 'off',
        indexItems: 'Indexed properties',
        fieldSize: 'Size',
        fieldDateModified: 'Date modified',
        fieldFolderSize: 'Folder size',
        unindexedItems: 'Not indexed properties',
        fieldCreatedAccessed: 'Created/accessed time',
        fieldDateCreated: 'Created time',
        fieldDateAccessed: 'Accessed time',
        fieldAttributes: 'Attributes',
        fieldRecentChanges: 'Recent changes',
        reparsePoints: 'Reparse points',
        follow: 'Follow',
        doNotFollow: 'Do not follow',
        exclusionRules: 'Exclusion rules',
        excludeList: 'Exclusion list',
        enabled: 'Enabled',
        disabled: 'Disabled',
        hiddenSystem: 'Hidden/system',
        hiddenNotExcluded: 'Do not exclude hidden / system files',
        hiddenExcluded: 'Exclude hidden files',
        systemExcluded: 'Exclude system files',
        hiddenSystemExcluded: 'Exclude hidden / system files',
        excludeFolders: 'Excluded folders',
        excludeFiles: 'Excluded files',
        includeOnlyFiles: 'Only include files',
        none: 'None',
        contentIndex: 'Content index',
        enabledWord: 'Enabled',
        disabledWord: 'Disabled',
        includeFolders: 'Included folders',
        excludedFolders: 'Excluded folders',
        unlimited: 'Unlimited',
        onlyIncludeFiles: 'Only include files',
        maxSize: 'Size limit',
        maxSizeRaw: 'unit',
        contentEngines: 'Content handlers',
        builtinPlain: 'built-in plain text',
        propertyExclusions: 'Property exclusions',
        doNotExcludeWord: 'Do not exclude',
        excludeWord: 'Exclude',
        searchOptions: 'Search options',
        enabledLabel: 'On',
        disabledLabel: 'Off',
        searchWildcards: 'Wildcards',
        searchPathSeparator: 'Path separator matching',
        searchExpandEnv: 'Expand environment variables',
        searchAsYouType: 'Search as you type',
        searchWholeFilename: 'Whole filename with wildcards',
        searchWholeWord: 'Whole word',
        searchPath: 'Path',
        searchCase: 'Case',
        searchDiacritics: 'Diacritics',
        searchPrefix: 'Prefix',
        searchSuffix: 'Suffix',
        searchIgnorePunctuation: 'Ignore punctuation',
        searchIgnoreWhitespace: 'Whitespace',
        searchRegex: 'Regex',
        searchPinyin: 'Pinyin',
        searchLiteral: 'Literal operators',
        searchStats: 'Search statistics',
        toolName: 'Tool',
        toolDescription: 'Description',
        callRate: 'Call share',
        hitRate: 'Hit rate',
        searchLog: 'Search log',
        recent20: 'Latest 20',
        time: 'Time',
        searchTool: 'Search tool',
        result: 'Result',
        duration: 'Duration',
        outcomeHit: 'Hit',
        outcomeEmpty: 'No results',
        outcomeIncomplete: 'Incomplete',
        outcomeUnknown: 'Unknown',
        keyword: 'Query',
        path: 'Path',
        extensions: 'Types filter',
        regex: 'Regex',
        sort: 'Sort',
        returned: 'Returned',
        hitTypes: 'Hit types',
        filesUnit: 'file(s)',
        resultsUnit: 'result(s)',
        webpagesUnit: 'page(s)',
        sourcesLabel: 'Sources',
        noExtension: 'no extension',
        noRecentSearches: 'No search calls recorded yet.',
        noSearchTools: 'No search tools to show.',
        descGlob: 'Find by filename or path',
        descGrep: 'Search file contents with a regex',
        descWebSearch: 'Web search',
        descEverythingContent: 'Search text with Everything',
        descEverythingFind: 'Find filenames or paths with Everything',
        descSearchContext: 'Search compacted conversation history',
      },
    }

    const STYLES = String.raw`
.dsh-eu-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 22px;
  min-width: 0;
}
.dsh-eu-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.dsh-eu-heading { min-width: 0; }
.dsh-eu-title {
  margin: 0;
  font-size: 20px;
  line-height: 28px;
  font-weight: 600;
}
.dsh-eu-subtitle {
  margin: 2px 0 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-refresh {
  flex: none;
  height: 32px;
  min-width: 60px;
  padding: 0 14px;
  box-sizing: border-box;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-md);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
}
@media (hover: hover) {
  .dsh-eu-refresh:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
}
.dsh-eu-refresh:disabled { opacity: 0.55; cursor: default; }
.dsh-eu-refresh:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-eu-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 0.5px solid var(--dsw-alias-settings-card-stroke);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-alias-settings-card-fill);
  min-width: 0;
}
.dsh-eu-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.dsh-eu-card-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
  white-space: nowrap;
}
.dsh-eu-caption {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-align: right;
}
.dsh-eu-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.dsh-eu-metric {
  min-width: 0;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-eu-metric-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-eu-metric-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin-top: 3px;
  color: var(--dsw-alias-label-primary);
  font-size: 26px;
  line-height: 34px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-eu-metric-unit {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 500;
}
.dsh-eu-tone-good { color: var(--dsw-alias-state-success-primary); }
.dsh-eu-tone-warn { color: var(--dsw-alias-state-warning-primary, #C9922E); }
.dsh-eu-meta-line {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  padding: 0 2px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-settings-status {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  line-height: 20px;
  overflow-wrap: anywhere;
}
.dsh-eu-settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 14px 28px;
  align-items: start;
}
.dsh-eu-settings-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.dsh-eu-group { min-width: 0; }
.dsh-eu-group-title {
  margin-bottom: 3px;
  color: var(--dsw-alias-state-business-primary, var(--dsw-alias-label-secondary));
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
  letter-spacing: 0.2px;
}
.dsh-eu-fields { display: flex; flex-direction: column; gap: 1px; }
.dsh-eu-field {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  column-gap: 10px;
  align-items: baseline;
  min-width: 0;
}
.dsh-eu-field-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-eu-field-value {
  min-width: 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 20px;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.dsh-eu-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Cascadia Mono", monospace;
}
.dsh-eu-rule {
  height: 0;
  margin: 2px 0;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-eu-table {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  line-height: 20px;
  min-width: 0;
}
.dsh-eu-row {
  display: grid;
  align-items: start;
  column-gap: 12px;
  min-width: 0;
  padding: 6px 0;
}
.dsh-eu-row.is-header {
  min-height: 28px;
  padding: 0 0 6px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  font-weight: 600;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-eu-row.is-data + .dsh-eu-row.is-data {
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-eu-tools .dsh-eu-row {
  grid-template-columns: minmax(110px, 164px) minmax(110px, 1fr) 64px 58px;
}
.dsh-eu-tools .dsh-eu-tool-name { font-size: 13px; font-weight: 500; overflow-wrap: anywhere; }
.dsh-eu-tools .dsh-eu-tool-desc { font-size: 12px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dsh-eu-tools .dsh-eu-tool-stat { font-size: 13px; font-weight: 500; }
.dsh-eu-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dsh-eu-muted { color: var(--dsw-alias-label-tertiary); }
.dsh-eu-empty { margin: 0; color: var(--dsw-alias-label-tertiary); }
.dsh-eu-log .dsh-eu-row {
  grid-template-columns: minmax(120px, 1.35fr) minmax(110px, 1.7fr) 92px 58px;
}
.dsh-eu-log .dsh-eu-row.is-header {
  grid-template-columns: minmax(120px, 1.35fr) minmax(110px, 1.7fr) 92px 58px;
}
.dsh-eu-log .dsh-eu-row.is-main { padding: 6px 0 0; }
.dsh-eu-log-time { font-size: 12px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.dsh-eu-log-tool { font-size: 12.5px; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dsh-eu-result { font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-eu-result.is-hit { color: var(--dsw-alias-state-success-primary); }
.dsh-eu-result.is-empty { color: var(--dsw-alias-state-warning-primary, #C9922E); }
.dsh-eu-result.is-incomplete { color: var(--dsw-alias-state-error-primary); }
.dsh-eu-result.is-unknown { color: var(--dsw-alias-label-tertiary); }
.dsh-eu-log-duration { font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.dsh-eu-recent-item { min-width: 0; }
.dsh-eu-recent-item + .dsh-eu-recent-item { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.dsh-eu-recent-item:last-child .dsh-eu-call-detail { margin-bottom: 1px; }
.dsh-eu-call-detail {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 3px 0 8px;
  padding: 7px 10px 7px 11px;
  border-left: 2px solid var(--dsw-alias-state-business-primary, var(--dsw-alias-border-l3));
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 12px;
  line-height: 19px;
  overflow-wrap: anywhere;
}
.dsh-eu-detail-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 14px;
  min-width: 0;
}
.dsh-eu-detail-row + .dsh-eu-detail-row {
  padding-top: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-eu-kv {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
}
.dsh-eu-k {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 19px;
  letter-spacing: 0.02em;
}
.dsh-eu-v { color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.dsh-eu-kv.is-query .dsh-eu-v {
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  font-weight: 600;
}
.dsh-eu-kv.is-returned .dsh-eu-v {
  color: var(--dsw-alias-state-business-primary, var(--dsw-alias-label-primary));
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dsh-eu-kv.is-types .dsh-eu-v {
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsh-eu-error {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-state-error-primary);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-error-detail { opacity: 0.85; overflow-wrap: anywhere; }
@media (max-width: 520px) {
  .dsh-eu-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dsh-eu-tools .dsh-eu-row,
  .dsh-eu-log .dsh-eu-row,
  .dsh-eu-log .dsh-eu-row.is-header {
    column-gap: 6px;
  }
  .dsh-eu-tools .dsh-eu-row { grid-template-columns: minmax(86px, 0.9fr) minmax(0, 1.2fr) 48px 48px; }
  .dsh-eu-log .dsh-eu-row,
  .dsh-eu-log .dsh-eu-row.is-header { grid-template-columns: minmax(112px, 1.3fr) minmax(80px, 1fr) 70px 48px; }
  .dsh-eu-field { grid-template-columns: 76px minmax(0, 1fr); column-gap: 6px; }
}
`

    function ensureStyles() {
      if (typeof document === 'undefined') return
      let element = document.getElementById(STYLE_ID)
      if (!element) {
        element = document.createElement('style')
        element.id = STYLE_ID
        document.head.appendChild(element)
      }
      if (element.textContent !== STYLES) element.textContent = STYLES
    }

    const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
    const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

    function isSearchCounter(value) {
      return isObject(value)
        && ['calls', 'hitCalls', 'emptyCalls', 'incompleteCalls', 'unknownCalls', 'results', 'totalMs', 'averageMs']
          .every((key) => isNumber(value[key]))
    }

    function isFileTypeCount(value) {
      return isObject(value) && typeof value.type === 'string' && isNumber(value.count)
    }

    function isRecentEntry(item) {
      if (!isObject(item)
        || typeof item.at !== 'string'
        || typeof item.tool !== 'string'
        || !['hit', 'empty', 'incomplete', 'unknown'].includes(item.outcome)
        || !isNumber(item.durationMs)) return false
      if (item.resultUnit !== undefined && typeof item.resultUnit !== 'string') return false
      if (item.resultCount !== undefined && !isNumber(item.resultCount)) return false
      if (item.query !== undefined && typeof item.query !== 'string') return false
      if (item.path !== undefined && typeof item.path !== 'string') return false
      if (item.sort !== undefined && typeof item.sort !== 'string') return false
      if (item.extensions !== undefined && typeof item.extensions !== 'string') return false
      if (item.regex !== undefined && typeof item.regex !== 'boolean') return false
      if (item.fileTypes !== undefined
        && (!Array.isArray(item.fileTypes) || !item.fileTypes.every(isFileTypeCount))) return false
      return true
    }

    function isSearchToolRow(item) {
      return isObject(item)
        && typeof item.name === 'string'
        && typeof item.description === 'string'
        && isSearchCounter(item)
        && isNumber(item.callShare)
        && isNumber(item.hitRate)
    }

    function isSnapshot(value) {
      return isObject(value)
        && typeof value.trackingSince === 'string'
        && typeof value.generatedAt === 'string'
        && isSearchCounter(value.total)
        && isSearchCounter(value.overview7d)
        && typeof value.overview7d.from === 'string'
        && typeof value.overview7d.to === 'string'
        && Array.isArray(value.searchTools)
        && value.searchTools.every(isSearchToolRow)
        && Array.isArray(value.recent)
        && value.recent.every(isRecentEntry)
        && isObject(value.statusChecks)
        && isObject(value.lastStatus)
        && typeof value.lastStatus.at === 'string'
        && typeof value.lastStatus.reachable === 'boolean'
        && typeof value.lastStatus.everythingVersion === 'string'
        && isObject(value.everythingSettings)
        && Array.isArray(value.byCallType)
        && Array.isArray(value.fileTypes)
    }

    async function requestUsage(signal) {
      // Resolve against the document base so deployments under a path prefix
      // keep the route prefix. The desktop shell may provide its own carrier.
      const url = new URL(USAGE_ROUTE, document.baseURI).href
      const transport = globalThis.__DSH_TRANSPORT__
      const fetchImpl = transport && typeof transport.fetch === 'function'
        ? transport.fetch.bind(transport)
        : globalThis.fetch.bind(globalThis)
      const response = await fetchImpl(url, {
        method: 'GET',
        headers: { accept: 'application/json' },
        cache: 'no-store',
        credentials: 'same-origin',
        signal,
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const value = await response.json()
      if (!isSnapshot(value)) throw new Error('unexpected usage response')
      return value
    }

    function countText(value) {
      return Number(value).toLocaleString('en-US')
    }

    function durationText(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      if (number >= 1000) return `${(Math.round(number / 100) / 10).toLocaleString('en-US')} s`
      return `${Math.round(number)} ms`
    }

    function percentText(value) {
      const number = Number(value)
      return Number.isFinite(number) ? `${(number * 100).toFixed(1)}%` : '—'
    }

    const pad = (value) => String(value).padStart(2, '0')

    function timestamp(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} `
        + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function timeOnly(value) {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return '—'
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    }

    function outcomeClass(entry) {
      if (entry.outcome === 'hit') return 'hit'
      if (entry.outcome === 'empty') return 'empty'
      if (entry.outcome === 'incomplete') return 'incomplete'
      return 'unknown'
    }

    function outcomeText(entry, t) {
      if (entry.outcome === 'hit') return `${t('outcomeHit')} ${countText(entry.resultCount ?? 0)}`
      if (entry.outcome === 'empty') return t('outcomeEmpty')
      if (entry.outcome === 'incomplete') return t('outcomeIncomplete')
      return t('outcomeUnknown')
    }

    function unitText(unit, t) {
      if (unit === 'files') return t('filesUnit')
      if (unit === 'sources') return t('webpagesUnit')
      return t('resultsUnit')
    }

    const TOOL_DESCRIPTION_KEYS = {
      glob: 'descGlob',
      grep: 'descGrep',
      web_search: 'descWebSearch',
      everything_content: 'descEverythingContent',
      everything_find: 'descEverythingFind',
      search_context: 'descSearchContext',
    }

    function toolDescription(name, fallback, t) {
      const key = TOOL_DESCRIPTION_KEYS[name]
      if (key) {
        const text = t(key)
        if (typeof text === 'string' && text && text !== key) return text
      }
      return fallback || name
    }

    function recentDetail(entry, t) {
      const parameters = []
      const results = []
      if (entry.query !== undefined) {
        parameters.push({ key: 'query', label: t('keyword'), value: entry.query, mono: true, tone: 'query' })
      }
      if (entry.path !== undefined) {
        parameters.push({ key: 'path', label: t('path'), value: entry.path, mono: true })
      }
      if (entry.extensions !== undefined) {
        parameters.push({ key: 'extensions', label: t('extensions'), value: entry.extensions, mono: true })
      }
      if (entry.regex === true) {
        parameters.push({ key: 'regex', value: t('regex') })
      }
      if (entry.sort !== undefined) {
        parameters.push({ key: 'sort', label: t('sort'), value: entry.sort, mono: true })
      }
      if (entry.resultCount !== undefined) {
        const source = entry.resultUnit === 'sources'
        results.push({
          key: 'returned',
          label: source ? t('sourcesLabel') : t('returned'),
          value: `${countText(entry.resultCount)} ${unitText(entry.resultUnit, t)}`,
          tone: 'returned',
        })
      }
      if (Array.isArray(entry.fileTypes) && entry.fileTypes.length > 0) {
        results.push({
          key: 'types',
          label: t('hitTypes'),
          value: entry.fileTypes.map((item) => {
            const type = item.type === '' ? t('noExtension') : item.type
            return `${type} ×${countText(item.count)}`
          }).join(' · '),
          mono: true,
          tone: 'types',
        })
      }
      if (parameters.length === 0 && results.length === 0) return null
      const detailRow = (key, className, items) => items.length === 0 ? null : h('div', {
        key,
        className: `dsh-eu-detail-row ${className}`,
      }, items.map((item) => h('span', {
        key: item.key,
        className: `dsh-eu-kv${item.tone ? ` is-${item.tone}` : ''}`,
      },
      item.label ? h('span', { className: 'dsh-eu-k' }, item.label) : null,
      h('span', { className: item.mono ? 'dsh-eu-v dsh-eu-mono' : 'dsh-eu-v' }, item.value))))
      return h('div', { className: 'dsh-eu-call-detail' },
        detailRow('parameters', 'is-parameters', parameters),
        detailRow('results', 'is-results', results))
    }

    function Metric({ label, value, unit, tone }) {
      return h('div', { className: 'dsh-eu-metric' },
        h('div', { className: 'dsh-eu-metric-label' }, label),
        h('div', { className: `dsh-eu-metric-value${tone ? ` dsh-eu-tone-${tone}` : ''}` },
          value,
          unit ? h('span', { className: 'dsh-eu-metric-unit' }, unit) : null))
    }

    function SettingGroup({ title, children }) {
      return h('div', { className: 'dsh-eu-group' },
        h('div', { className: 'dsh-eu-group-title' }, title),
        h('div', { className: 'dsh-eu-fields' }, children))
    }

    function Field({ label, value, mono, children }) {
      return h('div', { className: 'dsh-eu-field' },
        h('span', { className: 'dsh-eu-field-label', title: label }, label),
        h('span', { className: `dsh-eu-field-value${mono ? ' dsh-eu-mono' : ''}` }, children || value))
    }

    function SettingsFields({ settings, t }) {
      const volumes = settings.volumes || { indexed: [] }
      const content = settings.content || {}
      const lines = (items, fallback) => (Array.isArray(items) && items.length > 0
        ? items.join('\n')
        : fallback)
      const extensions = Array.isArray(content.includeFiles) && content.includeFiles.length > 0
        ? content.includeFiles
          .map((item) => String(item).startsWith('*.') ? String(item).slice(1) : String(item))
          .join('/')
        : t('notSet')

      return h(SettingGroup, { title: t('indexScope') },
        h(Field, {
          label: t('indexedVolumes'),
          value: Array.isArray(volumes.indexed) && volumes.indexed.length > 0
            ? volumes.indexed.join(' ')
            : t('notSet'),
          mono: true,
        }),
        h(Field, {
          label: t('contentIndex'),
          value: content.enabled ? t('enabledWord') : t('disabledWord'),
        }),
        h(Field, { label: t('indexScope'), value: extensions, mono: true }),
        h(Field, {
          label: t('includeFolders'),
          value: lines(content.includeFolders, t('notSet')),
          mono: content.includeFolders?.length > 0,
        }),
        h(Field, {
          label: t('excludedFolders'),
          value: lines(content.excludeFolders, t('notSet')),
          mono: true,
        }))
    }

    function UsageSection({ t }) {
      const [data, setData] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [nonce, setNonce] = React.useState(0)
      const refresh = React.useCallback(() => setNonce((value) => value + 1), [])

      React.useEffect(() => {
        let cancelled = false
        let controller = null

        const load = async () => {
          controller?.abort()
          const next = new AbortController()
          controller = next
          try {
            const value = await requestUsage(next.signal)
            if (cancelled) return
            setData(value)
            setError(null)
          } catch (failure) {
            if (cancelled || failure?.name === 'AbortError') return
            setError(failure?.message || String(failure))
          } finally {
            if (!cancelled) setLoading(false)
          }
        }

        setLoading(true)
        void load()
        const timer = globalThis.setInterval(() => {
          if (document.visibilityState !== 'hidden') void load()
        }, 3000)
        return () => {
          cancelled = true
          controller?.abort()
          globalThis.clearInterval(timer)
        }
      }, [nonce])

      const body = []
      if (!data && loading) {
        body.push(h('div', { key: 'loading', className: 'dsh-eu-card dsh-eu-empty' }, t('loading')))
      }
      if (data) {
        const week = data.overview7d
        const settings = data.everythingSettings

        body.push(h('section', { key: 'overview', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('overview')),
            h('span', { className: 'dsh-eu-caption' }, t('last7Days'))),
          h('div', { className: 'dsh-eu-metrics' },
            h(Metric, { label: t('searchCalls'), value: countText(week.calls) }),
            h(Metric, { label: t('withResults'), value: countText(week.hitCalls), tone: 'good' }),
            h(Metric, { label: t('emptyResults'), value: countText(week.emptyCalls), tone: 'warn' }),
            h(Metric, {
              label: t('avgTime'),
              value: week.calls === 0 ? '—' : String(Math.round(week.averageMs)),
              unit: week.calls === 0 ? '' : t('msUnit'),
            })),
          h('div', { className: 'dsh-eu-meta-line' },
            `${t('updatedAt')} ${timeOnly(data.generatedAt)}`)))

        body.push(h('section', { key: 'settings', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('settings'))),
          settings.available
            ? h(SettingsFields, { settings, t })
            : h('p', { className: 'dsh-eu-empty' }, t('settingsMissing'))))

        body.push(h('section', { key: 'stats', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('searchStats'))),
          data.searchTools.length === 0
            ? h('p', { className: 'dsh-eu-empty' }, t('noSearchTools'))
            : h('div', { className: 'dsh-eu-table dsh-eu-tools' },
              h('div', { className: 'dsh-eu-row is-header' },
                h('span', null, t('toolName')),
                h('span', null, t('toolDescription')),
                h('span', { className: 'dsh-eu-num' }, t('callRate')),
                h('span', { className: 'dsh-eu-num' }, t('hitRate'))),
              data.searchTools.map((item) => h('div', { key: item.name, className: 'dsh-eu-row is-data' },
                h('span', { className: 'dsh-eu-tool-name dsh-eu-mono' }, item.name),
                h('span', { className: 'dsh-eu-tool-desc' }, toolDescription(item.name, item.description, t)),
                h('span', { className: 'dsh-eu-tool-stat dsh-eu-num' }, percentText(item.callShare)),
                h('span', { className: 'dsh-eu-tool-stat dsh-eu-num' },
                  item.calls === 0 ? '—' : percentText(item.hitRate)))))))

        body.push(h('section', { key: 'log', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('searchLog')),
            h('span', { className: 'dsh-eu-caption' }, t('recent20'))),
          h('div', { className: 'dsh-eu-table dsh-eu-log' },
            h('div', { className: 'dsh-eu-row is-header' },
              h('span', null, t('time')),
              h('span', null, t('searchTool')),
              h('span', null, t('result')),
              h('span', { className: 'dsh-eu-num' }, t('duration'))),
            data.recent.length === 0
              ? h('p', { className: 'dsh-eu-empty', style: { paddingTop: '8px' } }, t('noRecentSearches'))
              : data.recent.map((entry, index) => h('div', { key: `${entry.at}-${entry.tool}-${index}`, className: 'dsh-eu-recent-item' },
                h('div', { className: 'dsh-eu-row is-main' },
                  h('span', { className: 'dsh-eu-log-time dsh-eu-mono' }, timestamp(entry.at)),
                  h('span', { className: 'dsh-eu-log-tool dsh-eu-mono' }, entry.tool),
                  h('span', { className: `dsh-eu-result is-${outcomeClass(entry)}` }, outcomeText(entry, t)),
                  h('span', { className: 'dsh-eu-log-duration dsh-eu-num' }, durationText(entry.durationMs))),
                recentDetail(entry, t))))))
      }

      return h('section', { className: 'dsh-eu-page', 'aria-label': t('title') },
        h('div', { className: 'dsh-eu-head' },
          h('div', { className: 'dsh-eu-heading' },
            h('h2', { className: 'dsh-eu-title' }, t('title')),
            h('p', { className: 'dsh-eu-subtitle' }, t('subtitle'))),
          h('button', {
            type: 'button',
            className: 'dsh-eu-refresh',
            disabled: loading,
            onClick: refresh,
          }, loading ? t('refreshing') : t('refresh'))),
        error
          ? h('div', { className: 'dsh-eu-error', role: 'alert' },
            h('strong', null, t('loadFailed')),
            h('span', { className: 'dsh-eu-error-detail' }, error))
          : null,
        body)
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ensureStyles()
        ctx.effect(() => ctx.locale.register(NS, messages), 'everything-search: settings locale')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'everything-usage',
          order: 110,
          label: () => t('nav'),
          locale: NS,
        }, UsageSection))
      },
    }
  },
})
