# Hugo 迁移记录

## 版本与边界

原始迁移提交为 4104dec。与前一提交 d642839 对比，public 下新增 253 项，包括 251 个图片源文件、1 个 MP3 和 1 个重定向文件。此前已有的站点图标、两张原创 PNG 和三篇原创文章均保留。旧路径中 145 篇署名 Siva 的非草稿文章不再参加本站发布。

参考主题取自 [sivalabs-hugo 固定版本](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)，保留 LICENSE 和 NOTICE。样式、图标和浏览器交互基于该主题改编，页面、集合与静态输出使用 Astro 实现。

## 迁移前后

| 迁移前 | 当前 |
|---|---|
| Hugo 导入脚本、清单、generated 文章和栏目 | 直接读取 Astro 内容集合 |
| 参考作者专属 301 规则 | 移除迁移规则，保留 Videos 别名 |
| public/raw-images | raw-images，避免分发源图 |
| 已跟踪的示例草稿 | tests/fixtures/example-draft.md |
| slug 同时充当内容 ID | 文件路径保留目录，公开 URL 独立计算 |
| 默认回退到 GitHub Pages 地址 | SITE_URL、Netlify URL、本地开发地址 |
| 每周定时构建 | 每日 UTC 检查上线索引与到期文章的差集 |

## 再次获取对照

执行 npm run test:parity 可自动获取固定源码和生成样本。缓存目录 .reference/ 已被 Git 忽略，不会进入部署。原迁移文件也可通过 git show 4104dec:<原路径> 查看。不要把参考数据复制到 release 或 public 中。

## 保留链接

- /blog/agile-user-story-for-junior-developers/
- /blog/hexagonal-architecture-order-service-module-boundary/
- /blog/redis-stack-cluster-docker-compose/

日期以 frontmatter 为准。六边形架构文章文件名为 2026-08-07，原发布字段是 2026-05-04，保留原值。Redis 文章没有 image，列表沿用参考主题的空封面。
