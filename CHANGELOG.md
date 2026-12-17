# Changelog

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
