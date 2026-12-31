# Agent Guidelines

Bundle-specific rules for `dsh-claudelike-ui`, supplementing the enclosing workspace `AGENTS.md`,
`AGENTS.local.md`, `plugins/AGENTS.md`, and `.agents/skills/`.

## Scope

`dsh-claudelike-ui` is a private, non-destructive claude.ai-inspired visual skin for DeepSeek Harness.
It keeps DSH's layout and behavior intact and overrides theme tokens, typography, and surface styling.

## Reusing native DSH UI

For the skin toggle and other plugin controls, default to native DSH appearance and behavior.
Keep the skin toggle on the plugin details page and out of General Settings.
Reuse host controls, icons, and theme tokens so the controls follow the active skin.
Only a general-purpose component portable to other hosts with minimal adaptation may use its own internal design.
Keep DSH entry points and settings native.
Check spacing, alignment, and keyboard focus with the skin on and off in light and dark themes and at narrow widths.

## Minimal workspace skeleton exceptions

- **Build pipeline**: [scripts/build.mts](scripts/build.mts) uses TypeScript for the Host and esbuild for the Client
  to inline the shared settings panel and embed WOFF2 fonts under `assets/fonts/` as base64 data URIs in `client.js`.
- **Locales**: maintains the title and description in all eight languages (`locale/*.json`).
- **Lockfile & engines**: uses `pnpm-lock.yaml` (`pnpm install --frozen-lockfile`) and declares a SemVer range
  in `engines.dsh`.

## Documentation & verification

- `README.md` is for users (`README.zh.md` is its Chinese version).
- [docs/DESIGN.md](docs/DESIGN.md) is the product design entry point.
  Read it before changing product behavior.
  It explains the user problem, intended experience, scope, and observable success criteria.
- Keep implementation details (token palette, font embedding, CSS rules) separate
  in [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md), indexed by [docs/README.md](docs/README.md).
- Keep progress, schedules, and debugging notes in task records.
  Before closing a task, update the product design with approved decisions and link back to it.
- Run `python3 docs/scripts/reflow md <path>` (or `PREK_HOME="${TMPDIR:?}/prek-dsh" git commit`) when editing Markdown.
- Run `npm test` and `npm run check` (with `DSH_INSTALL_DIR` and `DSH_NODE_EXECUTABLE`
  when verifying Desktop type pins).
- Screenshots live in `scripts/shots.mts` and are driven
  by [`@miorin/dsh-plugin-shots`](https://github.com/miorin-chan/dsh-plugin-shots) (`npx @miorin/dsh-plugin-shots`,
  or `--write` to update `docs/images/` in place).
