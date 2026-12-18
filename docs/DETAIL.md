# Everything 搜索

> 本文为中文。安装、配置与英文说明见 [README.zh.md](../README.zh.md) 与 [README.md](../README.md)。

给 Agent 提供四个工具：三个基于 Everything 索引的搜索工具，以及一个查看本插件本地调用统计的工具。Everything 在 NTFS 卷上维护一份全盘文件名索引，查询走 IPC，不需要遍历目录，因此在几百万条目上也能毫秒返回。

## 工具

| 工具 | 作用 |
|---|---|
| `everything_find` | 按文件名 / 路径查找文件与文件夹 |
| `everything_content` | 搜索文档正文：走 Everything 内容索引与系统 IFilter，能读 `grep` 读不了的 Word、PDF、Excel 等文档内部文字 |
| `everything_status` | 检查索引是否可达、索引了多少条目 |
| `everything_usage` | 查看本机搜索工具的调用统计：最近 7 天 Everything使用概览、各工具的调用率与命中率、Everything设定、最近 20 条搜索日志 |

## 什么时候用哪个

| 需求 | 工具 |
|---|---|
| 找文件名或路径 | `everything_find` |
| 找文件里**有没有**某个词，尤其是 Word、PDF、Excel 等文档 | `everything_content` |
| 在纯文本文件里找**具体行** | `grep` |
| 读整个文件或查看命中文件的内容 | `read` |
| 查看本插件被调用了多少次、结果如何、命中了什么类型的文件与耗时 | `everything_usage` |

- **定位文件一律用 `everything_find`**，不要用 `glob`、`Get-ChildItem`、`os.walk` 或任何目录递归去找文件。递归只能看到你已经猜到的目录，而且慢。
- **`grep` 只扫纯文本，`everything_content` 能搜文档正文。** 要找的词可能藏在 docx / pdf / xlsx 等格式里时用 `everything_content`：它走 Everything 的内容索引和系统 IFilter，提取文档内部文字；`grep` 读不了这些文档。
- **`everything_content` 只回答「哪个文件里有」，不返回行号。** 需要看具体行内容，用 `read` 打开命中的文件；纯文本文件要按行匹配就用 `grep`。

## 查看调用统计

`everything_usage` 不需要参数，返回本机保存的搜索统计。统计固定覆盖五个工具：`glob`、`grep`、`web_search`、`everything_find`、`everything_content`；其中 Everything使用概览只统计 `everything_find` 与 `everything_content`。`glob`、`grep`、`web_search` 按当前 DSH 实际可用情况显示。其他工具不计入；`everything_status` 不计入搜索统计与日志，也不统计 `everything_usage` 自己。

打开 DSH 的**设置 → Everything 统计**，或者在对话中调用 `everything_usage`，都能看到这份记录。设置页有四个区：

- **Everything使用概览**：只汇总**最近 7 个本地自然日**（含今天）内 **Everything 自己的两个搜索工具**（`everything_find`、`everything_content`）的调用次数、有结果、无结果与平均耗时。其他工具不进入这四张卡，更早的调用也不计入。
- **Everything设定**：只读展示 `%APPDATA%\Everything\Everything.ini` 里的索引卷、内容索引状态、索引范围（内容类型）、包含目录与排除目录，直接读取自 Everything.ini。
- **搜索统计**：只列出固定的五个工具中当前可用的那些（`glob`、`grep`、`web_search`、`everything_content`、`everything_find`），列是「工具名称、功能描述、调用率、命中率」。前三个来自实时注册表，未注册时不显示；两个 Everything 搜索工具始终显示。没调用过的工具也会列出（`0.0%` / `—`）。调用率 = 该工具调用次数 ÷ 当前列出的这五个工具总调用次数；命中率 = 有结果的调用次数 ÷ 该工具调用次数。
- **搜索日志**：最近 20 条搜索（新的在前），显示时间、搜索工具、结果与耗时，并保留关键词（最多 120 字符）、路径（最多 240 字符）、过滤条件（正则、排序、扩展名限制）、返回数量与命中的文件类型。**不保存完整结果路径或文件内容。** 更早的调用只保留累计数字；1.3.0 及更早版本的旧记录标为「未记录」。

口径补充：

- `everything_status` 不计入搜索统计与日志。
- 结果分为有结果、无结果、未完成与旧版未记录；旧记录只计入调用次数，不强行归类。
- 命中数量是工具实际返回的结果数，受 `maxResults` / `limit` 等限制，不等于索引中的全部命中。返回文件按扩展名计入该次日志的命中文件类型，一次返回多种类型时都会列出；无扩展名记为「无扩展名」。
- Everything使用概览只统计 `everything_find` 与 `everything_content`；其余三个工具仍计入搜索统计和搜索日志，但不进入概览。平均耗时按记录的调用耗时合计 ÷ 调用次数计算（四舍五入）。概览按本地日汇总，7 天之外的日统计会被裁剪，但累计总数会一直保留。

统计保存在 DSH 的状态目录，不会自动进入对话；只有调用 `everything_usage` 时，它的报告才进入这次对话。设置页直接读取本机接口，每 3 秒自动刷新（页面隐藏时暂停），也支持手动刷新；页面不调用模型，不会把内容加入上下文。

默认文件为 `%DSH_HOME%\state\dsh-plugin-everything\usage.json`（未设 `DSH_HOME` 时为 `%USERPROFILE%\.dsh\state\dsh-plugin-everything\usage.json`）；配置项 `usageFile` 可以改路径，删除文件即清零。写入尽力而为：文件不可写时搜索照常工作。

