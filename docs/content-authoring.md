# 写作与发布

## 新建、预览、发布

1. 执行 `npm run post:new -- "深入理解 Spring Boot 自动配置"`，或在 `src/content/blog/draft/` 手写 Markdown。同名文件不会被覆盖。
2. 启动 `npm run dev`。通过 `/blog/<slug>/` 直接预览。未设置 slug 时使用文件名，去除日期前缀和 .md。预览不会把草稿加入订阅、列表或全文输出。
3. 补全摘要，选择固定 slug。将专属图片移到 `raw-images/blog/release/` 并更新引用。将文章移动到 `src/content/blog/release/`，设置 `draft: false` 或删除这一行。
4. 运行 `npm run check`、`npm test`、`npm run build`、`npm run preview`。检查文章详情、封面、标签及 RSS。发布后的文件改名应保留 slug。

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

必填 title、description、date。自动生成的草稿允许暂时留空摘要。lang 可选 en 或 zh-CN，缺省时按标题和正文是否含汉字识别。toc 对文章默认开启，只列二级标题。image 为可选完整图片路径。URL 片段允许字母、数字、连字符、下划线，允许用斜杠分层。

| 位置 | draft | 日期 | 公开 |
|---|---|---|---|
| draft | 任意 | 任意 | 否 |
| release | true | 任意 | 否 |
| release | false 或省略 | 未来 | 否 |
| release | false 或省略 | 已到 | 是 |

纯日期指当日 00:00 UTC。无时区时间也按 UTC 解释。带时区的时间保留同一瞬间，例如 08:00+08:00 与 00:00Z 相同。静态站只有重新构建后才更新。Git 忽略仅保护新文件，提交前检查 git status，勿强制添加草稿。

## Markdown 扩展

支持围栏代码、表格、普通引用和提示框。代码块悬停或键盘聚焦可复制，需要 HTTPS 或 localhost 的剪贴板权限。

```markdown
> [!TIP]
> 提示正文可使用 **Markdown**。
```

提示类型支持 NOTE、INFO、TIP、IMPORTANT、WARNING、CAUTION。音频和 YouTube 播放列表直接使用 HTML。请只嵌入可信资源，音频放在 public/audio/，这里的文件均会公开。

```html
<figure class="audio">
  <figcaption>课程录音</figcaption>
  <audio controls preload="metadata" src="/audio/lesson.mp3"></audio>
</figure>
<iframe title="课程播放列表" loading="lazy" src="https://www.youtube-nocookie.com/embed/videoseries?list=PLAYLIST_ID" allowfullscreen></iframe>
```

## 栏目

编辑 src/content/pages/ 下的 Markdown。普通页面默认使用文件名作为根路径，Videos 保留 slug 为 blog/videos。template 可选 page、about、books、courses、support。无正文和资源时显示空状态。书籍和课程在 frontmatter 分别使用 books、courses 数组。例如：

```yaml
title: Courses
template: courses
courses:
  - title: "Example course"
    url: "https://example.org/course"
    lessons: "12 lessons"
    description: "An example for authors."
```

可选 image 参数。培训在 src/content/trainings/，地址为 /trainings/<slug>/，需要日期。示例文件标记为 draft，不会发布。个人信息和外部账号在 src/config.ts，空账号不显示。About 正文可单独编辑。
