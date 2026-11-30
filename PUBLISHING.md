# 发布到 Obsidian 社区插件

## 前置

- 一个**公开 GitHub 仓库**（独立仓库，不要把整个 vault 推上去）
- 仓库**根目录**包含：`manifest.json`、`main.js`、`styles.css`、`versions.json`、`README.md`、`LICENSE`
- `manifest.json` 里把 `author` 改成你的名字/用户名，建议补 `authorUrl`

## 步骤

1. 新建公开仓库，例如 `copilot-chat-outline`
2. 把本目录下的这些文件复制到**仓库根目录**：
   - `manifest.json`
   - `main.js`
   - `styles.css`
   - `versions.json`
   - `README.md`
   - `LICENSE`
   - `.github/workflows/release.yml`
   - `.gitignore`
3. 提交并推送到 `main`
4. 打 tag（**必须与 `manifest.json` 的 version 完全一致，不带 `v`**）：

   ```bash
   git tag 1.1.0
   git push origin 1.1.0
   ```

5. GitHub Actions 会自动创建 Release，并附带 `manifest.json` / `main.js` / `styles.css`
   - 若不用 Actions：手动建 Release，tag 填 `1.1.0`，上传这三个文件
6. 向 `obsidianmd/obsidian-releases` 提交 PR，在 `community-plugins.json` 里追加：

   ```json
   {
     "id": "copilot-chat-outline",
     "name": "Copilot Chat Outline",
     "author": "你的名字",
     "description": "Adds a read-only conversation outline sidebar to Copilot chat panels.",
     "repo": "你的用户名/copilot-chat-outline"
   }
   ```

7. 等待审核

## 版本升级流程

1. 改 `manifest.json` 的 `version`（例如 `1.1.1`）
2. 在 `versions.json` 追加一行：`"1.1.1": "1.4.0"`
3. 打新 tag 并推送：`git tag 1.1.1 && git push origin 1.1.1`
4. Actions 自动出 Release

## 注意

- **不要**把 `.obsidian/`、vault 笔记、`data.json` 推上去
- `data.json` 是本地设置，已在 `.gitignore` 里排除
- 建议在 README 顶部补一段英文简介，方便国际用户
- 社区插件描述建议用英文；中文也可，但可发现性差一些
