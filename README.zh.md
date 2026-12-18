# dsh-plugin-everything

[English](README.md) | 中文

给 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）用的 Everything 全盘文件搜索插件。

Everything 在 NTFS 卷上维护一份全盘文件名索引，查询走本地 IPC。装上这个插件，Agent 就能毫秒级定位全盘任意文件，不必再靠递归遍历目录去猜。

## 解决的问题

Agent 找文件时默认会 `glob` / `Get-ChildItem` / `os.walk` 递归。这个做法有两个硬伤：

- **只看得到你猜到的目录。** 猜错了就一无所获，然后得出「这个东西不存在」的错误结论。
- **慢。** 几千个文件就要扫一遍目录树。

Everything 的索引覆盖整个磁盘，毫秒级返回。搜索从「遍历猜测」变成「索引查询」。

## 工具

| 工具 | 作用 | 何时用 |
|---|---|---|
| `everything_find` | 按文件名、路径、扩展名、大小、日期、属性查找文件与文件夹 | 需要定位某个文件时优先用它，不要递归目录 |
| `everything_content` | 搜索文档正文：走 Everything 内容索引与 Windows IFilter，能读 `grep` 读不了的 Word、PDF、Excel 等文档内部文字；没有对应 IFilter 时按纯文本兜底 | 要找的文本可能在文档里而不是纯文本文件中，或想看哪个文档提到这个词 |
| `everything_status` | 检查索引是否可达、索引了多少条目 | 前两个工具报错时先跑它 |
| `everything_usage` | 查看本机搜索工具的调用统计：最近 7 天 Everything使用概览、各工具的调用率与命中率、Everything设定、最近 20 条搜索日志 | 用户问到使用情况，或排查这个插件时 |

`everything_content` 只回答「哪个文件包含」，不返回行号。要找的文本可能在文档里时，应该用它而不是 `grep`：`grep` 只扫纯文本，`everything_content` 搜索 Everything 内容索引中经 IFilter 提取的文档正文。需要匹配的具体行，用 `grep`（纯文本）或 `read`（打开命中的文件）。

`everything_usage` 是只读工具，固定统计五个搜索工具：`glob`、`grep`、`web_search`、`everything_find`、`everything_content`；其中概览只统计 Everything 自己的两个搜索工具。`glob`、`grep`、`web_search` 按当前 DSH 实际可用的工具显示。`everything_status` 不计入搜索统计，`everything_usage` 不统计自己。统计在本地长期累计，不进入对话上下文。

## 安装

