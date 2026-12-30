# Netlify 部署与预约发布

Netlify 和两条 GitHub Actions 工作流共用仓库根目录的 [.node-version](../.node-version) 选择 Node.js 24。[netlify.toml](../netlify.toml) 统一设置构建命令 `pnpm run build` 和发布目录 `dist/`，适用于正式部署、分支部署和部署预览。构建依赖包含图片处理和产物校验工具，安装时需包含 devDependencies。推送后自动部署需要先在 Netlify 连接仓库。

[Netlify](https://docs.netlify.com/build/configure-builds/manage-dependencies/) 根据 `pnpm-lock.yaml` 选择 pnpm，版本由 `package.json` 的 `packageManager` 指定。Netlify 和 GitHub Actions 均使用 `--frozen-lockfile` 安装。更新依赖时，请将锁文件与依赖配置一起提交。

## 域名与可选集成

| 设置位置 | 变量 | 用途 |
|---|---|---|
| Netlify 构建环境 | `SITE_URL` | 正式站点根地址，例如 `https://example.org`。优先于平台提供的 `URL` |
| Netlify 正式环境 | `PUBLIC_GA_MEASUREMENT_ID` | 可选。`G-` 后接大写字母或数字 |
| Netlify 正式环境 | `PUBLIC_DISQUS_SHORTNAME` | 可选。仅小写字母、数字和连字符 |
| GitHub Actions 变量 | `SITE_URL` | 定时任务读取已部署的 `/llms.txt`。需单独配置 |
| GitHub Actions 密钥 | `NETLIFY_BUILD_HOOK` | 触发目标站点的构建，勿提交到仓库或写进日志 |

[站点配置](../astro.config.mjs)依次读取进程环境中的 `SITE_URL` 和 `URL`。设置了 `NETLIFY` 或 `CONTEXT=production` 时，缺少两者会中止构建。本地默认使用 `http://localhost:4321/`。地址须为 HTTP 或 HTTPS 根地址，不能含账号、子路径、查询参数或片段。

在 macOS 或 Linux 上可以用 `SITE_URL=https://example.org pnpm run build` 验证绝对链接。请在终端或构建平台中设置 `SITE_URL`，单独写进 `.env` 不会传给当前的 Astro 配置。构建后核对 Canonical、分享链接、RSS、Sitemap、robots、Markdown 地址和搜索主机名。

统计和评论仅在生产构建且 `CONTEXT=production`、对应配置有效时加载。普通本地构建和部署预览默认关闭。`PUBLIC_` 配置会出现在客户端，请使用自己的账号，勿在仓库中提交真实标识。

## 预约发布

1. 先完成一次正常部署。确认正式域名下的 `/llms.txt` 可访问，包含 `## All articles` 标题和已发布文章的 Markdown 链接。配置上表中的 GitHub 变量和密钥。
2. 按[文章发布规则](content-authoring.md#文章头部)提交日期在未来的文章。[每日工作流](../.github/workflows/daily-deploy.yml)计划在每天 **00:00 UTC** 运行。
3. [到期检查](../scripts/deployment/check-due.ts)比较已到期的博客、栏目、培训和线上索引。仅当至少一篇文章缺少对应的 `.md` 路径时才请求构建。请求失败、超时、重定向、索引为空、格式错误、域名不符或重复地址会使检查失败。钩子请求成功只表示已提交构建请求。
4. 要立即重建，在 GitHub Actions 手动运行 `Scheduled Netlify publication`。手动触发会跳过仓库检出、依赖安装和索引检查，直接请求 Netlify 构建。构建时仍会过滤未来文章。

修改预约工作流后执行 `node --test tests/unit/engineering.test.mjs`，确认定时和手动入口、触发条件及最后一步的 POST 命令。测试只读取 YAML，不发送请求。模拟到期检查和线上响应的集成测试由 `pnpm test` 执行。

例如，日期设为 `2026-12-20T09:00:00Z` 的文章若没有其他构建，下一次计划检查是 12 月 21 日 00:00 UTC。工作流可能排队，实际公开时间还取决于构建和部署完成时间。编辑已存在的文章或删除文章应走常规部署。

## 合并与发布

[Quality](../.github/workflows/quality.yml) 在推送、拉取请求和手动触发时运行 `pnpm install --frozen-lockfile`、`pnpm run verify` 和 Chromium 交互测试。手动执行或拉取请求涉及主题渲染、依赖配置或锁文件时增加 Hugo 对照。相同分支或拉取请求的新检查取消旧检查。失败报告保留 7 天。本机的个人站和固定样例截图仍需在[固定环境](visual-acceptance.md#固定条件)复核。

工作流默认只读仓库，Action 固定完整提交号。[Dependabot](../.github/dependabot.yml) 每周检查 pnpm 依赖与 Actions 更新，pnpm 沿用 Dependabot 的 `npm` 生态标识。人工审查变更和锁文件后再合并。合并要求、保护分支、默认分支和 Netlify 的生产分支由远端设置决定。启用定时发布前核对默认分支的文章、工作流与钩子目标分支一致，确认必要检查和回滚权限。

## 上线核对与回滚

1. 获准部署后，在 Netlify 核对发布提交、构建时间和构建日志。只有 `CONTEXT=production` 的正式构建允许站点索引。预览使用 noindex，禁止索引无法替代访问控制。
2. 将 `pnpm run check:live https://example.org` 中的示例换为实际正式站点根地址。命令只执行 GET，检查首页、博客、关于、旧链接、404 状态、全站 RSS、站点地图别名和文章索引。索引检查识别完整的 `noindex` 和 `none` 指令，`max-image-preview:none` 仅影响图片预览。再人工确认本次变更的具体页面、图片和订阅条目。
3. 出现错发、泄漏或关键页面不可用时，记录受影响的 URL 和发布版本，停止继续触发发布。授权后在 Netlify 恢复最近一次通过验收的部署，重新运行上述核对。涉及秘密泄漏时还需撤销或轮换凭据。
4. 在源码分支修复原因并补回归测试，通过质量检查后再按正常流程发布。平台回滚不会自动修改 Git 历史。
