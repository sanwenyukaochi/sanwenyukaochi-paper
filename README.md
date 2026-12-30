# sanwenyukaochi-paper

sanwenyukaochi 的个人技术博客，记录 Java、Spring Boot 和软件架构实践。Astro 7 将 TypeScript、Markdown 和原生 CSS 构建为静态站点，Netlify 发布 `dist/`。主题改编自 [SivaLabs Hugo](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)，日常开发无需 Hugo。

## 本地启动

在项目根目录使用 Node.js 24 和 [pnpm](https://pnpm.io/installation)。pnpm 版本由 `package.json` 的 `packageManager` 指定。初次使用或切换锁文件后执行 `pnpm install --frozen-lockfile`，安装前先停掉使用同一份 `node_modules/` 的进程。

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

打开[本地首页](http://localhost:4321/)，端口以终端输出为准。开发模式可访问未发布的详情和图片，只在本机使用。站名、头像、社交链接与导航在 [src/config/site.ts](src/config/site.ts)。

直接依赖使用 `latest`，日常安装按 `pnpm-lock.yaml` 复现版本。要刷新依赖，请运行 `pnpm update`，再运行 `pnpm run verify`，检查锁文件差异后一起提交。

## 写第一篇文章

保持开发服务运行，在另一个终端执行以下命令。

```sh
pnpm run post:new "Spring Boot Auto Configuration"
```

打开终端打印的文件，补充摘要和正文。脚本会写入 `slug: spring-boot-auto-configuration`，可直接[预览文章](http://localhost:4321/blog/spring-boot-auto-configuration/)。同名草稿不会被覆盖。

**草稿和专属原图默认只留本机，请单独备份。** 发布时按[写作手册](docs/content-authoring.md)移动文章和配图、修改图片路径并去掉草稿标记。只有 `release/` 中已到 UTC 发布时间的文章才会公开。提交到公开仓库的预约稿可能提前被人读到。

## 提交前检查

```sh
pnpm run verify
```

依次运行 `pnpm run check`、`pnpm test`、`pnpm run build`。构建自动校验发布清单和实际文件。改动站名、导航、路由或界面后，接着运行 `pnpm run test:e2e`。它会同时检查实际站点和固定测试站。视觉差异的核对步骤见[测试手册](docs/testing.md)。

| 任务 | 命令 |
|---|---|
| 仅检查类型、代码和格式 | `pnpm run check` |
| 统一格式，跳过 Markdown 和截图 | `pnpm run format` |
| 单独生成公开图片 | `pnpm run images:optimize` |
| 构建或查看静态站 | `pnpm run build`，然后 `pnpm run preview` |
| 按上次构建的时间和清单复查 | `pnpm run check:dist` |
| 清理未被服务占用的产物 | `pnpm run clean` |

开发服务运行时，可以在另一个终端验证和构建。`pnpm run clean` 会保留开发中的 `.astro/`，检测到预览进程时还会保留 `dist/`。

## 代码入口

站点配置在 [src/config/site.ts](src/config/site.ts)，原文在 [src/content/](src/content/)。修改发布条件、内容模型、路径或文本输出时先看 [src/lib/](src/lib/)。Astro 接口集中在 [src/adapters/](src/adapters/)，构建与校验入口见[架构说明](docs/architecture.md#代码分工)。[测试手册](docs/testing.md)说明如何单独验证规则、隔离构建和真实页面。

## 维护手册

| 目标 | 入口 |
|---|---|
| 发文、管理图片或添加栏目 | [写作与发布](docs/content-authoring.md) · [维护书单和课程](docs/content-authoring.md#栏目与培训) |
| 修改内容规则、页面或订阅 | [架构与公开输出](docs/architecture.md) |
| 编写和审查代码 | [编码与审查](docs/coding-standards.md) · [AI 协作约定](AGENTS.md) |
| 选择测试、排查失败或对照 Hugo | [测试手册](docs/testing.md) · [视觉验收](docs/visual-acceptance.md) |
| 配置正式域名、定时发布与回滚 | [部署手册](docs/deployment.md) |
| 核对旧链接和主题来源 | [迁移记录](docs/migration.md) · [LICENSE](LICENSE) · [NOTICE](NOTICE) |
