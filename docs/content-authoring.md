# 写作与发布

## 从草稿到公开文章

1. 按 [README](../README.md#写第一篇文章) 新建草稿，或直接在 `src/content/blog/draft/` 写 Markdown。脚本用 UTC 日期和标题生成文件名，遇到同名文件会停止。
2. 在 `npm run dev` 中打开 `/blog/<slug>/`。仅详情页允许预览未发布条目，首页、列表、相关推荐、RSS 和 Markdown 输出只取公开内容。
3. 发布前填好 `description`，固定 `slug`，按[图片管理](#图片管理)移动原图并修改引用。将文章移到 `src/content/blog/release/`，删除 `draft` 字段或设置为 `false`。
4. 执行[提交前检查](../README.md#提交前检查)，用 `npm run preview` 查看构建结果。通过 `git status --short` 确认文章和原图都将提交。

只有 `release/` 下、未标记为草稿且 `date` 已到的博客文章才会公开。路径中名为 `draft` 的子目录也会被排除。`draft: false` 无法让草稿目录里的文章上线。

`src/content/blog/draft/` 和 `raw-images/blog/draft/` 中的新文件默认被 Git 忽略。请单独备份，避免强制添加。已跟踪的文件仍会被 Git 记录。

## 文章头部

将下面的 YAML 放在 Markdown 文件开头，正文写在第二个 `---` 之后。

```yaml
---
title: "深入理解 Spring Boot 自动配置"
description: "从一个示例追踪自动配置的生效条件。"
date: 2026-12-16
updated: 2026-12-17T00:00:00Z
slug: spring-boot-auto-configuration
author: sanwenyukaochi
lang: zh-CN
draft: true
toc: true
tags: [Java, Spring Boot]
categories: [Tutorials]
---
```

- `title`、`description`、`date` 必填。`draft: true` 时摘要可以是空字符串。`author` 默认取自[站点配置](../src/config.ts)。
- `date` 决定发布时间和排序，`updated` 记录修订时间。纯日期按当天 00:00 UTC 处理，无时区的时间也按 UTC 处理。`2026-12-16T08:00:00+08:00` 与 `2026-12-16T00:00:00Z` 表示同一时刻。未来文章需要到期后重新构建，见[预约发布](deployment.md#预约发布)。
- `slug` 可以包含字母、数字、连字符、下划线和分层的 `/`。省略时取文件名，去掉 `.md` 和开头的 `YYYY-MM-DD-`。`index.md` 使用父目录名。文章改名时保留原有公开路径。
- 首发在其他站点的文章可填写 `canonical: https://example.org/original/`。HTML 和 Markdown 会标明原文地址，本地页面、订阅和索引仍使用本站地址。本站首发的文章直接省略这个字段。
- `lang` 可选 `en` 或 `zh-CN`，省略时按标题和正文是否含汉字判断。`toc` 对博客默认开启，只列二级标题。
- `tags` 和 `categories` 使用字符串数组。同一篇文章内分别去重，忽略首尾空格和大小写，保留首次出现的写法和顺序。例如 `[Java, Spring Boot, java]` 会显示为 `Java` 和 `Spring Boot`。

## 图片管理

只在 `raw-images/` 保存原图。`public/images/` 与 `public/preview-images/` 由脚本管理，失去对应原图的 WebP、GIF 和 SVG 会被清理。

| 阶段 | 原图 | 文章中的 `image` 或正文路径 |
|---|---|---|
| 本地草稿 | `raw-images/blog/draft/demo.png` | `/images/blog/draft/demo.webp` |
| 公开文章 | `raw-images/blog/release/demo.png` | `/images/blog/release/demo.webp` |

封面写作 `image: /images/blog/release/demo.webp`。列表会自动使用 `/preview-images/blog/release/demo.webp`，详情与社交卡片使用完整图。正文使用 `![图片说明](/images/blog/release/demo.webp)`。

- `npm run dev` 启动时生成草稿图和公开图。草稿图缓存在 `.astro/`，文章中仍使用表格中的路径。新增、移动或删除草稿原图后，执行 `npm run images:optimize -- --drafts` 更新缓存。
- `npm run images:optimize` 和 `npm run build` 只处理公开图，保留正在预览的草稿图。草稿图不会进入 `dist/`，仅能在开发服务中预览。
- JPG、JPEG、PNG、WebP 自动纠正方向，输出完整 WebP（质量 82）和居中裁切的 600 × 340 预览图（质量 80）。GIF、SVG 原样复制。脚本按修改时间跳过已有结果，输出路径忽略大小写后不能重名。

**预约时间只控制文章。** 公开目录下的图片即使没有文章引用，也会随构建发布。需保密的素材请留在草稿目录，准备公开后再移动并提交。

## Markdown 扩展

支持围栏代码、表格、普通引用和提示框。悬停代码块或用键盘聚焦可显示复制按钮，剪贴板功能需要 HTTPS 或 localhost。迁入旧文章时，请将 Hugo 短代码改为 Markdown 或原生 HTML。

```markdown
> [!TIP]
> 提示正文可使用 **Markdown**。

> [!WARNING] 开始之前
> 请先备份数据。

> [!BOX-TIP]
> 这是带图标的绿色提示框。
```

普通提示支持 `NOTE`、`INFO`、`TIP`、`IMPORTANT`、`WARNING` 和 `CAUTION`。标记同行的文字作为标题，下一行开始写正文。原主题的四种图标框写作 `BOX-INFO`、`BOX-TIP`、`BOX-WARNING` 和 `BOX-IMPORTANT`。

音频和 YouTube 播放列表使用原生 HTML。只嵌入可信资源，放入 `public/audio/` 的文件会公开。

```html
<figure class="audio">
  <figcaption>课程录音</figcaption>
  <audio controls preload="metadata" src="/audio/lesson.mp3"></audio>
</figure>
<iframe title="课程播放列表" loading="lazy" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLAYLIST_ID" allowfullscreen></iframe>
```

## 栏目与培训

编辑 [src/content/pages/](../src/content/pages/) 下的 Markdown。普通页面默认在根路径使用文件名。`template` 可选 `page`、`about`、`books`、`courses`、`support`。About 的正文单独维护。Videos 保留 `slug: blog/videos`。

书籍和课程分别使用 `books` 和 `courses` 数组。每项必填 `title` 和 `url`，可选 `image`、`description` 和 `lessons`。没有正文和资源时，书籍与课程页会显示空状态。

```yaml
title: Courses
template: courses
courses:
  - title: "Example course"
    url: "https://example.org/course"
    lessons: "12 lessons"
    description: "An example for authors."
```

公开栏目汇总在 `/pages/`。About 默认使用站点头像，需要单独设置时可在页面头部填写 `profile.image` 和 `profile.alt`。联系方式与隐私说明分别维护在 [contact.md](../src/content/pages/contact.md) 和 [privacy.md](../src/content/pages/privacy.md)。

培训放在 [src/content/trainings/](../src/content/trainings/)，需要标题和日期，路径为 `/trainings/<slug>/`。仓库中的培训示例标记为草稿，仅供本地预览。首篇培训正式发布后自动生成 `/trainings/` 和 `/trainings/rss.xml`。
