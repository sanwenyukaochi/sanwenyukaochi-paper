# AGENTS.md

先读 [README](README.md)、[架构](docs/architecture.md) 与[编码规范](docs/coding-standards.md)。这是 sanwenyukaochi 的 Astro 7 静态博客。保留原始文章、原图、公开地址、LICENSE 和 NOTICE。Hugo 只用于主题对照，禁止引入生产构建或提交生成的 Hugo 内容。

## 工作约定

- 开始前检查 Git 状态，保留已有修改和正在运行的服务。未明确授权时不提交、推送、部署、修改远程设置或调用构建钩子。不要记录真实集成 ID 或密钥。
- 使用 Node 24、`package.json` 指定的 pnpm 和 `pnpm-lock.yaml`。在新工作区执行 `pnpm install --frozen-lockfile`，避免覆盖开发服务正在使用的依赖。保留现有 pnpm 脚本名，迁移脚本时同步检查 CI、测试和文档入口。
- 标识符用英文，维护文档用中文。先复现缺陷并补回归测试。按变化原因划分职责，避免仅转发调用的模块、重复的业务规则和无实际用途的抽象。

## 依赖边界

- `src/config/site.ts` 定义身份、导航和站点参数。`src/config/environment.ts` 从传入的配置解析站点根地址。`src/content.config.ts` 加载集合，与命令行共用 `src/lib/content/schema.ts`。文件 ID、公开 slug 和原文 canonical 各有用途。
- `src/lib/` 存放纯规则。publication 管时间与图片归属，content 管模型、索引、语言、摘要和推荐，routing 管路径与分页，output 管 Markdown 和 LLMS。通过参数传入时间与环境。`src/lib/` 与 `src/config/` 都使用静态导入，类型依赖用 `import type`。禁止依赖 Node、Astro、适配器、脚本、样式或展示组件，也不要直接读取进程环境。
- `src/adapters/` 对接 Astro 集合、运行模式、RSS 和 HTTP 响应。页面决定栏目和分类的展示文案。布局与组件按需声明参数，复用子组件已有的类型。脚本直接调用领域规则。
- `scripts/` 按 authoring、images、build、validation、deployment 分工。构建计划描述预期产物，验证器独立读取实际文件。Netlify 只发布 `dist/`。

## 发布与隐私

- 单次构建使用同一 UTC 截止时刻。仅 `src/content/blog/release/` 中到期且未标记草稿的博客可以公开。列表、分类、推荐、订阅、站点地图和文本输出排除未发布内容。
- `src/content/blog/draft/` 和 `raw-images/blog/draft/` 仅供本机使用。测试不读取、复制或提交私人草稿。`.reference/` 为本机私有工作区。
- 原图放在 `raw-images/`。文章专属图跟随完整 slug。冲突检测包含未到期文章和旧封面。共享图片文件名不参与归属判断。专属封面路径解码失败时报告文章文件并停止，确认唯一归属后才能写入 `public/images/` 与 `public/preview-images/`。开发预览使用 `.astro/` 下的独立缓存。

## 验收

- 执行 `pnpm run verify` 与 `git diff --check`，复核新增文件。按[测试手册](docs/testing.md)使用 `copyApplication` 准备隔离测试站。根据发布清单区分详情和分页，保留多级 slug。
- 主题变更先运行 `pnpm run test:parity`。改动站名、导航、路由或界面后，依次运行 `pnpm run test:e2e`、`pnpm run test:fixtures`、`pnpm run test:visual`，覆盖实际构建和固定样例。
- 遵守[视觉验收](docs/visual-acceptance.md)约定，不自动覆盖基准。报告执行结果、跳过的检查和剩余风险。
