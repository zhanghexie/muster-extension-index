# Muster 扩展中心索引

`catalog.json` 维护扩展身份、版本、源码入口、安装包和兼容性。工作日报由 Muster 随应用提供。

| 扩展 | 独立仓库 |
| --- | --- |
| 代码动画 | [muster-extension-code-animation](https://github.com/zhanghexie/muster-extension-code-animation) |
| 媒体创作台 | [muster-extension-dsh-media-desk](https://github.com/zhanghexie/muster-extension-dsh-media-desk) |
| 五子棋 | [muster-extension-gomoku](https://github.com/zhanghexie/muster-extension-gomoku) |
| 歸藏设计 | [muster-extension-guizang-design](https://github.com/zhanghexie/muster-extension-guizang-design) |
| 书房 | [muster-extension-library](https://github.com/zhanghexie/muster-extension-library) |
| 魔方 | [muster-extension-rubiks-cube](https://github.com/zhanghexie/muster-extension-rubiks-cube) |

## 客户端访问

在 Muster 中打开「扩展中心」即可浏览与安装。索引和安装包均可匿名读取。

## 发布版本

1. 在扩展仓更新清单版本，运行该仓的构建和测试。
2. 使用 Muster 主仓的 `node scripts/pack-extension-release.mjs <扩展目录> <扩展仓>/releases/<版本>.json [前版目录 ...]` 生成安装包与校验字段。保留已知的官方安装包指纹用于更新。
3. 提交扩展仓并推送版本标签。在 `catalog.json` 中更新元数据，`packageUrl` 使用 Contents API 并用 `ref` 指向已推送的提交 SHA。索引中的 `sha256` 校验下载字节，`fingerprint` 校验安装内容。

## 自动同步 Cloudflare Pages

合并 `catalog.json` 到 `main` 后，`同步扩展中心 Pages` 工作流自动构建、校验并上传到现有 Pages 项目 `muster-extension-center`，随后重新下载生产目录和全部包校验摘要。也可在 Actions 从 `main` 手动运行。新版本进入官方索引即触发同步；扩展仓单独推标签不会绕过索引审核。

这是 **Direct Upload** 工作流，上传产物而非让 Cloudflare 读取源码构建。站点保持 schema 1，包存放在 `/packages/{publisherId}/{extensionId}/{version}/{sha256}.json`，`sourcePackageUrl` 保留审核过的固定提交 Contents 地址。构建匿名读取对应 raw 文件，核对原始字节 SHA-256；不执行扩展代码。

首次启用需仓库管理员完成：

1. 在 GitHub 创建 `cloudflare-pages` Environment，部署分支仅允许 `main`；按团队需要配置审批保护。不要授权来自 fork 或 PR 的部署。
2. 在该 Environment 添加 `CLOUDFLARE_ACCOUNT_ID` 和 `CLOUDFLARE_API_TOKEN` secrets。Token 使用 Cloudflare **Account / Cloudflare Pages / Edit**，仅授权站点所属账户；无需公开 token，也不写入 catalog 或构建产物。
3. 确认上述 Pages 项目已存在、生产分支为 `main`，且 `https://muster-extension-center.pages.dev` 指向该项目。现有 Git 集成项目是否允许此上传方式需要管理员核实；如使用 Git 自动部署，应先统一部署入口，避免两个发布源互相覆盖。
4. 推送并审阅本工作流后，从 `main` 手动运行一次，确认最后的线上摘要核验成功，再合并后续 catalog 更新。

工作流只接收 `main` 的 catalog 推送和手动触发，GitHub token 只有 Contents 只读权限，无私有主仓依赖。所有生产运行串行，排队事件始终检出最新 main；上传前再次检查 main，过期构建跳过。上传后主分支若刚有变化，后续串行运行会继续同步最新版。失败可重跑，包校验失败不会上传。没有线上核验成功不能视为部署验收完成。

## 构建工具维护与本地检查

`scripts/build-extension-center-mirror.mjs` 和 `scripts/verify-extension-center-mirror.mjs` 来自 Muster 主仓同名脚本。选择随索引提交自包含副本，避免 CI 下载私有或未公开主仓代码；脚本和工作流更新必须按受信任主分支代码审核。修改主仓工具时同时运行以下同步与一致性检查并提交两个仓库，不要只改其中一份：

```sh
node scripts/sync-extension-center-mirror-tools.mjs --index-root <索引仓路径>
node scripts/sync-extension-center-mirror-tools.mjs --index-root <索引仓路径> --check
```

在本索引仓运行：

```sh
node --test test/mirror.test.mjs
node scripts/build-extension-center-mirror.mjs --catalog catalog.json --output site --origin https://muster-extension-center.pages.dev
node scripts/verify-extension-center-mirror.mjs https://muster-extension-center.pages.dev site/catalog.json site
```

`site` 必须是尚不存在的输出目录；构建在临时目录完成所有校验后原子交付，避免失败留下可发布半成品。上传后的最后校验去掉末尾 `site` 参数。Node 24 支持 Windows/macOS/Linux；工作流实际使用 Ubuntu。本地测试不替代三平台真机或生产发布验收。
