# 功能对照

参考 [固定提交](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32)。功能验收覆盖模板与写作能力。只有三篇原创文章上线，栏目数据和第三方账号不会继承参考作者。

| 范围 | Astro 实现 | 差异或条件 |
|---|---|---|
| 页眉、页脚 | 品牌、8 个文字导航、AI 菜单、RSS、咖啡杯、搜索、社交图标 | 当前仅配置 GitHub。长站名使用平板两行布局 |
| 首页 | 作者介绍、头像、最近 12 篇、最近 5 篇侧栏、分类与标签云 | 有几篇显示几篇 |
| 博客与分类 | 每页 12 条，首尾页、上下页、分类与标签索引及明细 | 分类与标签按英文名称排序 |
| 文章 | 返回、日期、完整封面、二级目录、正文、标签、分享、相关推荐和侧栏 | 分类匹配每项 100 分，同 UTC 年 10 分，最多 3 篇。仅比较博客文章 |
| 代码与媒体 | Shiki Monokai、剪贴板、Markdown 提示、原生 audio 与 YouTube iframe | 不解析 Hugo 短代码，见写作手册 |
| Tutorials | 本人的 Redis 教程入口 | 直接编辑 Markdown |
| Books、Courses | 独立网格与课程节数 | 暂无个人数据时显示空状态 |
| Projects、Conferences | 普通 Markdown 页 | 项目页指向本仓库，会议暂无记录 |
| About、Support | 个人头像、简介、社交链接、可选赞助按钮 | 未配置收款地址，不展示支付按钮 |
| Videos | /blog/videos/ 和 /videos/ 别名 | 独立页面，暂无视频 |
| 培训 | /trainings/<slug>/ | 示例仅本地预览 |
| 搜索 | Google site: 加正式主机名与关键词 | 检查请求地址，结果依赖 Google 收录 |
| 分发 | 主 RSS、博客 RSS、分类和标签明细 RSS、Sitemap、robots | 主 RSS 提供最近 50 篇博客，站点地图使用 /sitemap-index.xml |
| 机器访问 | /llms.txt、/llms-full.txt、页面同路径 .md、AI 菜单及 head 替代链接 | 不包含未发布内容 |
| SEO | Canonical、Open Graph、Twitter Card、BlogPosting、Person、语言标记 | JSON-LD 为增强功能 |
| 评论与统计 | Disqus 和 Google Analytics | 仅正式环境且配置有效时加载 |
| 发布 | Astro 静态构建、Netlify、UTC 到期检查 | 日常流程不依赖 Hugo |

## 快速定位

- 样式与图标在 src/styles/global.css、src/components/common/icons.json。
- 文章、标签、栏目与分页共用 src/pages/[...page].astro 的静态路径入口。展示分别由 PostLayout、PageLayout、Listing 处理。
- 站内交互由 src/components/common/navigation.js、search.js 和 src/components/content/copy.js 负责。
- 文章属性、网址、日期与输出分别见 src/content.config.ts、src/lib/paths.ts、publication.ts 和 feeds.ts。
