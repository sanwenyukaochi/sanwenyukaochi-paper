# 静态部署与预约发布

Netlify 使用 Node 24，运行 npm run build，发布 dist/。不需要服务器、数据库或 Hugo。常规推送依赖 Netlify 既有的仓库连接。

| 位置 | 配置 | 说明 |
|---|---|---|
| 构建环境 | SITE_URL | 推荐显式设置正式 HTTPS 根地址，优先于 Netlify URL |
| Netlify | URL | 平台自动提供的站点地址 |
| Netlify 正式环境 | PUBLIC_GA_MEASUREMENT_ID | 可选，G- 开头 |
| Netlify 正式环境 | PUBLIC_DISQUS_SHORTNAME | 可选，自己的 Disqus 站点名 |
| GitHub Actions Variables | SITE_URL | 定时任务读取已上线的 llms.txt |
| GitHub Actions Secrets | NETLIFY_BUILD_HOOK | 触发 Netlify 构建，禁止写入源码 |

本地没有域名时使用 http://localhost:4321/。本地模拟正式域名可执行 `SITE_URL=https://example.org npm run build`。生产构建缺少域名或使用带子路径、账号、查询参数的地址会失败。域名供站内搜索、Canonical、Open Graph、RSS、Sitemap、robots 和 Markdown 链接共用。

统计和评论只在 CONTEXT=production 且对应配置有效时加载。测试、开发和部署预览默认关闭。配置之前先核对账号归属，切勿使用参考站 ID。未配置赞助链接时，Support 只显示本人的公开联系方式和分享建议。

## 定时工作流

1. 首次通过正常部署上线，确认根路径 /llms.txt 可访问，内容包含本项目的 Markdown 索引。GitHub 的 SITE_URL 变量和 Netlify 是独立配置。
2. .github/workflows/daily-deploy.yml 在 UTC 每日 00:00 计划执行。实际启动可能因队列延迟。检查 release 中已经到期且不在已部署索引中的文章，只有发现缺项才调用钩子。
3. 如索引无法获取或解析，工作流停止并报告失败。可手动执行 workflow_dispatch 跳过检查并触发构建。已发布文章的编辑依赖正常推送部署。
4. 上线后核验 RSS、Sitemap、文章分享链接、草稿隔离和生产域名。定时检查并非实时定时器。

## 质量工作流

quality.yml 在推送和 PR 上执行安装、类型及格式检查、测试、构建和浏览器交互测试。手动运行时额外安装 Hugo 并执行同环境对照。个人视觉快照依赖操作系统字体，在创建基准的环境中复验。错误截图随失败的质量工作流保存。
