# Copilot Chat Outline

![Copilot Chat Outline — conversation outline for Copilot chat](docs/banner.svg)

## Features

- Edge handle opens a side drawer listing all your messages
- Click an entry to jump to that message; the current one is highlighted while scrolling
- Resizable width, toggleable frosted-glass background with adjustable strength
- Settings: default open state, width, frosted, handle visibility, highlighting
- Multi-window (popout) support
- Does not modify Copilot's files or internal APIs

## Installation

**From the community directory:** Settings → Community plugins → Browse → search "Copilot Chat Outline" → Install → Enable.

**Manual:** copy this folder into `<vault>/.obsidian/plugins/copilot-chat-outline/`, restart Obsidian, then enable it under Settings → Community plugins.

## Usage

1. Open a Copilot chat panel.
2. Click the handle on the right edge (or run the command "Toggle Copilot chat outline").
3. Click an entry to jump to that message; the current one is highlighted while scrolling.

Requires Copilot 4.x (`copilot-chat-view` / `copilot-agent-chat-view`).

## Screenshots

**Conversation outline**

![Conversation outline](docs/screenshot-outline.png)

**Settings**

![Settings](docs/screenshot-settings.png)

---

为 Obsidian Copilot 聊天面板增加一个「对话目录」侧栏的**只读补充插件**。不修改 Copilot 任何文件或内部 API。

## 功能

- 右侧贴边把手，点击展开 / 收起对话目录
- 列出所有用户消息，点击平滑跳转到对应消息
- 滚动时高亮当前所在消息
- 面板宽度可拖动，并记住宽度
- 磨砂背景可切换，强度可调
- 设置页集中管理：默认展开、默认宽度、磨砂开关 / 强度、显示把手、高亮开关、恢复默认

## 安装

1. 把本文件夹放到 `<vault>/.obsidian/plugins/copilot-chat-outline/`
2. 重启 Obsidian
3. 设置 → 第三方插件 → 已安装插件 → 启用「Copilot Chat Outline」

> 也可以直接在「社区插件 → 浏览」里搜索安装。

## 使用

- 打开 Copilot 聊天面板
- 点右侧边缘的列表把手；或用命令面板「切换 Copilot 对话目录」/ 左侧功能区图标
- 点目录条目跳转，滚动时自动高亮

## 设置

设置 → 第三方插件 → Copilot Chat Outline

| 选项 | 说明 |
| --- | --- |
| 默认展开目录 | 打开聊天时是否自动展开面板 |
| 默认面板宽度 | 160–720，和拖边缘联动 |
| 磨砂背景 | 半透明磨砂效果开关 |
| 磨砂强度 | 0–100，越大越透明、模糊越强 |
| 显示右侧把手 | 关闭后需通过命令 / 功能区图标打开 |
| 高亮当前消息 | 滚动时的当前项高亮 |
| 恢复默认 | 重置以上全部 |

## 兼容性

- 适用于 Copilot 4.x 的 `copilot-chat-view` 与 `copilot-agent-chat-view`
- 依赖 Copilot 聊天 DOM（`data-testid="chat-messages"`、`data-message-key`）以及 React fiber 读取
- Copilot 大版本若改动 DOM，可能需要更新本插件

## 多窗口

支持主窗口与弹出窗口（popout）中的 Copilot 聊天：打开弹窗会自动纳入监控，关闭后自动移除。

## 已知限制

- Copilot 原生标题栏被隐藏，因此入口使用边缘把手，而非标题栏图标

## 许可

MIT
