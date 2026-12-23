# 视觉验收

改动界面后，先做[提交前检查](../README.md#提交前检查)，再用个人站回归和交互测试验证 `dist/`。验收主题复刻或升级参考版本时，先做同内容对照，再检查个人站。这两套测试分别回答“是否保留参考主题的表现”和“是否改变了已确认的个人站”。

## 固定条件

| 项目 | 基准 |
|---|---|
| 参考版本 | [sivalabs-hugo · bc18e038](https://github.com/sivalabs/sivalabs-hugo/tree/bc18e0382c44fb286b26891a11746c353ed43f32) |
| 本机环境 | macOS arm64，Node 24.24.0，Playwright 1.66.0，Chrome 159.0.8154.113 |
| 浏览器 | en-US、UTC、浅色、DPR 1、禁用截图动画、隐藏光标 |
| 视口（CSS px） | 1920×1080、1440×900、1280×800、768×1024、390×844、375×667 |

[浏览器配置](../tests/helpers/browser.mjs)在 macOS 上优先选择已安装的 Chrome。未安装时可用 `npx playwright install chromium` 准备 Chromium，也可用 `BROWSER_CHANNEL` 指定通道。主题使用系统字体，比较前先核对操作系统、浏览器和字体。

## 第一步 · 同内容对照

额外准备 Hugo Extended 0.168.0、curl 和 tar，执行 `npm run test:parity`。首次下载固定版本到 `.reference/`，之后复用缓存。[对照脚本](../tests/visual/compare-hugo.mjs)在临时目录中独立构建两站，结束时清理临时目录，不覆盖个人内容、`dist/` 或截图基准。

- 两站共用 14 篇博客样例、10 个栏目和 1 篇培训样例。Books、Projects、Support、Conferences 使用固定版本的内容，按各自日期去掉时分秒。联系与隐私页在两站使用同一份固定样例。导航和页面地址来自 [tests/fixtures/](../tests/fixtures/)，切换个人配置不会改变对照站。带图文章在两站使用相同的图片文件，个人站仍保留列表缩略图和详情大图的区分。
- 先比较首页、博客、栏目、培训、一个分类和两个标签的 7 份 RSS，检查标题、频道链接、订阅地址、条目标题、链接及顺序。
- 每个视口检查 25 个状态，两个手机视口各增加展开导航，共 152 组。覆盖列表分页、带图及无图文章、目录、表格、Java 代码、带标题的警告、四种图标框和课程卡片。报告在 `test-results/parity/results.json`。例如 `home-1280-hugo.png` 是参考图，`home-1280.png` 是 Astro 图。

## 第二步 · 个人站回归

使用刚构建的 `dist/`，无需另启预览服务器。

```sh
npm run test:e2e
npm run test:fixtures
npm run test:visual
```

[固定样例](../tests/fixtures/reading-example.md)构建在隔离目录中，用 6 组 `fixture-*` 截图长期核对中文文章、表格、代码和目录，结果在 `test-results/fixtures/`。交互测试另覆盖无脚本、短横屏、断点和焦点。

个人站截图比较首页、博客、按发布时间排序的最后一篇公开博客、About 和搜索弹窗，另加两个手机菜单。有文章时共 32 组，零篇文章时跳过详情截图。原图与坐标在 [tests/baselines/](../tests/baselines/)，本次结果在 `test-results/personal/results.json`。

## 如何判定

[截图脚本](../tests/visual/visual.mjs)拦截外网请求，等待字体就绪和图片解码后截取全页。高度超过 16,384 像素的页面会分段截图再拼接，避免 Chrome 重复绘制页首。按每个页面和视口分别判定，查看本轮 `results.json` 中对应的 `id`，再核对 PNG 和可用的 `-diff.png`。

| 检查 | 通过条件 |
|---|---|
| 尺寸 | 两张截图的宽、高分别一致 |
| `ratio` | `pixels`（差异像素数）除以全页像素数 ≤ 0.001，即 0.1%。pixelmatch 颜色距离阈值为 0.1 |
| `shift` | 关键元素数量一致，位置和宽高的最大绝对偏差 ≤ 1 CSS px |
| 人工复核 | 即使数值合格，异常断行、正文遮挡、导航重叠、缺图或横向溢出仍判失败 |

重点看 768px 下的品牌和菜单、窄屏导航、文章目录、代码块、宽表格、封面裁切和键盘焦点。参考站在 768px 下曾出现导航遮挡，因此还需单独检查个人站。站名超过 10 个字符时，个人站在 641–1279px 将导航移到第二行。

## 更新个人基准

1. 先做普通对比。核对 `git diff`、运行环境和失败截图，确认文字、图片、布局或年份变化符合预期。
2. 人工复核全部 6 个视口。确认有意变更后才执行 `npm run test:visual -- --update`，该命令会覆盖个人站截图与坐标。不要在 CI 中自动更新。
3. 重跑 `npm run test:visual`，记录原因、环境和受影响页面。将基准改动与对应代码一起审查。参考版本升级应单独修改固定提交并重跑第一步。

固定样例仅在样例或设计有意变化时，单独使用 `npm run test:fixtures -- --update`，复查后再次执行普通对比。两个更新入口在 CI 中均禁用。每次验收以本次报告的浏览器版本、通过数、最大偏移与差异图为准。
