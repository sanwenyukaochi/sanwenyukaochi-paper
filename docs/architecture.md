# 架构与功能

Astro 在构建时读取 Markdown，生成 HTML、订阅和文本文件。Netlify 只发布 `dist/`。Hugo 仅用于[参考主题对照](visual-acceptance.md)。

## 内容如何生成页面

```text
src/content/ → content.config.ts → lib/content.ts → 页面、列表、订阅和文本
                   ↓                    ↓
              lib/schema.ts    lib/publication.ts + lib/listings.ts + lib/paths.ts
                   ↑                    ↑
scripts/build.ts → articles.ts → publication-plan.ts → .astro/publication.json
        ├─ optimize-images.ts → public/{images,preview-images}/
        └─ Astro → dist/ → check-dist.ts + check-links.ts
```

- [字段定义](../src/lib/schema.ts)由 Astro 集合与命令行共用。ID 来自相对文件路径，`slug` 决定本站地址，`canonical` 只标注原文。重复路径、保留路径冲突及无效跳转会阻止构建。
- [生产构建](../scripts/build.ts)先固定 UTC 截止时刻。命令行只扫描博客 `release/`、栏目与培训，从[源文件](../scripts/articles.ts)独立生成预期清单。[图片归属](../src/lib/images.ts)检查全部 `release/` 文章的 slug、旧封面文件名和显式封面引用。生成图片前确认归属唯一，并按同一时刻筛选可公开的文件。Astro 路由使用这个时刻筛选自己的集合。构建成功后写入内部清单，包含公开 URL、正文摘要值、站点来源、跳转、订阅和图片路径，不含草稿和正文。
- [内容适配器](../src/lib/content.ts)提供 `published` 和 `details`。只有 `astro dev` 的详情会额外包含草稿与未来条目。列表、相关推荐、标签、订阅和 AI 输出只接收 `published`。按 `date` 倒序、文件 ID 和集合名稳定排序。无日期条目排在有日期条目之后。
- [列表规则](../src/lib/listings.ts)负责分类、标签、各栏目及分页。没有手写摘要的栏目和培训由[摘要提取器](../src/lib/summary.ts)提取约 150 个字符的纯文本。
- [开发集成](../scripts/local-preview.ts)监听 `raw-images/`，合并短时间内的事件并串行生成 `.astro/{images,preview-images}/`。开发请求优先读取本地缓存。生产构建只维护 `public/` 下的公开图。Vite 使用单独的开发缓存并忽略对照工作区和报告。
- [站点模式](../src/lib/site-mode.ts)控制索引、统计和评论。[页面元数据](../src/components/common/PageHead.astro)统一输出 Canonical、Open Graph、Twitter Card、语言和 JSON-LD。开发、普通本地构建及部署预览禁用索引和第三方集成，404 始终禁止索引。

## 功能与代码位置

| 修改目标 | 从这里开始 | 当前行为 |
|---|---|---|
| 站名、头像、简介、导航 | [src/config.ts](../src/config.ts) | 空社交账号自动隐藏，`supportUrl` 为空时隐藏赞助按钮 |
| 首页、文章列表与侧栏 | [首页](../src/pages/index.astro)、[博客组件](../src/components/blog/) | 首页和分页共用 `SITE.postsPerPage`，默认 12 条。侧栏显示最近 5 篇博客、分类和标签 |
| 文章与相关推荐 | [PostLayout](../src/layouts/PostLayout.astro)、[内容规则](../src/lib/content.ts) | 详情页包含目录、标签和分享链接。其他博客文章每匹配一个分类加 100 分，同一 UTC 年份加 10 分。仅推荐得分大于 0 的前 3 篇 |
| 栏目与培训 | [PageLayout](../src/layouts/PageLayout.astro)、[内容组件](../src/components/content/) | 普通页面、个人介绍、资源卡片与赞助页共用布局，见[栏目示例](content-authoring.md#栏目与培训) |
| 页眉、页脚与搜索 | [公共组件](../src/components/common/) | `navigation.ts` 控制手机导航和 AI 菜单，`search.ts` 用站点主机名生成 Google `site:` 查询 |
| 样式、图标与代码块 | [global.css](../src/styles/global.css)、[提示框与表格](../scripts/callouts.mjs)、[Monokai 配色](../src/styles/monokai.mjs)、[复制按钮](../src/components/content/copy.ts) | 使用系统字体，Java 高亮参照 Hugo 的 Chroma。表格铺满正文，超宽时仅在表格内滚动 |
| 元数据与集成 | [BaseLayout](../src/layouts/BaseLayout.astro)、[Integrations](../src/components/common/Integrations.astro) | 生成 Canonical、Open Graph、Twitter Card、语言标记和适用的 JSON-LD。统计与评论见[部署说明](deployment.md) |

## 公开输出

| 地址 | 数据来源 |
|---|---|
| `/blog/`、`/categories/`、`/tags/` | 博客列表及分类、标签索引。分类和标签按名称排序，同一条目在同一分类或标签中只计一次 |
| `/pages/`、`/trainings/` | 栏目和培训列表。对应集合至少有一条公开内容时生成列表和订阅 |
| `/rss.xml`、`/blog/rss.xml` | 前者汇总全站公开条目，后者只包含博客文章。首页最新文章和侧栏仍只展示博客 |
| `/pages/rss.xml`、`/trainings/rss.xml`、`/categories/<slug>/rss.xml`、`/tags/<slug>/rss.xml` | 对应栏目、培训、分类或标签的条目。所有订阅由 `src/pages/[...section]/rss.xml.ts` 生成，每份最多 `SITE.feedLimit` 条，默认 50 条 |
| `/llms.txt`、`/llms-full.txt`、`/blog/<slug>.md` | [输出规则](../src/lib/feeds.ts)生成索引、全文和单页 Markdown。栏目与培训同样提供单页 Markdown |
| `/robots.txt`、`/sitemap-index.xml` | [Astro 配置](../astro.config.mjs)确定站点根地址，站点地图排除旧链接和分页跳转页。[Netlify](../netlify.toml) 将 `/sitemap.xml` 映射到同一份索引 |

[构建检查](../scripts/check-dist.ts)将清单与实际 HTML、Markdown、图片、订阅和站点地图双向比对。校验正文、索引顺序与全文一致性。[链接检查](../scripts/check-links.ts)和[上线检查](../scripts/check-live.ts)共用 [HTML 解析](../scripts/html.ts)，核对 Canonical、索引策略与精确跳转目标。构建时还会核对站内链接、锚点、页面归属、搜索域名及 [Web App 清单](../public/site.webmanifest)。`npm run check:dist` 复查同一份构建，修改源码或到达预约时间后需重新构建。
