# 图片管理

只维护 raw-images/ 下的原图。public/images/ 与 public/preview-images/ 是脚本管理的输出目录，未匹配到源图的 WebP、GIF、SVG 会被清理。不要在这两个目录手工保存唯一副本。

| 输入 | 生成结果 |
|---|---|
| raw-images/blog/release/demo.png | /images/blog/release/demo.webp |
| 同一张原图 | /preview-images/blog/release/demo.webp |
| raw-images/blog/draft/demo.png | 仅开发时生成，默认不提交 |
| GIF、SVG | 两个输出目录均保留原格式和内容 |

JPG、JPEG、PNG、WebP 经 Sharp 纠正方向并生成完整 WebP（质量 82）和 600 × 340 居中裁切预览（质量 80）。GIF、SVG 保留动画和矢量特性，不栅格化至固定尺寸。脚本按文件时间跳过已生成项，同一目录内不能有转换后重名的源文件。

文章头部写 `image: /images/blog/release/demo.webp`。列表自动替换为预览路径，正文、详情与社交卡片使用完整图。正文写 `![图片说明](/images/blog/release/demo.webp)`。

npm run dev 启动时生成含草稿的图片。新增原图后可重新启动，或执行 `npm run images:optimize -- --drafts`。普通 images:optimize 与正式构建会清理草稿衍生图。草稿专属图片必须放在 raw-images/blog/draft/，其他位置的图片即使没有文章引用也可能公开。不要同时运行生产构建和草稿图片生成。
