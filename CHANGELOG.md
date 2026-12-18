# Changelog

## Unreleased

### Changed

- Reorganized the host implementation under `src/`: a thin `index.js` entry, with separate modules for ES invocation, the search-tool allowlist, usage formatting, usage storage, settings projection, and plugin wiring. No behavior change.
- Moved the two test files to `tests/` and switched `npm test` to Node's built-in test runner.
- Added repository conventions and developer documentation: `.editorconfig`, `CONTRIBUTING.md`, and `docs/ARCHITECTURE.md`.

## 1.3.2 — 2026-12-18

### Changed

- Narrowed search-tool statistics to a fixed five-tool allowlist: `glob`, `grep`, `web_search`, `everything_find` and `everything_content`. `search_context` and other MCP or third-party search-like names are no longer observed or listed.
- Rewrote the `everything_content` tool description to make the split from `grep` explicit: `grep` searches plain text, while `everything_content` reads Word, PDF, Excel and other document text through Everything's content index and Windows IFilters. Removed the old description's inaccurate claim that the search can be narrowed by size or date.
- Clarified the `grep` → `everything_content` split in both READMEs and the plugin manual, and pointed `everything_find` to `everything_content` for document-text lookup.

## 1.3.1 — 2026-12-17

### Changed

- Redesigned the **Everything usage** Settings page with four sections: **Everything使用概览**; **Everything设定**; per-search-tool statistics (tool name, description, call share and hit rate); and a search log of the 20 most recent calls. The page now refreshes every 3 seconds while visible.
- Search statistics now cover the current search-related tools in the live registry — `everything_find`, `everything_content`, `glob`, `grep`, `web_search`, `search_context` and the other active search tools — instead of only the three Everything tools. `everything_status` is not counted as a search and `everything_usage` does not count itself.
- Search statistics now measure outcomes instead of success/failure: totals for search calls, calls with results, empty calls, incomplete calls, returned files and average duration, plus per-tool call share and hit rate. The 7-day **Everything使用概览** counts only Everything's own `everything_find` and `everything_content` calls; other search tools remain in per-tool statistics and the search log. The overview is aggregated by local calendar day while all-time totals are retained.
- The 20 most recent calls now keep the tool name, keyword (up to 120 characters), path and filters (up to 240 characters for paths), returned count, hit file types and per-call duration. Full result paths and file content are never stored; older calls remain only in cumulative totals and records from earlier versions migrate as legacy unclassified / not recorded.
- Usage store schema moved to v4; older v1/v2/v3 records are migrated automatically on first load. v3's mixed per-tool day buckets cannot be split reliably, so the Everything-only overview is rebuilt from own search entries in the bounded recent log; no other tool's calls are attributed to Everything.
- Added `everything-settings.js` for a read-only, best-effort projection of `%APPDATA%\Everything\Everything.ini` and updated the `everything_usage` report schema accordingly.
- The **Everything设定** section now shows the indexed volumes, content-indexing state, indexed file types, included folders and excluded folders read from Everything.ini.
- Search-log details are grouped into a parameters row and a results row on a softly shaded block, with the keyword emphasized and the returned count accented.
- Updated README, plugin manual, locale descriptions, typings and tests for the redesigned statistics and Settings page.

## 1.3.0 — 2026-12-17

### Added

- A read-only **Everything usage** (中文 **Everything 统计**) page in DSH Settings. It shows totals, a per-tool breakdown and the 20 most recent calls, refreshing every 3 seconds with a manual Refresh button.
- A read-only `GET /api/dsh-plugin-everything/usage` host route that exposes the same local snapshot to the Settings page. Authentication stays with DSH's connection service; opening the page does not call the model or add anything to the conversation context.
- UI wiring tests for slot and locale registration, rendered loading/empty/data/error states, and the host route.

### Changed

- `package.json` now declares the Web client entry (`dsh.client` and the `./client` export), ships `client.js`, and bumps the version to 1.3.0.
- Documentation describes the Settings page; locale descriptions mention it.

## 1.2.0 — 2026-12-17

### Added

- Local usage statistics for `everything_find`, `everything_content` and `everything_status`: call count, successes, failures, duration and the 20 most recent calls. The record defaults to `%DSH_HOME%\state\dsh-plugin-everything\usage.json` and stores no query text, arguments, paths or result content.
- Read-only `everything_usage` tool returning totals, a per-tool breakdown and recent calls. It does not count itself, and the record is not added to the model's context automatically.
- `usageFile` config option to choose where the usage record is stored.
- Usage-store tests, run by `npm run check` and by CI.

### Changed

- Documentation now describes the fourth tool and where usage statistics live.

## 1.1.0 — 2026-12-16

### Changed

- Declared DSH 0.3 support through `engines.dsh` (`^0.3.0-rc.2`) and a matching `@deepseek-ai/dsh-tools` peer range.
- The host check now follows published `@deepseek-ai/dsh` release lines; CI uses Node 24.

### Fixed

- Tool registration now uses `ctx.tools.register(defineTool(...))` without the removed second options argument.
