# sanwenyukaochi-paper

sanwenyukaochi 的个人技术博客，记录 Java、Spring Boot 和软件架构实践。站点使用 Astro 7、TypeScript、Markdown 和原生 CSS，构建为静态文件，由 Netlify 发布。

## 本地启动

使用 Node.js 24 和 npm 11，在仓库根目录执行以下命令。日常开发无需 Hugo。

```sh
npm ci
npm run dev
```

打开 [本地首页](http://localhost:4321/)，端口以终端输出为准。开发服务器可以预览未发布的内容，请仅在本机使用。

[栏目索引](http://localhost:4321/pages/)汇总所有公开栏目。订阅全站更新使用 `/rss.xml`，只看博客文章使用 `/blog/rss.xml`。完整地址见[公开输出](docs/architecture.md#公开输出)。

## 写第一篇文章

在另一个终端的仓库根目录执行以下命令，脚本会打印新建的草稿路径。

```sh
npm run post:new -- "深入理解 Spring Boot 自动配置"
```

在生成的 Markdown 文件头部添加 `slug: spring-boot-auto-configuration`，保存后打开[文章详情页](http://localhost:4321/blog/spring-boot-auto-configuration/)预览。草稿不会出现在首页或订阅里。

**Git 默认忽略本地草稿和草稿专属图片，请单独备份。** 准备公开时，按[写作与发布](docs/content-authoring.md)补齐摘要、移动文章和图片、移除草稿标记。发布日期按 UTC 计算。

## 提交前检查

```sh
npm run check
npm test
npm run build
```

`check` 包含 Astro 类型检查、ESLint 和 Prettier。`npm test` 验证发布规则并在临时目录做一次隔离构建。`build` 优化图片、生成 `dist/`，随后自动执行 `check:dist`，检查站内链接、锚点、图片引用、XML 和文章可见性。

可以保持 `npm run dev` 运行，在另一个终端执行检查、测试和构建。构建会保留本地草稿预览。新建文章、修改源码或格式化实际发生变化的文件时，开发页仍会正常刷新。

| 要做的事 | 命令 |
|---|---|
| 查看刚构建的站点 | `npm run preview` |
| 格式化代码，保留 Markdown 原文 | `npm run format` |
| 仅检查代码或格式 | `npm run lint` 或 `npm run format:check` |
| 单独生成图片，默认排除草稿 | `npm run images:optimize` |
| 重新检查已有的 `dist/` | `npm run check:dist` |
| 验证页面交互与个人站截图 | 构建后依次执行 `npm run test:e2e`、`npm run test:visual` |
| 对照固定版本的 Hugo 主题和订阅 | `npm run test:parity`，需额外环境，见[视觉验收](docs/visual-acceptance.md) |
| 清理未占用的 `dist/` 和 `.astro/` | `npm run clean` |

`clean` 检测到开发服务正在运行时保留 `.astro/`，检测到预览服务正在运行时同时保留 `dist/` 和 `.astro/`。需要清空两个目录时，先停止这两个服务。

## 维护手册

| 任务 | 从这里开始 |
|---|---|
| 写文章、制作封面、维护栏目 | [写作与发布](docs/content-authoring.md) · [图片管理](docs/content-authoring.md#图片管理) |
| 修改个人信息、导航和页面 | [站点配置](src/config.ts) · [架构与功能](docs/architecture.md) · [编码与审查](docs/coding-standards.md) |
| 配置域名、评论和定时构建 | [Netlify 部署与预约发布](docs/deployment.md) |
| 比较页面、维护截图基准 | [视觉验收](docs/visual-acceptance.md) · [本地验收记录](docs/acceptance-report.md) |
| 查阅主题来源和旧链接 | [Hugo 迁移记录](docs/migration.md) |

主题改编自 [SivaLabs](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)，采用 Apache-2.0 许可。详见 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。
