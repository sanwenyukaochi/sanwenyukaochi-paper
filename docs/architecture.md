# 架构

Node 24 下由 Astro 7 静态生成，Netlify 发布 dist/。Hugo 只在单独的视觉对照命令中使用。

## 数据流

```text
src/content/{blog,pages,trainings}
        ↓ content.config.ts 校验输入并保留源文件路径
        ↓ lib/publication.ts 统一 UTC 日期、草稿和预约规则
        ↓ lib/content.ts 获取可见条目、分类、分页和相关推荐
        ├─ lib/paths.ts → [...page].astro → layouts → components
        └─ lib/feeds.ts → RSS、单页 Markdown、llms 索引与全文

raw-images → Sharp → public/{images,preview-images}
        ↓
astro build → dist → check-dist.mjs
```

## 模块边界

- 配置。src/config.ts 维护站名、导航、社交链接和分页大小。astro.config.mjs 指定站点根地址、静态模式、Markdown 处理和站点地图。
- 集合。博客强制标题、描述和日期。通用栏目可有专用展示模板。培训保留独立集合。内容 ID 由相对文件路径生成，不受文章 slug 覆盖。
- 规则。publication.ts 与 paths.ts 只处理输入值，不访问外部服务。content.ts 的 `loadContent()` 返回公开条目 `published` 和详情页条目 `details`。只有开发模式下的 `details` 包含未发布内容。
- 列表。用 `contentIndex(published)` 生成博客、分类和标签索引。`[...page].astro` 在生成路由时构建一次索引，供列表、侧栏和相关推荐复用。分类与标签链接统一用 `taxonomyPath()` 生成。
- 展示。路由决定页面类型。BaseLayout 管理元数据、全局框架和可选集成。PageLayout、PostLayout 组合相应组件。交互脚本仅在需要的页面加载。
- 分发。`src/pages/[...section]/rss.xml.ts` 同时生成主订阅和各栏目订阅。主订阅省略 `section` 参数，使用站点标题。栏目订阅与静态列表共用栏目和分类计算。Markdown 和两个 AI 入口从同一份公开集合导出。check-dist 独立读取源文件与静态结果，发现遗漏、死链及草稿泄漏时失败。
- 检查。tests/build.test.mjs 在临时目录里执行一次隔离的生产构建。tests/site.spec.ts 通过 Playwright 直接读取本地产物，禁用外部请求。测试不会修改个人内容。

## 常见修改

新增普通栏目只需添加 Markdown 和所需导航配置。新增资源类型先修改集合约束与对应的展示组件。变更路径规则时同步检查 HTML、Markdown、RSS 和定时检测。视觉变化按[视觉验收](visual-acceptance.md)重新验证。
