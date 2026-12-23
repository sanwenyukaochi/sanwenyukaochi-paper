# 架构与功能

Astro 在构建时读取 Markdown，生成 HTML、订阅和文本文件。Netlify 只发布 `dist/`。Hugo 仅用于[参考主题对照](visual-acceptance.md)。

## 内容如何生成页面

```text
src/content/{blog,pages,trainings}
  → content.config.ts 校验字段并保留文件 ID
  → lib/content.ts 读取、排序，按 lib/publication.ts 判断可见性
    ├─ details → 详情页
    └─ published → 列表、分类、标签、相关推荐、RSS 和 Markdown

raw-images/ → scripts/optimize-images.mjs → public/{images,preview-images}/（公开图）
                                         → .astro/{images,preview-images}/（本机草稿图）
页面与静态资源 → astro build → dist/ → scripts/check-dist.mjs
```

- [集合定义](../src/content.config.ts)按相对文件路径生成 ID。修改 `slug` 只影响公开路径，无法绕过草稿目录限制。
- [内容读取](../src/lib/content.ts)的 `loadContent()` 返回 `published` 和 `details`。仅在开发模式下，`details` 额外包含草稿和未来条目。构建公开页面时两者一致。
- `contentIndex(published)` 生成博客、栏目、培训、分类和标签索引。`src/pages/[...page].astro` 在生成路由时构建一次，供列表、文章侧栏和相关推荐复用。首页与 RSS 也使用相同的索引规则。缺少摘要的栏目与培训由[摘要提取器](../src/lib/summary.ts)读取渲染后的正文，生成约 150 个字符的纯文本摘要。
- [路径规则](../src/lib/paths.ts)统一处理条目、分类、标签、分页、预览图和 Markdown 地址。动态页面与保留路径冲突时构建失败。
- [开发配置](../astro.config.mjs)把草稿图片地址映射到 `.astro/`，用独立的 Vite 缓存避免检查和构建替换开发依赖。开发服务忽略临时项目、测试报告和截图基准，继续监听内容和源码。

## 功能与代码位置

| 修改目标 | 从这里开始 | 当前行为 |
|---|---|---|
| 站名、头像、简介、导航 | [src/config.ts](../src/config.ts) | 空社交账号自动隐藏，`supportUrl` 为空时隐藏赞助按钮 |
| 首页、文章列表与侧栏 | [首页](../src/pages/index.astro)、[博客组件](../src/components/blog/) | 首页和分页共用 `postsPerPage`，默认 12 条。侧栏显示最近 5 篇博客、分类和标签 |
| 文章与相关推荐 | [PostLayout](../src/layouts/PostLayout.astro)、[内容规则](../src/lib/content.ts) | 详情页包含目录、标签和分享链接。其他博客文章每匹配一个分类加 100 分，同一 UTC 年份加 10 分。仅推荐得分大于 0 的前 3 篇 |
| 栏目与培训 | [PageLayout](../src/layouts/PageLayout.astro)、[内容组件](../src/components/content/) | 普通页面、个人介绍、资源卡片与赞助页共用布局，见[栏目示例](content-authoring.md#栏目与培训) |
| 页眉、页脚与搜索 | [公共组件](../src/components/common/) | `navigation.js` 控制手机导航和 AI 菜单，`search.js` 用站点主机名生成 Google `site:` 查询 |
| 样式、图标与代码块 | [global.css](../src/styles/global.css)、[提示框与表格](../scripts/callouts.mjs)、[Monokai 配色](../src/styles/monokai.mjs)、[复制按钮](../src/components/content/copy.js) | 使用系统字体，Java 高亮参照 Hugo 的 Chroma。表格铺满正文，超宽时仅在表格内滚动 |
| 元数据与集成 | [BaseLayout](../src/layouts/BaseLayout.astro)、[Integrations](../src/components/common/Integrations.astro) | 生成 Canonical、Open Graph、Twitter Card、语言标记和适用的 JSON-LD。统计与评论见[部署说明](deployment.md) |

## 公开输出

| 地址 | 数据来源 |
|---|---|
| `/blog/`、`/categories/`、`/tags/` | 博客列表及分类、标签索引。分类和标签按名称排序，同一条目在同一分类或标签中只计一次 |
| `/pages/`、`/trainings/` | 栏目和培训列表。对应集合至少有一条公开内容时生成列表和订阅 |
| `/rss.xml`、`/blog/rss.xml` | 前者汇总全站公开条目，后者只包含博客文章。首页最新文章和侧栏仍只展示博客 |
| `/pages/rss.xml`、`/trainings/rss.xml`、`/categories/<slug>/rss.xml`、`/tags/<slug>/rss.xml` | 对应栏目、培训、分类或标签的条目。所有订阅由 `src/pages/[...section]/rss.xml.ts` 生成，每份最多 50 条 |
| `/llms.txt`、`/llms-full.txt`、`/blog/<slug>.md` | [输出规则](../src/lib/feeds.ts)生成索引、全文和单页 Markdown。栏目与培训同样提供单页 Markdown |
| `/robots.txt`、`/sitemap-index.xml` | [Astro 配置](../astro.config.mjs)确定站点根地址，站点地图排除旧链接和分页跳转页。[Netlify](../netlify.toml) 将 `/sitemap.xml` 映射到同一份索引 |

[构建检查](../scripts/check-dist.mjs)独立读取博客源文件，核对链接、锚点、静态文件和发布结果，也会检查 [站点清单](../public/site.webmanifest) 的启动地址和图标。构建检查和浏览器测试共用静态文件路径规则，目录链接必须指向实际的 `index.html`。定时任务与构建检查共用 [`llms.txt` 路径解析](../scripts/articles.mjs)。调整路径或索引格式时需同时验证这两处。