## 推荐流程

```
第 1 步  everything_find     定位候选文件（全盘，毫秒级）
第 2 步  read / grep         读具体内容
第 3 步  关联搜索             从读到的名字反查其他文件
```

第 3 步最关键，也最容易漏。实际教训：找一个类 `CFooLogic` 的旧版源码，搜 `CFooLogic` 一无所获；换词搜 `Foo*` 才命中 `FOODB.H`，里面正是完整的数据结构定义。**「搜不到」只是「这几个名字搜不到」，不是「不存在」。**

## 换关键词，不要只搜类名

同一个概念在不同文件里命名不同。类名往往是新版本才有的，旧版可能叫别的；但**数据结构和枚举常沿用旧名**。

| 只搜这个会漏 | 还要搜这些 |
|---|---|
| 类名 `CFooLogic` | 关键字 `Foo`、结构名 `TFooStruct` |
| 类名 `CItemList` | 关键字 `Item`、结构名 `PlayerItem` |
| 类名 | 该类的**数据结构名** |
| 类名 | 该类的**枚举名** |

要判「不存在」，至少换三组叫法（正式类名 / 数据结构名 / 业务中文词）各搜一遍。

## 「不存在」的结论范围要写进句子

`everything_find` 返回空结果是有意义的证据，但结论必须带上范围：

```
✗ 错：没有这个文件
✓ 对：全盘搜 CFooLogic* 命中 4 个结果，全在临时产物与回收目录下，没有源码副本
✓ 对：在 notes 目录下搜 *.spr 命中 0 个
```

带了 `path` 就只能说「不在这个目录下」，只有全盘搜过才能说「不在任何地方」。**把检索范围和命中数一起写进结论。**

## 用法示例

```
everything_find      query="*.md" path="<工作区目录>" limit=20
everything_find      query="dm:today *.pdf"          # 今天改过的 PDF
everything_find      query="size:>1gb" sort="-size"  # 最大的文件
everything_find      query="^IMG_\d+" regex=true
everything_content   query="客户端架构" path="<工作区目录>" extensions="docx;pdf"
```

## 使用前提

1. 本机安装并运行 Everything 1.5（实测 1.5.0.1424b）。
2. 安装 ES 命令行客户端 `es.exe`，默认位置 `%LOCALAPPDATA%\Microsoft\WindowsApps\es.exe`。

插件默认连接**默认实例**，即随系统自启动的那个 Everything，无需额外启动命名实例。

早期 1.5 构建（如 1.5.0.1404a）的主实例可能不创建 IPC 窗口，`es.exe` 会报 `Error 8: Everything IPC not found`；升级到 1.5.0.1424b 后实测正常。若仍遇到，可改配置连一个命名实例：

```
"C:\Program Files\Everything\Everything.exe" -instance dsh
```

并在配置里把 `instanceName` 设为 `dsh`。

## 已知限制

- **内容搜索要配范围。** `content:` 不建内容索引，每次都要读文件。限定 `path` 或 `extensions` 后是毫秒级；不限定的全盘检索要数秒（实测约 4 秒）。限制的是**耗时**，不是准确性。
- **开启内容索引后，`content:` 只查索引范围。** Everything 1.5 的「索引文件内容」（`content_indexing_enabled`）默认关闭；开启后正文常驻内存，`content:` 改为查索引，且只覆盖 include-only 的文件夹与文件类型（默认 `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx`）。插件只拼 `content:`，因此搜索引外类型会**静默返回空**。要覆盖索引外文件，用 `notindexed:content:"..."` 显式走实时扫描，代价是速度回到慢速路径。
  设置位置：Everything → 工具 → 选项 → 高级，在「显示设置包含」里输入 `content`，改 `content_indexing_enabled`（总开关）、`content_indexing_include_only_folders`（限定目录）、`content_indexing_include_only_files`（限定类型，分号分隔的通配符，如 `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx;*.md;*.csv;*.pptx`）。
- **容器的可读性取决于 IFilter。** 非纯文本类型按扩展名找系统 IFilter 解析，没有则按纯文本兜底。Windows 10 及以上自带 docx 与 pdf 的 IFilter；扫描件 PDF 没有文本层，不做 OCR 一律搜不到。
- **正则写法特殊。** 插件内部统一用 `-search 'regex:...'` 形式，直接调 `es.exe` 时不要用 `-regex` 开关——它与其它语法组合时行为不一致。
- **基本只索引 NTFS 卷。** FAT/exFAT 与网络路径需要在 Everything 里单独配置文件夹索引后才可检索。
- **索引范围取决于 Everything 的排除设置。** 某些目录是否可检索由用户在 Everything 里配置决定，插件不做过滤；对结果有疑问时先跑 `everything_status` 确认索引可达与条目数。

## 配置项

| 键 | 默认 | 说明 |
|---|---|---|
| `esPath` | `%LOCALAPPDATA%\Microsoft\WindowsApps\es.exe` | ES 可执行文件路径 |
| `instanceName` | 空（连默认实例） | Everything 命名实例名，留空即连随系统启动的主实例 |
| `ipcTimeoutMs` | `10000` | 等待索引加载的最长时间 |
| `maxResults` | `200` | 默认返回条数上限 |
| `usageFile` | `%DSH_HOME%\state\dsh-plugin-everything\usage.json` | 本地调用统计的保存路径；未设 `DSH_HOME` 时位于 `%USERPROFILE%\.dsh\state\...` |