**前提**：Windows 系统；已安装并运行 [Everything](https://www.voidtools.com/) 1.5 或更新版本。

1. 安装 ES 命令行工具。Everything 本体**不含**它：

   从 [voidtools/ES Releases](https://github.com/voidtools/ES/releases) 下载，把 `es.exe` 解压到 `%LOCALAPPDATA%\Microsoft\WindowsApps`（该目录在 `PATH` 中，可直接按名字调用）。装在别处则需在配置里改 `esPath`。

2. 安装插件：

   ```sh
   dsh plugin --profile web add github:Luys521/dsh-plugin-everything
   ```

3. 重启 `dsh web` 生效。工具描述在启动时读入内存，热改配置不会重新加载。

## 配置

在 DSH 的 `cordis.patch.yml` 里加：

```yaml
- insert:
    - id: everything-search
      name: 'dsh-plugin-everything'
      config:
        instanceName: ''
```

| 键 | 默认 | 说明 |
|---|---|---|
| `esPath` | `%LOCALAPPDATA%\Microsoft\WindowsApps\es.exe` | ES 可执行文件路径 |
| `instanceName` | 空（连默认实例） | Everything 命名实例名 |
| `ipcTimeoutMs` | `10000` | 等待索引加载的最长时间（毫秒） |
| `maxResults` | `200` | 默认返回条数上限 |
| `usageFile` | `%DSH_HOME%\state\dsh-plugin-everything\usage.json` | 本地使用记录的保存位置 |

### 使用统计

插件在本地记录搜索调用，方便以后回看哪些搜索真正帮上了忙。打开 DSH 的**设置**，点击左侧的 **Everything 统计**，或者在对话里调用只读工具 `everything_usage`，都能看到这份记录。

设置页有四个区：

- **Everything使用概览**：只汇总**最近 7 个本地自然日**（含今天）内 **Everything 自己的两个搜索工具**（`everything_find`、`everything_content`）的调用次数、有结果、无结果与平均耗时；其他工具不进入这四张卡，更早的调用也不计入。
- **Everything设定**：只读展示 `%APPDATA%\Everything\Everything.ini` 里的索引卷、内容索引状态、索引范围（内容类型）、包含目录与排除目录，直接读取自 Everything.ini。
- **搜索统计**：只列出固定的五个工具中当前可用的那些：`glob`、`grep`、`web_search`、`everything_content`、`everything_find`，逐行展示「工具名称、功能描述、调用率、命中率」。前三个按当前 DSH 的实时注册表显示，未注册时不出现；两个 Everything 搜索工具始终显示。还没调用过的工具也会显示（`0.0%` / `—`）。
- **搜索日志**：最近 20 条搜索（新的在前），给出时间、搜索工具、结果与耗时，并保留每次的关键词（最多 120 字符）、路径、过滤条件（最多 240 字符）、返回数量与命中的文件类型。**不保存返回的完整文件路径或文件内容。**

统计口径：

- 调用率 = 该工具调用次数 ÷ 当前列出的搜索工具总调用次数；命中率 = 有结果的调用次数 ÷ 该工具调用次数。零调用时命中率显示「—」。
- 搜索调用只包括这五个工具：`glob`、`grep`、`web_search`、`everything_find`、`everything_content`。其他工具不计入。`everything_status` 不计入搜索统计与日志；`everything_usage` 不统计自己。
- Everything使用概览只统计 `everything_find` 与 `everything_content`；其他三个工具仍会进入「搜索统计」与「搜索日志」，但不会进入概览的四张卡，也不影响概览的平均耗时。
- 一次搜索的结果分为有结果、无结果、未完成与旧版未记录。旧版未记录只计入调用次数，不强行归类；1.3.0 及更早版本留下的记录会这样迁移。
- 命中数量是工具**实际返回**的结果数，受 `maxResults`、`limit` 等上限约束，不等于索引中的全部命中。返回文件的扩展名按出现次数记入该次日志的「命中文件类型」，一次返回多种类型时都会列出。未出现扩展名的文件记为「无扩展名」。
- Everything使用概览的平均耗时 = 这 7 天 Everything 两个搜索工具的调用耗时合计 ÷ 这些调用的次数（四舍五入）。统计在本地按天汇总，因此同一工具被调用多少次并不等于 Agent 认为它多有效，也不能代表其它搜索工具。

`everything_usage` 返回同一份记录的结构化汇总：7 天 Everything使用概览、全部历史合计、按调用类型的细分、按返回文件类型的累计、状态检查、搜索工具列表、只读的 Everything设定以及最近 20 条日志。统计保存在 DSH 的状态目录，不属于对话历史，也不会自动写入模型上下文；只有调用 `everything_usage` 时，返回的报告才进入这次对话。工具定义本身与其他工具一样，会在每次请求的工具列表里占少量固定提示词。

默认文件为 `%DSH_HOME%\state\dsh-plugin-everything\usage.json`；未设置 `DSH_HOME` 时使用 `%USERPROFILE%\.dsh\state\dsh-plugin-everything\usage.json`。可在配置里用 `usageFile` 改到其他位置，删除该文件即清零。统计写入是尽力而为的：文件无法写入时，搜索工具照常工作。页面每 3 秒自动刷新（页面隐藏时暂停），也可以点「刷新」；它只读取本机接口，不调用模型，不会把任何内容加入对话上下文。

### 内容索引（Everything 侧，可选）

这一项设的不是插件，而是 Everything 自己。默认关闭时 `content:` 逐文件实时读取，慢但全；开启后正文常驻内存、查询变快，但**只覆盖索引范围**。

打开 Everything → **工具 → 选项 → 高级**，在「显示设置包含」里输入 `content`，改这三个：

| 设置名 | 作用 |
|---|---|
| `content_indexing_enabled` | 总开关，设 `true` 才启用内容索引 |
| `content_indexing_include_only_folders` | 只索引这些目录，留空为不限 |
| `content_indexing_include_only_files` | 只索引这些类型；**默认 `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx`**，要搜 `.md`／`.csv`／`.pptx` 就把通配符追加进这个分号列表 |

需要搜 `.xml` 之类不在这张表里的类型，也可以不动索引，改用 `es.exe` 直接配 `notindexed:content:...` 强制实时扫描——代价是退回慢速路径。快与全，只能选一个。

> 少数 1.5 早期构建（如 1.5.0.1391a）左侧有独立的「内容」页。官方选项文档列出的页签只有 常规 / 历史 / 索引 / 插件 / 高级，找不到「内容」页时按上面的设置名搜索即可。

## 工作原理

- 每次查询都以子进程调用 `es.exe`，结果用 `-export-json` 写入临时文件再读回。ES 的 stdout 走控制台代码页，非 ASCII 路径会被破坏；走 JSON 导出可以保住每个字符。
- 临时目录一查询一份，用完即删。

## 排查

先跑 `everything_status`。

- 报 `Everything IPC not found`：Everything 没在运行，或者版本太旧。早期 1.5 构建（如 1.5.0.1404a）的主实例可能不创建 IPC 窗口，升级到 1.5.0.1424b 后正常。
- 报 `ES not found` / `spawn ... ENOENT`：`es.exe` 不在默认路径。按「安装」第 1 步放到位，或改配置里的 `esPath`。
- 索引条目数是 0：Everything 还在建索引，等一会儿。
- 想连命名实例：用 `Everything.exe -instance dsh` 启动，再把配置的 `instanceName` 设为 `dsh`。

## 已知限制

- **内容搜索要配范围。** `content:` 不建内容索引，每次都要读文件。限定 `path` 或 `extensions` 后是毫秒级；不限定的全盘检索约需数秒。限制的是耗时，不是准确性。
- **开了内容索引，`content:` 只搜索引范围。** 索引开启后只覆盖 include-only 的文件夹与类型（默认 `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx`），本插件搜索引外类型（`.md`、`.csv`、`.pptx`）会**返回空而不报错**。改法与取舍见上面「配置 → 内容索引」。
- **扫描件 PDF 搜不到。** 内容搜索依赖文本层；图片型 PDF 没有可提取的文字，不先做 OCR 就搜不出，与索引设不设置无关。
- **正则走 `regex:` 修饰符。** 插件内部统一拼成 `-search 'regex:...'`；直接调 `es.exe` 时不要用 `-regex` 开关，它与其它语法组合时行为不一致。
- **基本只索引 NTFS 卷。** FAT/exFAT 与网络路径需要在 Everything 里单独配置文件夹索引。
- **只支持 Windows。**
- **索引范围取决于 Everything 的排除设置。** 插件不做过滤；对结果有疑问时先跑 `everything_status` 确认可达与条目数。

## 兼容性

兼容性由 `engines.dsh` 声明：

```json
"engines": {
  "dsh": "^0.3.0-rc.2"
}
```

DSH 与插件管理器先读 `engines.dsh`，以这一个范围决定是否允许安装和加载；宿主版本不在范围内时会以 `incompatible-version` 拒绝。`@deepseek-ai/dsh-tools` 这个 peer 依赖声明同一范围，它是插件在运行期从宿主导入的包。

已在 `0.3.0-rc.2` 与 `0.3.0-rc.3` 上实测：本组合包可安装、插件可加载，四个工具全部注册成功。`^0.3.0-rc.2` 覆盖 `0.3.0-rc.2`、后续 `0.3.x` 以及 `0.3.0` 正式版；不再声明支持更早的 DSH 线（`0.0.1-rc.1`、`0.1.5-rc.2`）。

`npm run check:peers` 解析 `@deepseek-ai/dsh` 的 dist-tags 校验：`latest` 落在 `engines.dsh` 之外直接失败，其余标签（如 `next` / `alpha`）只告警。CI 每次推送都跑。

## 依赖与致谢

本插件不含任何 Everything 的代码或二进制，运行期只调用本机已安装的 Everything 与 `es.exe`。

| 组件 | 提供方 | 与本项目的关系 |
|---|---|---|
| Everything（NTFS 全盘索引客户端） | [voidtools](https://www.voidtools.com/) | 本插件经其 IPC 查询索引。免费但闭源，不随本仓库分发 |
| ES 命令行 `es.exe` | [voidtools/ES](https://github.com/voidtools/ES) | 本插件以子进程调用，解析其 `-export-json` 结果。不随本仓库分发 |

- Everything 与 ES 的著作权归 voidtools（作者 David Carpenter）所有。
- 本项目与 voidtools 无从属、赞助或背书关系。「Everything」为 voidtools 的产品名，此处仅作指称。
- 本仓库的 MIT 许可仅覆盖本仓库内的代码，不延伸至 Everything 或 ES。
- 若这个插件省了你的时间，索引本身是别人做的——可以去 [给 Everything 作者捐款](https://www.voidtools.com/donate/)。

## 文档

[docs/DETAIL.md](docs/DETAIL.md) 是本插件随工具一起呈现给 DSH 的说明书，讲这份 README 没展开的部分：

- 三步检索流程：`everything_find` 定位 → `read` / `grep` 读 → 从读到的内容反查其他文件；
- 为什么类名常常搜不到、而数据结构名能命中——在断定「不存在」之前值得先读；
- 空结果怎么表述才负责：把检索范围和命中数一起写出来，「不在这个目录」不等于「哪里都没有」。

## 开发

```sh
npm install
npm run check        # 语法 + 清单 + 宿主范围 + 统计与设置页测试
npm test             # 使用记录与设置页测试
npm run check:peers  # 用 @deepseek-ai/dsh 的 dist-tags 校验 engines.dsh
```

插件没有构建步骤。`index.js` 是 DSH 加载的薄 ESM 入口，实现放在 `src/` 下：`plugin.js`（工具与路由接线）、`es.js`（ES 调用与结果解析）、`usage.js`（本地使用记录）、`usage-format.js`（报告文本与输出 schema）、`search-tools.js`（五工具白名单）、`everything-settings.js`（Everything.ini 只读投影）。`client.js` 是 Web 客户端入口，通过 `window.__ModuleLoader__` 加载。

测试位于 `tests/`。开发约定见 [CONTRIBUTING.md](CONTRIBUTING.md)，模块边界与数据流见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 许可

MIT，详见 [LICENSE](LICENSE)。
