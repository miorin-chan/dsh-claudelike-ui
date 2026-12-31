# dsh-claudelike-ui

[English](README.md)

为 DeepSeek Harness 提供的非破坏性 claude.ai 风格视觉皮肤。
以暖米白浅色纸面、深炭黑深色背景、陶土橙强调色、Figtree / Source Serif 4 / JetBrains Mono 字体与柔和圆角替换视觉层，
不改动原有布局、快捷键或焦点行为。
在插件详情页即可开启或关闭 **Claude 风格**，无需停用插件。
连接同一 DSH 配置的客户端共享开关状态。
配置中尚无选择时，插件会沿用当前浏览器原先保存的偏好。

## 界面截图

| 浅色 | 深色 |
| --- | --- |
| ![浅色模式下的暖米白纸面、示例对话与代码块](docs/images/preview-light.png) | ![深色模式下的炭黑界面与对比强调色](docs/images/preview-dark.png) |

## 安装

选择一种方式安装：

- 从 GitHub 安装：`dsh plugin --profile desktop add github:miorin-chan/dsh-claudelike-ui`
- 从本地源码安装：在仓库目录运行 `pnpm install --frozen-lockfile`，
  再从 **插件 → 添加插件** 选择该目录并启用 **Claude 风格 UI 皮肤**。

[项目文档](docs/README.md) · [设计笔记](docs/DESIGN.md) · [MIT 许可证](LICENSE)
