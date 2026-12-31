# dsh-claudelike-ui

[简体中文](README.zh.md)

A non-destructive claude.ai-inspired visual skin for DeepSeek Harness.
It pairs warm parchment light surfaces and charcoal dark surfaces with clay accents,
Figtree / Source Serif 4 / JetBrains Mono typography, and softened radii without changing layout,
shortcuts, or focus behavior.
Open the plugin details page to toggle **Claude-like UI** without disabling the bundle.
The switch is shared across clients using the same DSH profile.
If the profile has no preference, the plugin imports your previous choice from this browser.

## Screenshots

| Light | Dark |
| --- | --- |
| ![Light mode with warm paper surfaces, a sample chat, and a code block](docs/images/preview-light.png) | ![Dark mode showing the same chat on charcoal surfaces](docs/images/preview-dark.png) |

## Install

Choose one way to install:

- From GitHub: `dsh plugin --profile desktop add github:miorin-chan/dsh-claudelike-ui`
- From source: run `pnpm install --frozen-lockfile` in a checkout, select the directory in **Plugins → Add plugin**,
  and enable **Claude-like UI skin**.

[Project documentation](docs/README.md) · [Design](docs/DESIGN.md) · [MIT License](LICENSE)
