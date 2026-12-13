# chimneys.ai

chimney 的个人主页，线上地址 <https://chimneys.ai>。单页静态站：Vite + GSAP（ScrollTrigger）+ Lenis，没有框架；
另有一个 Cloudflare Pages Function 提供 Star 数。

> **用了这个网站，或者拿它做了参考，请在你的页面底部标一下 chimney 或这个仓库的链接。** 不能商用。详见下面的「许可」。

```sh
npm install
npm run dev      # 本地预览
npm run build    # 产物在 dist/
```

## 许可

源码公开，但不是随便用：**可以学、可以改着做自己的主页，不能商用，用了要署名。** 完整条款在 [LICENSE](LICENSE)。

- **代码、版式、动效、手画的图**：[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)。
  非商业用途可以复制和修改；改出来的东西要用同样的许可公开。
- **署名怎么写**：在你的网站底部、访客看得到的地方写一行，标上 chimney 的名字或者这个仓库的链接（两样都写更好），比如
  「参考自 chimney 的 [chimneys.ai](https://github.com/ccch1mneyyy/chimneys-ai-site)」。有这一行就算署名了；仓库里另外保留 `LICENSE` 文件。
- **哪些情况要标**：整站拿去改、只搬了其中一段、照着代码或版式动效用别的框架重写，都要标。
  只是看了当参考、一行没抄的，许可管不到，但同样请你在页面底部标一下。
- **商用**（给客户做站、当付费模板卖、放进产品或公司页面）要先拿到书面同意，从 chimneys.ai 上的联系方式或者提 issue 找我。
- **不在许可范围内、不能拿去用的**：照片和由照片画出来的图、名片图、签名和由签名做的图标、站上的文字、
  群二维码，以及 DSH Go / DSH-TUI 的名称、标志、截图、吉祥物和像素素材。用这个仓库起步的话，请全部换成自己的。
- 字体（朱雀仿宋、思源宋体、Baskervville、Cormorant Garamond、JetBrains Mono）是 SIL OFL 1.1，GSAP 和 Lenis 各按自己的许可。

## 部署

Cloudflare Pages 项目 `chimneys-ai`（foxmail 账户），绑定 `chimneys.ai` 和 `www.chimneys.ai`。
设好 `CLOUDFLARE_API_TOKEN` 和 `CLOUDFLARE_ACCOUNT_ID` 后：

```sh
npm run build
npx wrangler pages deploy dist --project-name chimneys-ai --branch main
```

要在仓库根目录跑，`functions/` 才会一起上传。

## 改内容

| 想改什么 | 改哪里 |
| --- | --- |
| 文案、链接 | `index.html` |
| 画廊里的图和说明 | `public/shots/`，`index.html` 的 `.shots` |
| 微信群 / QQ 群二维码 | 换掉 `public/qr-wechat.webp`、`public/qr-qq.webp` |
| 手机里那段对话 | `index.html` 的 `.p-chat`，节奏在 `src/scenes.js` 的 `phoneScene` |
| 终端里那段会话 | `index.html` 的 `.term`，节奏在 `src/scenes.js` 的 `terminalScene` |
| 开场时长、烟的形态 | `src/intro.js`、`src/smoke.js` |
| 配色、字号、留白 | `src/style.css` 顶部的变量 |

**改了中文文案之后要跑一次 `npm run fonts`。** 朱雀仿宋只保留了页面上出现的字，
新加的字不在里面会回退成系统字体。这一步需要 `tools/raw/zhuque/ZhuqueFangsong-Regular.ttf`
（[TrionesType/zhuque](https://github.com/TrionesType/zhuque/releases)，没有进仓库）。

## Star 数

`/api/stars`（`functions/api/stars.js`）在 Cloudflare 边缘取两个仓库的 Star 数，每个节点缓存两分钟。
Pages 的出口 IP 是共用的，GitHub API 的匿名额度基本总是被别人用完（429），所以实际的数字来自第二步：

1. GitHub API（配了密钥 `GITHUB_TOKEN` 才靠得住，任意令牌、不需要任何权限）
2. 仓库网页里内嵌的 `"stargazerCount"`，精确、不受上面的额度限制
3. ungh.cc，会落后几个小时
4. GitHub 主页仓库的 `data/stats.json`，一天更新几次

都失败就继续用上一次的数字。页面每分钟问一次这个接口；拿不到时（比如本地开发）由浏览器直接问一次
api.github.com，仍然失败就显示上次存在浏览器里的数，或者 `index.html` 里 `data-fallback` 的数。

「关于」一段的数字写全、逐位滚动；按钮里的用 `47.6k` 这种短写法。

## 调试用的地址参数

- `?intro=0` 跳过开场
- `?smoke=0.45` 把烟定格在某一刻（0–1）

`node tools/shots.mjs <url> <前缀> --scroll 0,0.3,0.6` 用无头 Edge 按滚动位置截图，
`--times 800,2500` 按时间截图。

## 素材

- 签名：作者本人的签名，取自 GitHub 主页仓库的 `data/signature.json`（已按落笔顺序切成 90 段），
  `node tools/sig.mjs` 生成 `src/signature.js`
- 画廊：dsh-go 和 dsh-TUI 仓库 README 用的实机渲染图
- 像素鲸鱼 Deepy：dsh-TUI 的终端素材包（`assets/deepy/frames.json`）
- 滚动场景里的手机和终端界面是按真实界面用 HTML 重画的，不是截图
- 小屋线稿是手写的 SVG；睡莲、鲸鱼、玫瑰、樱花和麻雀、页脚的日出山丘都是 `src/flora.js` 用色块拼出来的
- 首屏照片的出场由 `src/impression.js` 现画成油画，画完后虚化、对焦成照片（衔接在 `src/main.js` 的 `paintHero`）。
  画法：画笔从大到小七号，每一号只在画面离照片还差得多的地方落笔（Hertzmann 1998 的思路），笔触顺着轮廓走、会拐弯；
  每一笔是一把刷子（底色加一排各自起落的刷毛），同时记一张「颜料厚度」的图，用一个小着色器从左上打光。
  单独看画法：`/tools/paint-test.html[?still=1][&w=1600]`
- 名片在 `/card/`（`card/index.html`、`src/card.js`、`src/card.css`），正反两面，点一下翻面：
  正面是装裱起来的油画像，下面是名字，右下角落签名；背面是联系方式和 chimneys.ai 的二维码。
  画像画完后就停在油画上，点画像重画。静态图 `public/card.png`、`public/card-back.png` 由
  `node tools/render-card.mjs` 拍 `/card/?still=1[&side=back]` 得到，改了名片要重拍。
  二维码数据 `src/qr.js` 由 `node tools/make-qr.mjs [网址]` 生成

## 部署

推到 `main` 后由 `.github/workflows/deploy.yml` 构建并发布到 Cloudflare Pages 项目 `chimneys-ai`。
仓库里要配一个密钥 `CLOUDFLARE_API_TOKEN`（只需要「Cloudflare Pages：编辑」权限的令牌）和一个变量
`CLOUDFLARE_ACCOUNT_ID`；没配密钥时只构建、不发布。也可以照下面手动发
- GitHub 主页首图的笔触动画用的是另一份预先算好的数据：`node tools/portrait-strokes.mjs <照片> <输出.json>`（主页是 SVG 图片，跑不了脚本）
- 水墨的三样（标签前的枯笔、摄影标题后的远山、点击的墨点）靠 `main.js` 里注入的三个 SVG 滤镜
- 字体：朱雀仿宋、Baskervville、JetBrains Mono（只用在终端里），均为 SIL OFL 1.1
- 照片：作者本人拍摄，首屏那张来自原图，其余取自 photo.chimney.asia；首屏另有一张 4800 像素的高清版，大屏上加载完后替换
- DSH-TUI 的五张图（workspace / kernels / launch / sakura / light）由 `node tools/render-tui.mjs` 渲染，
  画面在 `tools/tui-render.html` 里，按真实界面的字符网格重排，色值取自 dsh-TUI 的 `src/theme.ts`，需要开发服务器在跑。
  默认透明底、输出到 `public/shots/`；`--only sakura --bg light|dark --round --lang en --out <目录>` 出带底色的版本，
  dsh-TUI README「主题」一节的四张图就是这样出的
- 站点图标和分享图：`node tools/icon.mjs && node tools/render-meta.mjs`（图标是签名的前 11 笔，分享图的版式在 `tools/og.html`）
- Star 数的来源见上面「Star 数」一节；主页仓库的首屏和页脚反过来链到本站（它的 `data/config.json` 里的 `site`）
- 鲸娘的动画是 dsh-TUI 仓库 `assets/whaleGirl` 的逐帧图合成的精灵图（`public/pets/`）
