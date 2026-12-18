# 架构说明

本文面向维护者，说明源码边界与数据流；使用说明见 [README](../README.zh.md)，插件交付给模型的说明书见 [DETAIL](DETAIL.md)。

## 目录

| 路径 | 职责 |
|---|---|
| `index.js` | 宿主入口，只重新导出 `src/plugin.js` 的 `apply`、`inject`、`name` |
| `src/plugin.js` | DSH 接线：配置默认值、四个工具注册、搜索调用观测、`tools/execute` 钩子、设置页只读路由 |
| `src/es.js` | 调用 `es.exe`（JSON 导出或纯文本输出）、解析导出结果、错误归一化 |
| `src/search-tools.js` | 五个被统计搜索工具的白名单、展示描述，以及从 `ctx.tools` 和实时 Agent 作用域收集可用工具 |
| `src/usage.js` | 本地使用记录：JSON 存储、旧数据迁移、按天/按工具/按文件类型聚合、结果归类 |
| `src/usage-format.js` | `everything_usage` 的文本渲染与输出 JSON schema |
| `src/everything-settings.js` | 只读解析 `Everything.ini` 并投影成设置页显示的数据 |
| `client.js` | DSH Web 设置页的客户端组件，通过 `window.__ModuleLoader__` 加载 |
| `tests/` | `node --test` 使用的使用记录与界面接线测试 |
| `scripts/` | 静态检查与宿主兼容范围检查 |

## 数据流

```text
DSH tool call
  -> src/plugin.js (defineTool / tools/execute observer)
  -> src/es.js -> es.exe -> 结果路径
  -> src/usage.js 记录内存状态并原子写入
       %DSH_HOME%\state\dsh-plugin-everything\usage.json

设置页 client.js
  -> GET /api/dsh-plugin-everything/usage
  -> src/plugin.js snapshot()
       usage.snapshot({ searchTools }) + readEverythingSettings()
  -> src/usage-format.js（模型工具文本）
```

## 边界

- 只有 `src/plugin.js` 依赖 DSH 的 `@deepseek-ai/dsh-tools`、工具生命周期和 connection 服务。其余 `src/` 模块是可由 Node 测试直接导入的纯模块。
- `src/search-tools.js` 是五个统计工具白名单的唯一位置；`src/usage.js` 只负责存取和聚合，不自行猜测工具名称。
- `client.js` 不依赖 `${root}/src` 中的 ESM 文件：它是 Web 客户端通过 `window.__ModuleLoader__` 加载的独立入口。
- 统计是尽力而为的旁路：记录失败不得改变搜索工具的结果或抛错。
- `usage.json` 只保存计数、耗时和截断后的调用摘要，不保存完整结果路径或文件内容；它不进入对话上下文。
