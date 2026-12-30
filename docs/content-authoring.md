# 写作与发布

## 从草稿到公开文章

1. 按 [README](../README.md#写第一篇文章) 新建草稿，或直接在 `src/content/blog/draft/` 写 Markdown。脚本用 UTC 日期和标题生成文件名，自动填写小写的 `slug`。保留中文，分隔符转为连字符。遇到同名文件会停止。
2. 在 `pnpm run dev` 中打开 `/blog/<slug>/`。仅详情页允许预览未发布条目，首页、列表、相关推荐、RSS 和 Markdown 输出只取公开内容。
3. 发布前填好 `description`，固定 `slug`，按[图片管理](#图片管理)移动原图并修改引用。将文章移到 `src/content/blog/release/`，删除 `draft` 字段或设置为 `false`。
4. 执行[提交前检查](../README.md#提交前检查)，用 `pnpm run preview` 查看构建结果。通过 `git status --short` 确认文章和原图都将提交。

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

- `title`、`description`、`date` 必填。`draft: true` 时摘要可以是空字符串。`author` 默认取自[站点配置](../src/config/site.ts)。
- `date` 决定发布时间和排序，`updated` 记录修订时间。纯日期按当天 00:00 UTC 处理，无时区的时间也按 UTC 处理。`2026-12-16T08:00:00+08:00` 与 `2026-12-16T00:00:00Z` 表示同一时刻。未来文章需要到期后重新构建，见[预约发布](deployment.md#预约发布)。
- `slug` 可以包含字母、数字、连字符、下划线和分层的 `/`。省略时取文件名，去掉 `.md` 和开头的 `YYYY-MM-DD-`。`index.md` 使用父目录名。文章改名时保留原有公开路径。未公开的稿件可以暂时使用带空格的文件名。生成详情地址前需补上合法的 `slug` 或重命名文件，开发预览也需要合法地址。
- 首发在其他站点的文章可填写 `canonical: https://example.org/original/`。HTML 和 Markdown 会标明原文地址，本地页面、订阅和索引仍使用本站地址。本站首发的文章直接省略这个字段。
- `lang` 可选 `en` 或 `zh-CN`，省略时按标题和正文是否含汉字判断。`toc` 对博客默认开启，只列二级标题。
- `tags` 和 `categories` 使用字符串数组。同一篇文章内分别去重，忽略首尾空格和大小写，保留首次出现的写法和顺序。例如 `[Java, Spring Boot, java]` 会显示为 `Java` 和 `Spring Boot`。

## 图片管理

只在 `raw-images/` 保存原图。`public/images/` 与 `public/preview-images/` 由脚本管理，失去对应原图的 WebP、GIF 和 SVG 会被清理。

| 用途 | 原图 | `image` 或正文路径 |
|---|---|---|
| 本地草稿 | `raw-images/blog/draft/demo/cover.png` | `/images/blog/draft/demo/cover.webp` |
| 已发布或预约，`slug: demo` | `raw-images/blog/release/demo/cover.png` | `/images/blog/release/demo/cover.webp` |
| 全站共享 | `raw-images/common/logo.png` | `/images/common/logo.webp` |
| 书籍封面 | `raw-images/books/example.png` | `/images/books/example.webp` |
| 课程封面 | `raw-images/courses/example.svg` | `/images/courses/example.svg` |

封面使用 `image: /images/blog/release/demo/cover.webp`，列表自动切换到 `/preview-images/`，正文用 `![图片说明](/images/blog/release/demo/cover.webp)`。

- 专属原图直接放在 `release/<slug>/` 下。多级 slug 使用相同层级的目录。只有归属文章已公开，才生成大图和预览图。共享素材放在 `common/`，博客目录外的通用素材默认公开。
- 旧封面可以直接放在 `release/` 下，文件名可用 slug 或 Markdown 文件名，例如 `demo.png`、`2026-01-01-demo.png`。如果一个文件同时匹配多篇文章，即使其中一篇还在预约中，图片命令和构建都会报 `Ambiguous image owner`。把图片移入对应文章的 `<slug>/` 目录，更新 `image` 和正文链接后再构建。
- 检查封面归属时，同站图片链接会去掉查询参数和片段，解码路径并统一大小写和 Unicode 表示。例如 `demo.webp?v=2` 和 `%64emo.webp#cover` 指向同一张图。未发布文章的显式封面引用也参与冲突检查。
- 文件名含 `%` 时，在 URL 中写成 `%25`。例如 `100%.png` 对应 `100%25.webp`。归属检查跳过无关的共享图片文件名。若文章专属封面路径无法解码，图片处理和构建会在写入前停止。按 `Invalid cover URL` 后面的文章路径检查 `image` 字段。公开页面上的共享图片仍须通过链接检查。
- `pnpm run dev` 启动时生成本机预览，监听原图的新增、替换、移动和删除。草稿和预约图可直接预览。`pnpm run images:optimize` 只更新公开图，无需手动刷新草稿缓存。
- JPG、JPEG、PNG、WebP 自动纠正方向，输出完整 WebP（质量 82）和居中裁切的 600 × 340 预览图（质量 80）。GIF、SVG 原样复制。输出路径忽略大小写后不能重名。

预约控制静态站的公开时间。公开仓库可直接查看已提交的源文件和原图。保密内容留在本机草稿目录，并另行备份。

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

在 [books.md](../src/content/pages/books.md) 的 `books` 数组中添加书籍，在 [courses.md](../src/content/pages/courses.md) 的 `courses` 数组中添加课程。每项必填 `title` 和 `url`，可选 `image`、`description` 和 `lessons`。封面目录和输出扩展名见[图片管理](#图片管理)。

页面按数组顺序显示卡片，点击后在新标签页打开 `url`。没有正文和资源时显示空状态。`/books.md`、`/courses.md` 和 `/llms-full.txt` 会自动在对应正文后列出标题、链接和已填写的课时与简介，正文里无需重复写清单。

标题和简介按纯文本填写。`lessons` 可以填文字或数字，填 `0` 会在卡片和 Markdown 中显示零课时，不显示课时就省略该字段。

`url` 填卡片的完整 HTTP 或 HTTPS 目标地址，查询参数按原样写成 `?x=1&y=2`。HTML 卡片只跳转到这个地址。

### 课时和简介中的地址

在 `lessons` 和 `description` 中直接填写纯文本。单页 Markdown 和 `llms-full.txt` 会自动标记以下地址，无需手写 Markdown 链接。

建议用空格隔开地址和正文。中文逗号、句号、分号和全角圆括号可以紧贴网址，例如 `见（https://example.org/guide）`。遇到直角引号、破折号或省略号时，请在标点和网址之间留空格，例如 `「 https://example.org/guide 」`，以免标点被当作网址的一部分。

| 写法 | 导出效果 |
|---|---|
| `https://example.org/a)b.pdf`、`www.example.org/book--v2` | 保留路径中的右括号和连续短横线。支持 HTTP、HTTPS 和以 `www.` 开头的网址，后者默认使用 HTTP |
| `(参考 https://example.org/a_(b))` | 保留路径中配对的括号，末尾多出的右括号留在链接外。方括号同理，数组参数 `tags[]` 会保留 |
| `https://example.org/?q='java'` | 保留查询值两侧的单引号。用单引号紧贴整个网址时，只移除链接外层的一对引号，正文仍显示引号 |
| `www.editor@example.org`、`contact@docs.www.example.org` | 整个邮箱生成邮件链接，保留邮箱名开头的 `+` 和 `-`。支持常见 ASCII 邮箱、加号标签和 Punycode 域名 |
| `https://{user}@www.example.org/api`、`https://*.example.org/{id}` | 带花括号占位符或通配主机名的模板按普通文本显示，内部片段不会变成链接 |

**有歧义的字符请用百分号编码。** 网址末尾的英文标点 `.,!?;:` 和未配对的右括号会留在链接外。如果路径确实以 `)` 结束，请写成 `%29`。同理，右方括号可写作 `%5D`，单引号可写作 `%27`，空格写作 `%20`。其他协议、带引号的邮箱名和非 ASCII 邮箱名不在自动识别范围内。

### 栏目示例

使用 S3 托管 PDF 时，填写可长期访问的 HTTPS 地址，避免使用临时签名链接。只分享获准公开且不含个人信息的版本。发布前用无痕窗口打开链接，检查能否直接阅读。也可以填写出版社的介绍或试读页。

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
