# 架构与功能

Astro 在构建时读取 Markdown，生成 HTML、订阅和文本文件。Netlify 只发布 `dist/`。Hugo 仅用于[参考主题对照](visual-acceptance.md)。

## 代码分工

| 目录 | 负责的工作 |
|---|---|
| [src/config/](../src/config/) | 在 [site.ts](../src/config/site.ts) 配置站点身份、导航及显示参数，在 [environment.ts](../src/config/environment.ts) 解析并校验站点根地址 |
| [src/lib/publication/](../src/lib/publication/) | 解析 UTC 日期、判断可见性、匹配图片归属 |
| [src/lib/content/](../src/lib/content/) | 验证字段、构造内容索引、推断语言、提取摘要、计算推荐 |
| [src/lib/routing/](../src/lib/routing/) | 生成公开地址、Markdown 路径、分类地址、分页及首页别名 |
| [src/lib/output/](../src/lib/output/) | 生成单篇 Markdown、全文所需的段落和 LLMS 索引，解析线上索引 |
| [src/adapters/](../src/adapters/) | 读取 Astro 集合与运行模式，调用 RSS 库，构造 HTTP 响应 |
| [scripts/authoring/](../scripts/authoring/) · [scripts/images/](../scripts/images/) | 新建和读取 Markdown，规划图片输出，转换、清理并监听预览图 |
| [scripts/build/](../scripts/build/) · [scripts/validation/](../scripts/validation/) | 固定截止时间、生成发布计划、构建和清理，在磁盘上独立核对产物 |
| [scripts/deployment/](../scripts/deployment/) | 检查到期内容及线上站点，调用条件见[部署手册](deployment.md) |

## 内容如何生成页面

```text
src/content/ → Astro 集合 → src/adapters/content.ts → 页面、列表、RSS 和文本
      ↓                         ↓
命令行读取源文 ────────────── 共用 src/lib/ 的规则
      ↓
发布计划与图片计划 → Astro 静态构建 → dist/
      ↓                              ↓
.astro/publication.json ─────────→ 产物与链接校验
```

- [字段定义](../src/lib/content/schema.ts)由 Astro 集合与命令行共用。ID 来自相对文件路径，`slug` 决定本站地址，`canonical` 只标注原文。重复路径、保留路径冲突及无效跳转会阻止构建。
- [生产构建](../scripts/build/build.ts)先固定 UTC 截止时刻。命令行只扫描博客 `release/`、栏目与培训，从[源文件](../scripts/authoring/articles.ts)独立生成预期清单。[图片归属](../src/lib/publication/images.ts)检查全部 `release/` 文章的 slug、旧封面文件名和显式封面引用。生成图片前确认归属唯一，并按同一时刻筛选可公开的文件。Astro 路由使用这个时刻筛选自己的集合。构建成功后写入内部清单，包含公开 URL、正文摘要值、站点来源、跳转、订阅和图片路径，不含草稿和正文。
- [内容适配器](../src/adapters/content.ts)提供 `published` 和 `details`。只有 `astro dev` 的详情会额外包含草稿与未来条目。列表、相关推荐、标签、订阅和 AI 输出只接收 `published`。按 `date` 倒序、文件 ID 和集合名稳定排序。无日期条目排在有日期条目之后。
- [列表规则](../src/lib/content/listings.ts)提供列表条目、分类或标签类型和分页信息。[路由页面](../src/pages/%5B...page%5D.astro)据此选择 `Tagged` 或 `Browse`。侧栏只依赖文章、分类和标签。
- [内容元数据](../src/lib/content/metadata.ts)优先使用手写的语言和摘要。缺省时按标题与正文中的汉字推断语言，并从渲染后的 HTML 提取约 150 个字符的纯文本摘要。
- [分页规则](../src/lib/routing/pagination.ts)为每个实际存在的列表生成分页和 `page/1/` 别名。导航直接使用当前列表的根地址。站点地图按[发布计划](../scripts/build/publication-plan.ts)排除实际别名，保留恰好有相同后缀的普通页面。使用 `pnpm run build` 执行完整流程，单独运行 `astro build` 会跳过图片计划、站点地图和产物检查。
- [开发集成](../scripts/images/preview.ts)监听 `raw-images/`，合并短时间内的事件并串行生成 `.astro/{images,preview-images}/`。开发请求优先读取本地缓存。生产构建只维护 `public/` 下的公开图。Vite 使用单独的开发缓存并忽略对照工作区和报告。
- [站点模式](../src/adapters/site-mode.ts)控制索引、统计和评论。[页面元数据](../src/components/common/PageHead.astro)统一输出 Canonical、Open Graph、Twitter Card、语言和 JSON-LD。开发、普通本地构建及部署预览禁用索引和第三方集成，404 始终禁止索引。

## 功能与代码位置

