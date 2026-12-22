# Hugo 迁移记录

## 来源与清理范围

主题改编自 [SivaLabs Hugo](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)。保留主题的页面结构、样式、图标和交互，在 Astro 中实现内容集合、页面、订阅和静态输出。来源与许可见 [NOTICE](../NOTICE) 和 [LICENSE](../LICENSE)。

- `4104dec` 相比 `d642839` 在 `public/` 新增 253 个文件，包括 251 张图片、1 个 MP3 和 1 个重定向文件。导入的 148 篇博客中有 145 篇非草稿。
- `d38ebde` 清理了导入内容、参考作者的重定向规则和导入脚本。站点保留个人文章、教程入口、站点图标和两张原创 PNG。固定版本的参考内容只用于[同内容对照](visual-acceptance.md)。
- 原图从 `public/raw-images/` 移至 [raw-images/](../raw-images/)。原有的[示例草稿](../tests/fixtures/example-draft.md)用于隔离构建测试。日常内容按[写作手册](content-authoring.md)维护。

查找历史文件可用 `git show 4104dec:<原路径>`。现有功能与对应代码见[架构与功能](architecture.md)。

## 保留链接

| 内容 | 公开路径 |
|---|---|
| 敏捷开发与用户故事 | `/blog/agile-user-story-for-junior-developers/` |
| 六边形架构 | `/blog/hexagonal-architecture-order-service-module-boundary/` |
| Redis 部署教程 | `/blog/redis-stack-cluster-docker-compose/` |
| Videos | `/videos/` 跳转至 `/blog/videos/` |
| About | `/about-me/`、`/blog/about-me/` 跳转至 `/about/` |
| Projects、Tutorials | `/blog/projects/`、`/blog/tutorials/` 跳转至对应的根栏目 |
| 联系与隐私 | `/contact-me/`、`/privacy_policy/` 跳转至 `/blog/contact-me/`、`/blog/privacy_policy/` |
| 列表第一页 | 列表后的 `page/1/` 跳转至列表首页，适用于博客、栏目、培训、分类和标签 |

六边形架构文章的文件名日期是 `2026-08-07`，原始发布日期为 `2026-05-04`。排序使用文章头部的 `date`。Redis 文章没有 `image` 字段，列表保留空封面。
