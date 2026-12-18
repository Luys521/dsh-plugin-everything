# dsh-plugin-everything

English | [中文](README.zh.md)

Whole-disk file search for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH), backed by the Everything index.

Everything keeps a filename index of every NTFS volume and answers queries over local IPC. With this plugin installed, the agent locates any file on the machine in milliseconds instead of walking directory trees and guessing.

## The problem it solves

Left to itself, an agent finds files by recursing: `glob`, `Get-ChildItem`, `os.walk`. That approach fails in two ways:

- **It only sees the directories you guessed.** Guess wrong and you get nothing back — then the wrong conclusion that the file does not exist.
- **It is slow.** A few thousand files means walking a whole tree.

Everything's index already covers the disk and answers in milliseconds. Searching becomes a lookup instead of a traversal.

## Tools

| Tool | What it does | When to use |
|---|---|---|
| `everything_find` | Finds files and folders by name, path, extension, size, date, or attributes | First choice whenever a file must be located — do not recurse |
| `everything_content` | Searches document bodies through Everything's content index and Windows IFilters — including Word, PDF and Excel formats that `grep` cannot read; falls back to plain text when no IFilter exists | When the text may be inside a document rather than a plain-text file, or you need to know *which document* mentions it |
| `everything_status` | Reports whether the index is reachable and how many entries it holds | Run it first when either tool above fails |
| `everything_usage` | Reports local search statistics: a last-7-days overview, call and hit rates per search tool, current Everything settings, and the 20 most recent search calls | When the user asks about usage, or when diagnosing this plugin |

`everything_content` answers only which files contain the text; it returns no line numbers. Use it instead of `grep` when the text may be inside a document: `grep` only scans plain text, while `everything_content` searches the document text extracted into Everything's content index through Windows IFilters. To see matching lines in a plain-text file, use `grep`; to inspect a hit, use `read`.

`everything_usage` is read-only. It counts exactly five search tools: `glob`, `grep`, `web_search`, `everything_find` and `everything_content`. The overview counts only Everything's own two search tools. `glob`, `grep` and `web_search` appear only while they are available in DSH. `everything_status` is not counted in search statistics, and `everything_usage` does not count itself. The totals accumulate locally and are never added to the conversation context automatically.

## Install