| 修改目标 | 从这里开始 | 当前行为 |
|---|---|---|
| 站名、头像、简介、导航 | [src/config/site.ts](../src/config/site.ts) | 空社交账号自动隐藏，`supportUrl` 为空时隐藏赞助按钮 |
| 首页、文章列表与侧栏 | [首页](../src/pages/index.astro)、[博客组件](../src/components/blog/) | 首页和分页共用 `SITE.postsPerPage`，默认 12 条。侧栏显示最近 5 篇博客、分类和标签 |
| 文章与相关推荐 | [PostLayout](../src/layouts/PostLayout.astro)、[推荐规则](../src/lib/content/related.ts) | 详情页包含目录、标签和分享链接。其他博客文章每匹配一个分类加 100 分，同一 UTC 年份加 10 分。仅推荐得分大于 0 的前 3 篇 |
| 栏目与培训 | [PageLayout](../src/layouts/PageLayout.astro)、[内容组件](../src/components/content/) | 普通页面、个人介绍、资源卡片与赞助页共用布局，见[栏目示例](content-authoring.md#栏目与培训) |
| 页眉、页脚与搜索 | [公共组件](../src/components/common/) | `navigation.ts` 控制手机导航和 AI 菜单，`search.ts` 用站点主机名生成 Google `site:` 查询 |
| 样式、图标与代码块 | [global.css](../src/styles/global.css)、[提示框与表格](../scripts/build/callouts.mjs)、[Monokai 配色](../src/styles/monokai.mjs)、[复制按钮](../src/components/content/copy.ts) | 使用系统字体，Java 高亮参照 Hugo 的 Chroma。表格铺满正文，超宽时仅在表格内滚动 |
| 元数据与集成 | [BaseLayout](../src/layouts/BaseLayout.astro)、[Integrations](../src/components/common/Integrations.astro) | 生成 Canonical、Open Graph、Twitter Card、语言标记和适用的 JSON-LD。统计与评论见[部署说明](deployment.md) |

## 公开输出

| 地址 | 数据来源 |
|---|---|
| `/blog/`、`/categories/`、`/tags/` | 博客列表及分类、标签索引。分类和标签按名称排序，同一条目在同一分类或标签中只计一次 |
| `/pages/`、`/trainings/` | 栏目和培训列表。对应集合至少有一条公开内容时生成列表和订阅 |
| `/rss.xml`、`/blog/rss.xml` | 前者汇总全站公开条目，后者只包含博客文章。首页最新文章和侧栏仍只展示博客 |
| `/pages/rss.xml`、`/trainings/rss.xml`、`/categories/<slug>/rss.xml`、`/tags/<slug>/rss.xml` | 对应栏目、培训、分类或标签的条目。所有订阅由 `src/pages/[...section]/rss.xml.ts` 调用 [RSS 适配器](../src/adapters/rss.ts)生成，每份最多 `SITE.feedLimit` 条，默认 50 条 |
| `/llms.txt`、`/llms-full.txt`、`/blog/<slug>.md` | [LLMS 索引](../src/lib/output/llms.ts)列出本站路径，全文与单篇共用 [Markdown 输出](../src/lib/output/markdown.ts)。栏目与培训同样提供单页 Markdown |
| `/robots.txt`、`/sitemap-index.xml` | [Astro 配置](../astro.config.mjs)确定站点根地址。[构建入口](../scripts/build/build.ts)将实际跳转清单传给站点地图过滤器。[Netlify](../netlify.toml) 将 `/sitemap.xml` 映射到同一份索引 |

[构建检查](../scripts/validation/check-dist.ts)将清单与实际 HTML、Markdown、图片、订阅和站点地图双向比对。书籍和课程由 [pageResources](../src/lib/content/metadata.ts) 按栏目模板选择，供 HTML、Markdown 和发布计划共用。Markdown 正文摘要值覆盖原文和资源列表，全文按索引顺序与单页逐一核对。

课时和简介中的地址解析规则已于 2026-12-27 冻结，支持范围见[写作手册](content-authoring.md#课时和简介中的地址)和[回归用例](../tests/unit/content.test.mjs)。

[Markdown 输出](../src/lib/output/markdown.ts)优先识别完整邮箱，避免将其中的 `www.` 当作裸网址。网址内部的邮箱仍属于网址。先识别整个候选地址，再确定末尾标点和外层引号的归属，保留路径及查询参数中的字符。邮箱和完整网址使用 Markdown 自动链接，裸 `www.` 地址与卡片共用带标题的链接格式。

邮箱和裸 `www.` 网址共用路径边界判断。紧跟 `/` 或 `\` 的片段按普通文本输出，避免在文件路径、SSH 地址或带作用域的包名中生成局部链接。两者保留各自的标点规则，例如 `关注!www.example.org/books` 中的网址仍可点击。显式带有 HTTP 或 HTTPS 协议的网址沿用完整网址规则。

普通文本按 Markdown 语法转义。对于地址模板和路径中容易误识别的片段，导出时会在网址前缀或 `@` 后插入空注释 `<!---->`，阻止 Markdown 渲染器再次生成链接。直接查看或复制单页 Markdown 和 `llms-full.txt` 的源文时会看到这些注释，渲染后显示原文。HTML 卡片的目标仍由 `url` 字段决定。

[链接检查](../scripts/validation/check-links.ts)和[上线检查](../scripts/deployment/check-live.ts)共用 [HTML 解析](../scripts/validation/html.ts)，核对 Canonical、索引策略与精确跳转目标。构建时检查每个标有 `data-resource-link` 的元素是否为带 `href` 的 `<a>`，再按发布计划核对数量、顺序和地址，不访问外站。构建还会核对站内链接、锚点、页面归属、搜索域名及 [Web App 清单](../public/site.webmanifest)。`pnpm run check:dist` 复查同一份构建，修改源码或到达预约时间后需重新构建。
