# mayu.my 科研主页

正式地址为 https://mayu.my/ 。英文正文、论文作者顺序、Funding 与搜索验证配置沿用既有主页；山景首页整合连续裁切、文字缩放、K线与MA5视觉及导航位置恢复。

## 源码与版本

- 主工作区：`/Users/ma/Documents/projects/mayu-homepage`；预览Worktree：`/Users/ma/Documents/projects/mayu-homepage-release`。
- 部署仓库：`TT2TER/mayu-homepage`；GitHub的 `main` 会触发 Netlify 正式部署。
- `v0.1` 对应已核验的生产源码提交 `156a92f3ecb57f4039ad66a10dce6f1cd25f553c`，已推送标签。
- `design/` 通过Git subtree保留设计仓库的完整历史；包含 `responsive-hero`、`orange-cream-preview` 和原Safari修复。
- 本轮先部署草稿预览；用户最终确认后才推送生产 `main` 并建立 `v1.0` 标签。

## 构建与检索

- `design/site/printed-left.html`、相关CSS与脚本是视觉源码。
- `seo-head.html` 保存生产验证标签、canonical、分享元数据及8个JSON-LD实体。
- `build.mjs` 构建设计入口，将学术正文转换为普通HTML并为其CSS添加作用范围，生成根目录 `index.html` 和 `dist/index.html`。根目录入口为可直接预览的构建结果。
- 6篇论文使用既有锚点，关闭JavaScript时仍能读取正文；Google/百度验证标签、robots与两份sitemap保留。
- `style.css` 保留原公开资源路径。部署资源包含保留Display P3的全尺寸AVIF、渐进JPEG回退、静态首屏与地形纹理。构建时按内容散列命名；浏览器原生picture选择格式，失败时回退。
- 正式构建保留索引策略及原301规则；散列资源缓存一年，HTML每次重新校验。预览构建增加 `X-Robots-Tag: noindex, nofollow`，并将预览的 `/index.html` 跳回当前预览根路径。

```sh
node build.mjs 2>&1 | tee /private/tmp/mayu-production-build.txt
DEPLOY_TARGET=preview node build.mjs 2>&1 | tee /private/tmp/mayu-preview-build.txt
```

## 本地核验

```sh
python3 scripts/check-seo.py 2>&1 | tee /private/tmp/mayu-seo-check.txt
node --test scripts/test-navigation-races.cjs design/site/test-idle-market-sweep.js design/site/test-market-candles.js design/site/test-network.js design/site/test-scene-core.js design/site/test-scene-data.js 2>&1 | tee /private/tmp/mayu-unit-tests.txt
node scripts/check-browser.cjs 2>&1 | tee /private/tmp/mayu-browser-check.txt
node scripts/check-first-frame.cjs 2>&1 | tee /private/tmp/mayu-first-frame-check.txt
node scripts/check-resize.cjs after 2>&1 | tee /private/tmp/mayu-resize-check.txt
node scripts/check-history.cjs after 2>&1 | tee /private/tmp/mayu-history-check.txt
python3 scripts/check-http.py 2>&1 | tee /private/tmp/mayu-preview-http-check.txt
```

浏览器检查使用本机已有Playwright与Chrome，启动时遵循本机沙箱提权规则。`check-seo.py` 针对预览构建检查noindex响应头文件。检索平台的抓取、收录、排名状态继续以平台实际结果为准。

## 核验与交接

本轮证据位于 `reports/v1-preview/`。历史检索配置和平台回执保留于 `SEO.md`、`SEO.html`、`progress.md`；设计历史记录位于 `design/`。触屏交互规则等待后续补充。

## 2026-10-19 加载优化

首屏先显示轻量静态画面，完整画布绘制后接管；图片或Canvas失败时保留静态内容。照片保持2880×2160与原Display P3配置；JPEG回退通过无损渐进编码生成。浏览器正常路径只下载一张完整照片。

验证入口为 `node scripts/check-loading-build.cjs` 和 `node scripts/check-loading.cjs`。后者使用 `scripts/serve-performance.cjs` 提供的本地gzip HTTP对照服务，原版快照与测试结果位于 `reports/performance-20261019/`。浏览器启动沿用本机沙箱提权规则。CLI审查的默认模型被账号拒绝后，已通过会话内独立只读审查。Cloudflare HTML缓存沿用现有配置。详细结果与公网部署验收见该目录的report.md / report.html。

## 通信信号动画：当前机制与未来优化

记录日期：2026-10-19。当前实现采用固定种子的伪随机事件调度；每次访问使用不同种子是待评估的未来优化项。

### 当前机制

- `design/site/study-j.js` 通过 `SignalNetwork.create({nodes:SceneData.nodes,seed:'mayu-r10'})` 初始化信号动画。节点位置来自固定的场景数据。
- `design/site/signal-network.js` 使用带种子的伪随机数生成器，决定事件间隔、源节点、传播路线、事件类型和数据包数量；路径选择同时受节点距离、方向及中继规则约束。
- 事件按需生成并缓存，每个规划窗口为48秒，各窗口根据种子、事件流编号及窗口编号派生自己的随机数序列。窗口之间延续数据包的实际传播时序。
- 在种子、节点配置和动画自身时间相同时，结果可复现。例如，两次初始化后查询动画第10秒的状态，应得到相同结果。页面加载耗时可能影响访客首次看到的动画时刻。

### 未来优化项：每次访问使用不同种子

状态：待评估。目标是让不同访问呈现不同的信号事件序列，同时保持现有构图和传播规则。

建议在每次动画初始化时，通过 `crypto.getRandomValues` 生成一次种子，并在该实例的整个生命周期内保持种子稳定。验收、截图和问题复现保留显式指定固定种子的入口，测试记录包含实际使用的种子。

实施时需核验：相同种子的事件序列可复现；不同种子能产生不同的事件序列；跨窗口数据包连续、中继接收后再发送、并发链路上限及节点发送限制仍然成立；减少动态效果、离屏暂停、静态首屏接管和实际加载表现保持正常。现有行为测试位于 `design/site/test-network.js`。
