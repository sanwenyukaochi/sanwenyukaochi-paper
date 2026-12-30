# 测试手册

从仓库根目录运行命令。常规测试使用本地构建或临时副本，浏览器拦截站外请求，预约发布和上线检查使用模拟响应。测试不会调用 Netlify 构建钩子。

## 按改动选择检查

| 场景 | 命令与验收 |
|---|---|
| 日常改动、合并前 | `pnpm run verify` 按顺序运行静态检查、单元与隔离构建测试、生产构建并复查产物 |
| 只改规则或脚本 | `pnpm test` 快速回归，再执行完整验证 |
| 站名、导航、路由、页面、样式或交互 | 构建后依次执行 `pnpm run test:e2e`、`pnpm run test:fixtures`、`pnpm run test:visual` |
| 主题、渲染或参考版本 | 增加 `pnpm run test:parity`。环境与截图判据见[视觉验收](visual-acceptance.md) |
| 已部署正式站 | 获准后执行 `pnpm run check:live https://example.org`，将示例替换为实际正式域名。详见[部署手册](deployment.md) |

## 各层职责

- `pnpm run check` 执行 Astro 严格类型检查、ESLint 和 Prettier。`pnpm run lint`、`pnpm run format:check` 可单独定位问题。`pnpm run format` 会写入格式化结果。
- 项目采用[微软的 TypeScript 并行安装方案](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/)。`pnpm exec tsc --noEmit` 使用 TypeScript 7 检查 TypeScript 文件。Astro 和 ESLint 仍依赖 TypeScript 6 的 API，由 `@typescript/typescript6` 提供。两者都支持新版 API 后再移除别名。
- [单元测试](../tests/unit/)直接使用 Node 验证发布、路由、内容、索引与 HTML 指令。[工程规范测试](../tests/unit/engineering.test.mjs)检查领域与配置模块的依赖边界，以及预约工作流的定时和手动入口、完整触发条件、钩子变量及 POST 请求。只查规则可运行 `node --test "tests/unit/*.test.mjs"`。
- [集成测试](../tests/integration/)按写作、图片、分页和构建分组。执行 `node --test "tests/integration/*.test.mjs"` 可单独复查。渲染、部署和校验场景共享一次隔离构建。需要模拟时钟或网络的命令从 [tests/helpers/commands/](../tests/helpers/commands/) 在独立进程中运行。
- [资源测试](../tests/unit/content.test.mjs)使用 Satteri 渲染 Markdown，分别核对元素类型、链接文字、实际目标和两侧标点。用路径中间的右括号、带单引号的查询值、外层引号及百分号编码检查[网址边界](content-authoring.md#课时和简介中的地址)。紧跟感叹号的 `www.` 地址仍须生成链接。
- 邮箱名以 `+`、`-` 开头或邮箱名、子域名含 `www.` 时，核对完整的 `mailto:` 目标。网址参数中的邮箱须保留在网址内。路径、SSH 地址和带作用域的包名（如 `@types/node@24.x`）中的片段不得单独成链。单独的 `www.` 和含占位符或通配主机名的模板应显示为普通文本。
- 包版本的纯文本断言覆盖 `npm@11`、`astro@7.2.0` 这类数字版本。独立的 `react@18.x` 等通配版本可能被识别为邮箱，不在这项保证范围内。
- 隔离构建检查单页 Markdown 和 `llms-full.txt` 中的资源顺序、自动链接及零课时，并确认 HTML 卡片用课时标签展示 `0`。
- 链接校验测试在隔离构建中删除或改写链接、把 `<a>` 换成保留原属性的 `<div>`，确认校验器会报错。
- 运行 `pnpm run test:e2e --grep "a single book|resource links open"` 可单独检查书卡封面和标题，并逐个点击[固定栏目样例](../tests/fixtures/pages.mjs)中的书籍和课程链接，核对新标签页的地址。外部请求由本地响应替代。
- [测试工作区](../tests/helpers/project.mjs)的 `copyApplication` 供固定测试站与 Hugo 对照中的 Astro 站共用。复制应用代码时排除个人配置和内容集合，两站分别准备资源。固定测试站使用[固定配置](../tests/fixtures/site.ts)和[栏目样本](../tests/fixtures/pages.mjs)，在 `.reference/` 中生成独立站点。复制公共静态资源时排除两种生成图片。[构建测试](../tests/integration/build.test.mjs)另写入测试文章，验证预约边界、草稿、封面冲突、SEO 和正文渲染。[分页测试](../tests/integration/pagination.test.mjs)用 51 篇文章逐页核对列表，并检查全站、博客和标签 RSS 的最新 50 条。通过篡改产物确认校验器会拒绝错误输出。
- [交互测试](../tests/e2e/site.spec.ts)以[固定中文文章](../tests/fixtures/reading-example.md)验证目录、表格、剪贴板、搜索、键盘、无脚本、短横屏和断点。固定站与真实 `dist/` 在 10 个宽度检查首页标题、品牌与导航是否重叠、导航文案与目标地址、手机菜单开合。真实站还会对照发布清单核查博客分页和所有公开详情。先从 `/blog/` 下的地址中排除清单里的详情，避免将 `page/42` 这样的文章 slug 当成列表分页。
- axe 自动检查固定站的首页、文章和 404。人工复核键盘顺序、焦点可见性、读屏标签和 200% 缩放，尤其留意 320px、568×320、640/641px 和 1279/1280px。目标是 WCAG 2.2 AA，自动扫描无法覆盖所有要求。
- 固定首页与文章在本机浏览器中检查加载期布局偏移不超过 0.1，资源解码后体积小于 512 KiB（不含主文档）。真实读者体验需另看现场第 75 百分位，目标为 LCP ≤ 2.5 秒、INP ≤ 200 毫秒、CLS ≤ 0.1。无现场数据时只报告实验结果。

## 常见问题

| 现象 | 处理 |
|---|---|
| 缺少 `.astro/publication.json` | 使用 `pnpm run build` 重新创建对应的 `dist/` 和清单，不能只运行 `astro build` |
| `mismatch`、正文或域名校验失败 | 根据报错的首个文件核对源文、slug、图片归属、构建环境与发布时间。修复后重新构建，避免手工编辑生成文件 |
| `Unexpected resource links` | 检查卡片是否使用 `<a data-resource-link href="…">`，并对照栏目配置核对链接数量、顺序和地址。外部文件能否打开需另行确认 |
| 原图已替换，预览未更新 | 检查扩展名、实际修改时间、路径大小写及控制台。开发服务监听原图，生产图片命令不会改动开发缓存 |
| 真实首页出现 `wrapped wordmark` 或 `brand overlaps menu` | 查看失败步骤中的视口宽度，检查站名和导航是否放得下。固定测试站使用独立配置，可能仍然通过 |
| 浏览器无法启动或截图偏差很大 | 检查 Chrome 通道、系统字体、视口和版本。按[截图流程](visual-acceptance.md)查差异，保留原基准 |
| 开发页异常重新加载 | 保持 `pnpm run dev` 运行，逐个执行检查、构建与清理。开发缓存时间应保持不变，草稿详情和两种图片仍可访问。编辑正文或原图时页面应正常更新 |

失败时优先保留首次失败的命令、输入、报错和差异文件。`test-results/`、`.reference/`、`.astro/` 和 `dist/` 属于本地产物。清理前先确认没有正在使用它们的任务。
