# Contributing

The project has no build step. Node.js 20+ and Windows are enough for the
development checks; the test suite uses fakes and does not need a running
Everything instance or DSH installation.

## Commands

```sh
npm install
npm test          # usage-store and Settings-page wiring tests
npm run check     # syntax, manifest, tests, and engines.dsh coverage
```

## Layout

- `index.js` is the public host entry. Keep it a thin re-export of `src/plugin.js`.
- `src/plugin.js` is the only module that talks to DSH tool registration,
  lifecycle events, and the Settings HTTP route.
- `src/es.js`, `src/usage.js`, `src/everything-settings.js`, `src/usage-format.js`,
  and `src/search-tools.js` are plain Node modules and should stay independent of
  the DSH runtime.
- `client.js` is the single-file Web client entry loaded by
  `window.__ModuleLoader__`; keep it self-contained.
- `tests/` holds the Node test files; `scripts/` holds repository checks.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries and data flow.

## Conventions

- Use two spaces, LF line endings, and a final newline (see `.editorconfig`).
- Follow the existing JavaScript style: ES modules, no semicolons, single quotes.
- Put user-visible strings in both `locale/en.json` and `locale/zh.json` where the
  DSH locale tables are used; update README and README.zh for user-facing changes.
- Record unreleased work under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) and
  bump the package version only when cutting a release.
- Legacy root modules such as `usage.js` or `everything-settings.js` must not be
  reintroduced; new host code belongs under `src/`.
- Keep `engines.dsh` and the `@deepseek-ai/dsh-tools` peer range identical.
- Use Conventional Commits for history entries, for example
  `refactor: split host code under src/`.
