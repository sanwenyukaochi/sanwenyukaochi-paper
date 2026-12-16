# sanwenyukaochi-paper

个人技术博客。Astro 7、TypeScript、Markdown 和原生 CSS，使用 Node.js 24 与 npm 11。Netlify 发布静态目录 `dist/`。日常写作、检查、构建均无需 Hugo。

## 从这里开始

```sh
npm ci
npm run dev
```

浏览器打开 http://localhost:4321/ 。本地开发可通过文章 URL 预览草稿。不要将开发服务器暴露到公网。

```sh
npm run post:new -- "深入理解 Spring Boot 自动配置"
```

脚本在 `src/content/blog/draft/` 创建 Markdown。填写摘要，建议添加稳定的英文 slug。发布时移动到 `release/`，移除草稿标记或改为 false。**本地草稿和专属图片默认不进 Git，请单独备份。** 全部日期按 UTC 处理。

## 常用命令

| 命令 | 用途 |
|---|---|
| `npm run images:optimize` | 从 raw-images 生成完整图片和预览图 |
| `npm run format` | 格式化代码，不改正文 |
| `npm run check` | Astro 类型检查、ESLint、Prettier |
| `npm test` | 发布规则、Markdown、图片及独立构建测试 |
| `npm run build` | 优化图片、生成静态站、检查产物 |
| `npm run check:dist` | 单独检查链接、锚点、图片、XML、文章可见性 |
| `npm run preview` | 本地查看构建结果 |
| `npm run test:e2e` | 构建后运行 Playwright 交互检查 |
| `npm run test:visual` | 与已验收的个人站基准对比 |
| `npm run test:parity` | 独立生成 Astro 和固定版本 Hugo 对照站，首跑需要联网 |
| `npm run clean` | 清除 dist 和 .astro |

## 维护手册

- [视觉验收标准与操作](docs/visual-acceptance.md) · [本次验收报告](docs/acceptance-report.md)
- [写作和发布](docs/content-authoring.md) · [图片管理](docs/image-management.md)
- [架构](docs/architecture.md) · [编码规范](docs/coding-standards.md)
- [功能对照](docs/feature-parity.md) · [迁移记录](docs/migration.md)
- [Netlify、域名与定时发布](docs/deployment.md)

## 来源

主题改编自 [SivaLabs](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)。见 [LICENSE](LICENSE) 和 [NOTICE](NOTICE)。参考内容只用于本地对照。
