# Netlify 部署与预约发布

Netlify 和两条 GitHub Actions 工作流共用仓库根目录的 [.node-version](../.node-version) 选择 Node.js 24。[netlify.toml](../netlify.toml) 统一设置构建命令 `npm run build` 和发布目录 `dist/`，适用于正式部署、分支部署和部署预览。推送后自动部署需要先在 Netlify 连接仓库。

## 域名与可选集成

| 设置位置 | 变量 | 用途 |
|---|---|---|
| Netlify 构建环境 | `SITE_URL` | 正式站点根地址，例如 `https://example.org`。优先于平台提供的 `URL` |
| Netlify 正式环境 | `PUBLIC_GA_MEASUREMENT_ID` | 可选。`G-` 后接大写字母或数字 |
| Netlify 正式环境 | `PUBLIC_DISQUS_SHORTNAME` | 可选。仅小写字母、数字和连字符 |
| GitHub Actions 变量 | `SITE_URL` | 定时任务读取已部署的 `/llms.txt`。需单独配置 |
| GitHub Actions 密钥 | `NETLIFY_BUILD_HOOK` | 触发目标站点的构建，勿提交到仓库或写进日志 |

[站点配置](../astro.config.mjs)依次读取进程环境中的 `SITE_URL` 和 `URL`。设置了 `NETLIFY` 或 `CONTEXT=production` 时，缺少两者会中止构建。本地默认使用 `http://localhost:4321/`。地址须为 HTTP 或 HTTPS 根地址，不能含账号、子路径、查询参数或片段。

在 macOS 或 Linux 上可以用 `SITE_URL=https://example.org npm run build` 验证绝对链接。请在终端或构建平台中设置 `SITE_URL`，单独写进 `.env` 不会传给当前的 Astro 配置。构建后核对 Canonical、分享链接、RSS、Sitemap、robots、Markdown 地址和搜索主机名。

统计和评论仅在生产构建且 `CONTEXT=production`、对应配置有效时加载。普通本地构建和部署预览默认关闭。`PUBLIC_` 配置会出现在客户端，请使用自己的账号，勿在仓库中提交真实标识。

## 预约发布

1. 先完成一次正常部署。确认正式域名下的 `/llms.txt` 可访问，包含 `## All articles` 标题和已发布文章的 Markdown 链接。配置上表中的 GitHub 变量和密钥。
2. 按[文章发布规则](content-authoring.md#文章头部)提交日期在未来的文章。[每日工作流](../.github/workflows/daily-deploy.yml)计划在每天 **00:00 UTC** 运行。
3. [到期检查](../scripts/check-due.mjs)比较已到期博客和线上索引。仅当至少一篇文章缺少对应的 `.md` 路径时才请求构建。请求失败、超时或索引标题缺失时检查失败。
4. 要立即重建，在 GitHub Actions 手动运行 `Scheduled Netlify publication`。手动触发会跳过仓库检出、依赖安装和索引检查，直接请求 Netlify 构建。构建时仍会过滤未来文章。

例如，日期设为 `2026-12-20T09:00:00Z` 的文章若没有其他构建，下一次计划检查是 12 月 21 日 00:00 UTC。工作流可能排队，实际公开时间还取决于构建和部署完成时间。编辑已存在的文章或删除文章应走常规部署。

## 质量检查

[Quality 工作流](../.github/workflows/quality.yml)在推送、拉取请求和手动运行时执行 `npm ci`、[提交前检查](../README.md#提交前检查)和浏览器交互测试。手动运行还会安装 Hugo 并执行同内容对照。失败时上传 `test-results/` 里的可用产物。个人站截图对照需要在[基准环境](visual-acceptance.md#固定条件)中单独运行。