**Requirements**: Windows, and [Everything](https://www.voidtools.com/) 1.5 or newer installed and running.

1. Install the ES command line tool. Everything itself does **not** ship it:

   Download from [voidtools/ES releases](https://github.com/voidtools/ES/releases) and extract `es.exe` into `%LOCALAPPDATA%\Microsoft\WindowsApps` — that folder is on `PATH`, so the bare name resolves. Anywhere else works too, but then set `esPath` in the config.

2. Install the plugin:

   ```sh
   dsh plugin --profile web add github:Luys521/dsh-plugin-everything
   ```

3. Restart `dsh web`. Tool descriptions are read into memory at startup; editing the config on disk does not reload them.

## Configuration

Add this to DSH's `cordis.patch.yml`:

```yaml
- insert:
    - id: everything-search
      name: 'dsh-plugin-everything'
      config:
        instanceName: ''
```

| Key | Default | Meaning |
|---|---|---|
| `esPath` | `%LOCALAPPDATA%\Microsoft\WindowsApps\es.exe` | Path to the ES executable |
| `instanceName` | empty (default instance) | Everything instance name |
| `ipcTimeoutMs` | `10000` | Longest wait for the index to load, in milliseconds |
| `maxResults` | `200` | Default result cap |
| `usageFile` | `%DSH_HOME%\state\dsh-plugin-everything\usage.json` | Where the local usage record is stored |

### Usage statistics

The plugin records search calls locally so you can look back at which searches actually helped. Open DSH **Settings** and choose **Everything usage** in the left sidebar, or call the read-only `everything_usage` tool in a conversation, to see the same record.

The Settings page has four sections:

- **Everything usage overview**: sums **only Everything's own two search tools** (`everything_find` and `everything_content`) over the **last 7 local calendar days** (including today): calls, calls with results, empty calls and average duration. Other tools and older calls do not appear in these four cards.
- **Everything settings**: a read-only view of the indexed volumes, content-indexing state, indexed file types, included folders and excluded folders from `%APPDATA%\Everything\Everything.ini`, read directly from that file.
- **Search statistics**: lists the currently available tools from a fixed five-tool set — `glob`, `grep`, `web_search`, `everything_content`, `everything_find` — with **tool name, description, call share and hit rate**. The first three follow the live DSH registry and are omitted when not registered; the two Everything search tools are always listed. Tools with no calls are listed with `0.0%` / `—`.
- **Search log**: the 20 most recent search calls (newest first), with time, tool, outcome and duration, plus each call's keyword (at most 120 characters), path and filters (at most 240 characters), returned count and hit file types. **Full result paths and file content are not stored.**

How to read the numbers:

- Call share = calls to that tool ÷ all calls to the currently listed search tools. Hit rate = calls with results ÷ calls to that tool. With zero calls the hit rate is shown as `—`.
- Search calls cover exactly five tools: `glob`, `grep`, `web_search`, `everything_find` and `everything_content`. No other tool is counted. `everything_status` is not counted as a search; `everything_usage` does not count itself.
- The Everything usage overview counts only `everything_find` and `everything_content`. The other three tools still appear in Search statistics and the Search log, but they do not enter its four cards or its average duration.
- A search outcome is with results, empty, incomplete or legacy unclassified. Legacy records only count toward the number of calls and are not force-classified; records left by 1.3.0 and earlier migrate this way.
- Hit counts are results **actually returned** by the tool, bounded by `maxResults`, `limit` and similar caps. They are not all matching entries in the index. The extensions of returned files are counted into that call's hit file types; one call can list several types. A returned file with no extension is recorded as **no extension**.
- The Everything usage overview average duration = summed duration of Everything's own search calls over those 7 days ÷ those calls (rounded). The record is aggregated locally per day, so call count is not a measure of how useful the Agent found a result, and it says nothing about other search tools.

`everything_usage` returns the same record as a structured summary: the 7-day Everything usage overview, all-time totals, the by-call-type breakdown, cumulative totals by returned file type, status checks, the search-tool list, the read-only Everything settings and the 20 most recent log entries. The record lives in DSH's state directory, not in the conversation: nothing is added to the model's context automatically, and only asking for `everything_usage` puts its report into the dialogue. The tool definition itself, like every registered tool, is part of the prompt's tool list.

The default file is `%DSH_HOME%\state\dsh-plugin-everything\usage.json`; with `DSH_HOME` unset it is `%USERPROFILE%\.dsh\state\dsh-plugin-everything\usage.json`. Set `usageFile` in the config to use another path, or delete the file to reset the record. Recording is best-effort: an unwritable statistics file never prevents a search from running. The page refreshes every 3 seconds while visible and has a Refresh button. It only reads a local endpoint; it does not call the model or add anything to the conversation context.

### Content indexing (Everything side, optional)

This is a setting on Everything, not on the plugin. With content indexing off (the default) `content:` reads each file on demand — slow but complete. With it on, file text lives in memory and queries are fast, but they cover **only the indexed scope**.

In Everything, open **Tools → Options → Advanced**, type `content` into the settings filter, and adjust these three:

| Setting | Meaning |
|---|---|
| `content_indexing_enabled` | Master switch; `true` turns content indexing on |
| `content_indexing_include_only_folders` | Folders to index; empty means no restriction |
| `content_indexing_include_only_files` | File types to index; **defaults to `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx`** — append `*.md`, `*.csv`, `*.pptx` to this semicolon list if you need them |

To reach types outside that list you can also leave the index alone and have `es.exe` search with `notindexed:content:...`, which forces a live scan at the slow path. Fast and complete: pick one.

> A few early 1.5 builds (1.5.0.1391a, for instance) had a separate Content page on the left. The official options documentation lists only General / History / Indexes / Plugins / Advanced, so when there is no Content page, search by setting name as above.

## How it works

- Every query spawns `es.exe` and writes results with `-export-json` to a temporary file, which is then read back. ES prints to stdout in the console code page, which mangles non-ASCII paths; the JSON export preserves every character.
- One temporary directory per query, removed afterwards.

## Troubleshooting

Start with `everything_status`.

- `Everything IPC not found` — Everything is not running, or the build is too old. Early 1.5 builds (1.5.0.1404a) may not create the IPC window for the main instance; 1.5.0.1424b and later work.
- `ES not found` / `spawn ... ENOENT` — `es.exe` is not where the config expects it. Follow step 1 of the install, or set `esPath`.
- Indexed entries count is 0 — Everything is still building its index; wait.
- To target a named instance, start `Everything.exe -instance dsh` and set `instanceName: dsh`.

## Known limitations

- **Content search needs a scope.** `content:` has no index behind it by default and reads every candidate file. Constrain `path` or `extensions` and it answers in milliseconds; unconstrained it takes seconds across the disk. What you pay is time, not accuracy.
- **With content indexing on, `content:` searches only the indexed scope.** It covers the include-only folders and types (default `*.doc;*.docx;*.pdf;*.txt;*.xls;*.xlsx`), so types outside the list — `.md`, `.csv`, `.pptx` — come back **empty without an error**. See Configuration → Content indexing for the fix and its trade-off.
- **Scanned PDFs are invisible.** Content search needs a text layer; an image-only PDF has none, so no amount of searching finds it until it is OCR'd. Indexing does not change this.
- **Regex goes through the `regex:` modifier.** The plugin always builds `-search 'regex:...'`. When calling `es.exe` yourself, avoid the `-regex` switch — it behaves differently in combination with other syntax.
- **Only NTFS volumes are indexed by default.** FAT/exFAT and network paths need folder indexes configured in Everything first.
- **Windows only.**
- **The searchable set follows Everything's exclude settings.** The plugin applies no filter of its own; when results look wrong, run `everything_status` to confirm reachability and entry count.

## Compatibility

Compatibility is declared with `engines.dsh`:

```json
"engines": {
  "dsh": "^0.3.0-rc.2"
}
```

DSH and the plugin manager read `engines.dsh` first, and that range alone decides whether the bundle may be installed and loaded; a host outside it is refused with `incompatible-version`. The `@deepseek-ai/dsh-tools` peer dependency carries the same range — it is the host package the plugin imports at runtime.

Verified on `0.3.0-rc.2` and `0.3.0-rc.3`: the bundle installs, the plugin loads, and all four tools register. `^0.3.0-rc.2` covers `0.3.0-rc.2`, later `0.3.x` releases and the `0.3.0` final. Compatibility with earlier DSH lines (`0.0.1-rc.1`, `0.1.5-rc.2`) is no longer claimed.

`npm run check:peers` resolves the `@deepseek-ai/dsh` dist-tags and fails when `latest` falls outside `engines.dsh`; other tags (such as `next` / `alpha`) only warn. CI runs it on every push.

## Dependencies and acknowledgements

This plugin contains no Everything code or binaries. It calls the Everything and `es.exe` installations already on the machine.

| Component | Provider | Relationship |
|---|---|---|
| Everything (NTFS whole-disk index client) | [voidtools](https://www.voidtools.com/) | Queried over its IPC. Free but closed source; not redistributed here |
| ES command line `es.exe` | [voidtools/ES](https://github.com/voidtools/ES) | Invoked as a subprocess; its `-export-json` output is parsed. Not redistributed here |

- Everything and ES are copyright voidtools (author David Carpenter).
- This project is not affiliated with, sponsored by, or endorsed by voidtools. "Everything" is voidtools' product name, used here only to refer to it.
- The MIT license in this repository covers this repository's code only, not Everything or ES.
- If this plugin saves you time, remember the index is someone else's work — you can [donate to the Everything author](https://www.voidtools.com/donate/).

## Documentation

[docs/DETAIL.md](docs/DETAIL.md) (Chinese) is the manual DSH surfaces alongside this plugin's tools. It goes past this README:

- a three-step workflow — locate with `everything_find`, read with `read` / `grep`, then search again from what the read turned up;
- why a class name usually misses while its data-structure name hits, worth reading before concluding that something does not exist;
- how to state an empty result responsibly: name the scope and the hit count, because "not in this folder" is not "nowhere".

## Development

```sh
npm install
npm run check        # syntax, manifest, host range and tests
npm test             # usage store and Settings wiring tests
npm run check:peers  # engines.dsh against the @deepseek-ai/dsh dist-tags
```

There is no build step. `index.js` is the thin ESM entry DSH loads; the implementation lives under `src/`: `plugin.js` (tool and route wiring), `es.js` (ES invocation and result parsing), `usage.js` (local store), `usage-format.js` (report text and output schema), `search-tools.js` (five-tool allowlist), and `everything-settings.js` (read-only Everything.ini projection). `client.js` is the Web client entry loaded through `window.__ModuleLoader__`.

Tests live in `tests/`. See [CONTRIBUTING.md](CONTRIBUTING.md) for development conventions and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and data flow.

## License

MIT, see [LICENSE](LICENSE).
