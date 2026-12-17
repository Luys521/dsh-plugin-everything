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
        title: 'Everything 调用统计',
        subtitle: '本插件三个 Everything 工具在本机的调用次数、成功情况和耗时。',
        refresh: '刷新',
        refreshing: '刷新中…',
        loading: '正在读取本机统计…',
        loadFailed: '读取统计失败',
        calls: '调用次数',
        succeeded: '成功',
        failed: '失败',
        avgTime: '平均耗时',
        trackingSince: '统计起点',
        updatedAt: '更新时间',
        successRate: '成功率',
        byTool: '按工具',
        tool: '工具',
        recent: '最近调用',
        newestFirst: '新的在前',
        time: '时间',
        result: '结果',
        duration: '耗时',
        ok: '成功',
        noRecentCalls: '还没有调用记录。',
        emptyHint: '在对话里使用 everything_find、everything_content 或 everything_status 后，这里就会出现记录。',
        scopeNote: '只统计 everything_find、everything_content 和 everything_status，不统计 everything_usage 自身。',
        privacyNote: '数据只保存在本机，不会自动进入对话上下文；打开此页面也不会调用模型。',
      },
      en: {
        nav: 'Everything usage',
        title: 'Everything tool usage',
        subtitle: 'Local call counts, outcomes and timing for the three Everything tools of this plugin.',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        loading: 'Loading local usage…',
        loadFailed: 'Could not load usage',
        calls: 'Calls',
        succeeded: 'Succeeded',
        failed: 'Failed',
        avgTime: 'Average time',
        trackingSince: 'Tracking since',
        updatedAt: 'Updated',
        successRate: 'Success rate',
        byTool: 'By tool',
        tool: 'Tool',
        recent: 'Recent calls',
        newestFirst: 'Newest first',
        time: 'Time',
        result: 'Result',
        duration: 'Duration',
        ok: 'OK',
        noRecentCalls: 'No calls recorded yet.',
        emptyHint: 'Once everything_find, everything_content or everything_status is used in a conversation, its calls appear here.',
        scopeNote: 'Counts only everything_find, everything_content and everything_status; everything_usage itself is not counted.',
        privacyNote: 'Data stays on this machine and is never added to the model context automatically. Opening this page does not call the model.',
      },
    }

    const STYLES = String.raw`
.dsh-eu-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  line-height: 22px;
}
.dsh-eu-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}
.dsh-eu-heading {
  min-width: 0;
}
.dsh-eu-title {
  margin: 0;
  font-size: 16px;
  line-height: 24px;
  font-weight: 600;
}
.dsh-eu-subtitle {
  margin: 4px 0 0;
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
  .dsh-eu-refresh:hover:not(:disabled) {
    background: var(--dsw-alias-interactive-bg-hover);
  }
}
.dsh-eu-refresh:disabled {
  opacity: 0.55;
  cursor: default;
}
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
}
.dsh-eu-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.dsh-eu-metric {
  min-width: 0;
  padding: 12px 14px;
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
  margin-top: 4px;
  font-size: 22px;
  line-height: 30px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsh-eu-metric-value.is-failed {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-eu-meta-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 2px 2px 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-hint {
  padding: 10px 14px;
  border: 0.5px dashed var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-lg);
  color: var(--dsw-alias-label-secondary);
}
.dsh-eu-card-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.dsh-eu-card-title {
  margin: 0;
  font-size: 14px;
  line-height: 22px;
  font-weight: 500;
}
.dsh-eu-caption {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-table {
  display: flex;
  flex-direction: column;
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-tr {
  display: grid;
  align-items: center;
  column-gap: 10px;
  min-height: 34px;
}
.dsh-eu-tr + .dsh-eu-tr {
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsh-eu-table-tools .dsh-eu-tr {
  grid-template-columns: minmax(140px, 1.6fr) 56px 56px 56px 88px;
}
.dsh-eu-table-recent .dsh-eu-tr {
  grid-template-columns: minmax(140px, 1.45fr) minmax(140px, 1.3fr) 62px 76px;
}
.dsh-eu-th {
  min-height: 28px;
  color: var(--dsw-alias-label-tertiary);
}
.dsh-eu-tool {
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Cascadia Mono", monospace;
  overflow-wrap: anywhere;
}
.dsh-eu-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dsh-eu-zero {
  color: var(--dsw-alias-label-tertiary);
}
.dsh-eu-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.dsh-eu-status::before {
  content: "";
  width: 6px;
  height: 6px;
  flex: none;
  border-radius: 50%;
  background: currentColor;
}
.dsh-eu-status.is-ok {
  color: var(--dsw-alias-state-success-primary);
}
.dsh-eu-status.is-failed {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-eu-empty {
  margin: 0;
  color: var(--dsw-alias-label-tertiary);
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
.dsh-eu-error strong {
  font-weight: 600;
}
.dsh-eu-error-detail {
  opacity: 0.85;
  overflow-wrap: anywhere;
}
.dsh-eu-notes {
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-eu-note {
  margin: 0;
}
@media (max-width: 640px) {
  .dsh-eu-metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .dsh-eu-table-tools .dsh-eu-tr {
    grid-template-columns: minmax(112px, 1.5fr) 38px 38px 38px 62px;
    column-gap: 6px;
  }
  .dsh-eu-table-recent .dsh-eu-tr {
    grid-template-columns: minmax(108px, 1.2fr) minmax(110px, 1.3fr) 48px 62px;
    column-gap: 6px;
  }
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

    function isCounter(value) {
      return value !== null && typeof value === 'object'
        && ['calls', 'succeeded', 'failed', 'totalMs', 'averageMs'].every(
          (key) => typeof value[key] === 'number' && Number.isFinite(value[key]),
        )
    }

    function isSnapshot(value) {
      return value !== null && typeof value === 'object'
        && typeof value.trackingSince === 'string'
        && typeof value.generatedAt === 'string'
        && isCounter(value.total)
        && Array.isArray(value.byTool)
        && value.byTool.every((item) => isCounter(item) && typeof item.tool === 'string')
        && Array.isArray(value.recent)
        && value.recent.every((item) => item !== null && typeof item === 'object'
          && typeof item.at === 'string'
          && typeof item.tool === 'string'
          && typeof item.ok === 'boolean'
          && typeof item.durationMs === 'number' && Number.isFinite(item.durationMs))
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
      return Number(value).toLocaleString()
    }

    function durationText(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      if (number >= 100) return `${Math.round(number).toLocaleString()} ms`
      return `${Math.round(number * 10) / 10} ms`
    }

    function successRate(part, whole) {
      if (!whole) return '—'
      return `${(Math.round((part / whole) * 1000) / 10).toFixed(1)}%`
    }

    function timestamp(value) {
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
    }

    function Metric({ label, value, tone }) {
      return h('div', { className: 'dsh-eu-metric' },
        h('div', { className: 'dsh-eu-metric-label' }, label),
        h('div', { className: tone ? `dsh-eu-metric-value is-${tone}` : 'dsh-eu-metric-value' }, value))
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

      const total = data?.total
      const body = []
      if (!data && loading) {
        body.push(h('div', { key: 'loading', className: 'dsh-eu-card dsh-eu-empty' }, t('loading')))
      }
      if (data) {
        body.push(h('div', { key: 'metrics', className: 'dsh-eu-metrics' },
          h(Metric, { label: t('calls'), value: countText(total.calls) }),
          h(Metric, { label: t('succeeded'), value: countText(total.succeeded) }),
          h(Metric, { label: t('failed'), value: countText(total.failed), tone: total.failed > 0 ? 'failed' : '' }),
          h(Metric, { label: t('avgTime'), value: durationText(total.averageMs) })))

        body.push(h('div', { key: 'meta', className: 'dsh-eu-meta-line' },
          h('span', null, `${t('trackingSince')} ${timestamp(data.trackingSince)}`),
          h('span', null, `${t('updatedAt')} ${timestamp(data.generatedAt)}`),
          h('span', null, `${t('successRate')} ${successRate(total.succeeded, total.calls)}`)))

        if (total.calls === 0) {
          body.push(h('div', { key: 'empty', className: 'dsh-eu-hint' }, t('emptyHint')))
        }

        body.push(h('div', { key: 'by-tool', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('byTool'))),
          h('div', { className: 'dsh-eu-table dsh-eu-table-tools' },
            h('div', { className: 'dsh-eu-tr dsh-eu-th' },
              h('span', null, t('tool')),
              h('span', { className: 'dsh-eu-num' }, t('calls')),
              h('span', { className: 'dsh-eu-num' }, t('ok')),
              h('span', { className: 'dsh-eu-num' }, t('failed')),
              h('span', { className: 'dsh-eu-num' }, t('avgTime'))),
            data.byTool.map((item) => h('div', {
              key: item.tool,
              className: item.calls === 0 ? 'dsh-eu-tr dsh-eu-zero' : 'dsh-eu-tr',
            },
              h('span', { className: 'dsh-eu-tool' }, item.tool),
              h('span', { className: 'dsh-eu-num' }, countText(item.calls)),
              h('span', { className: 'dsh-eu-num' }, countText(item.succeeded)),
              h('span', { className: 'dsh-eu-num' }, countText(item.failed)),
              h('span', { className: 'dsh-eu-num' }, durationText(item.averageMs)))))))

        body.push(h('div', { key: 'recent', className: 'dsh-eu-card' },
          h('div', { className: 'dsh-eu-card-head' },
            h('h3', { className: 'dsh-eu-card-title' }, t('recent')),
            h('span', { className: 'dsh-eu-caption' }, t('newestFirst'))),
          data.recent.length === 0
            ? h('p', { className: 'dsh-eu-empty' }, t('noRecentCalls'))
            : h('div', { className: 'dsh-eu-table dsh-eu-table-recent' },
              h('div', { className: 'dsh-eu-tr dsh-eu-th' },
                h('span', null, t('time')),
                h('span', null, t('tool')),
                h('span', null, t('result')),
                h('span', { className: 'dsh-eu-num' }, t('duration'))),
              data.recent.map((entry, index) => h('div', {
                key: `${entry.at}-${index}`,
                className: 'dsh-eu-tr',
              },
                h('span', null, timestamp(entry.at)),
                h('span', { className: 'dsh-eu-tool' }, entry.tool),
                h('span', { className: entry.ok ? 'dsh-eu-status is-ok' : 'dsh-eu-status is-failed' },
                  entry.ok ? t('ok') : t('failed')),
                h('span', { className: 'dsh-eu-num' }, durationText(entry.durationMs)))))))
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
        body,
        h('div', { className: 'dsh-eu-notes' },
          h('p', { className: 'dsh-eu-note' }, t('scopeNote')),
          h('p', { className: 'dsh-eu-note' }, t('privacyNote'))))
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
