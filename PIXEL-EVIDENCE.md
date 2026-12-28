# 像素录制增补 v0.3.1 — 真实浏览器逐帧画面证据

> 本文件是 `clawhunt-play-trajectory` **v0.3.0 核心包**（tag `v0.3`，commit `cbb7abce6396490bea32e3ca2642abdcf20ababf`）的**只增不改**附件。核心的 `solution/`、`tools/record_trajectory.js`、`tools/check_trajectory.py`、`CHECKSUMS.sha256` 与原有实测记录全部保持冻结；本增补只新增文件，不改变核心产物的任何字节。

## 1. 这份增补解决什么

核心包 `REVIEW.md`「残余边界 1」如实说明：核心的 600 帧是**引擎逻辑状态帧**，不含真实像素截图。本增补在同一固定版本的游戏上补做**真实浏览器渲染录制**：

- 被评工程：`clawhunt-game-lost-and-found`，tag `v0.3`，commit `a60f998b48a6018ad12c244c026cd3c858eb361c`，`src/game.js` SHA-256 `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f`。
- 录制对象：游戏真实页面 `src/index.html?seed=20261227&pixel=1`（HTML + CSS + Canvas + DOM 面板）。
- 浏览器：Microsoft Edge **159.0.4402.78**，`--headless=new`，Windows 11，视口 **1440 × 1000**，DPR 1。
- 逐帧画面：**600 张 PNG**，`pixel-frames/frame-0000.png` … `pixel-frames/frame-0599.png`，合计 **57,301,087 bytes**；每张为真实页面合成后的完整视口（顶部 HUD、Canvas 场景、右侧失物卡/分类按钮/认领单/反馈文字、页脚）。
- 真实操作：22 个动作全部由脚本对页面上的真实 DOM 按钮调用 `element.click()` 触发（分类按钮 `#category-buttons button[data-cat]`、认领按钮 `#claim-list button.claim`），不是直接改状态；12 次分类（含 2 次故意点错）与 10 次认领，共 **22 次点击**。
- 逐帧对齐：每一帧同时读取真实 DOM 的 HUD、物品名、反馈/阶段和引擎事件计数，与核心 `solution/trajectory-frames.csv` 同一帧逐项比对：**600/600 帧 `match=true`，0 处不一致**；22 个动作后的得分/满意度/进度/阶段/事件结果也逐项核对通过。
- 终态：`phase=done, pos=10, score=1155, sat=90, event_count=22, wrong=2, clock=600`；网络请求只有本机 `file://` 的 `index.html`、`style.css`、`game.js` 三个资源，外部请求 0。

预览（10 个代表帧的缩略拼图，仅用于快速浏览；权威像素是 600 张原图）：[`pixel-evidence-contact-sheet.png`](pixel-evidence-contact-sheet.png)

可直接打开的关键原帧：[初始分类 f0000](pixel-frames/frame-0000.png)、[认领单 f0010](pixel-frames/frame-0010.png)、[首次错误分类后 f0061](pixel-frames/frame-0061.png)、[终局 f0211](pixel-frames/frame-0211.png)、[末帧 f0599](pixel-frames/frame-0599.png)。

## 2. 时间对齐口径（与核心 CSV 完全一致）

核心帧表的约定是「帧 `f` 记录的是该帧动作发生前的屏幕，动作在帧 `f` 执行，帧 `f+1` 起看到动作后的状态」。像素录制采用同一口径：

1. 页面加载后游戏同步执行一次 `reset(seed)` 与 `draw()`，此时为帧 0（`clock=1`，`rAF` 队列中恰有 1 个下一帧回调）。
2. 对 `f=0..599`：先 `Page.captureScreenshot` 取当前完整视口为 `frame-<f>.png`，并读取 DOM/引擎快照；
3. 若 `solution/trajectory.jsonl` 有 `frame=f` 的事件，就点击对应真实按钮；再读取一次动作后的 DOM/引擎快照核对结果；
4. 若 `f<599`，调用 `window.__pixelStep()` 恰好执行队列中的 1 个 `requestAnimationFrame` 回调（即游戏自己的 `draw()`），进入帧 `f+1`。

为消除真实浏览器里时间与随机性的漂移：`tools/record_pixel_frames.mjs` 在页面脚本运行前用 `Page.addScriptToEvaluateOnNewDocument` 把 `requestAnimationFrame` 换成手动单步队列，并把 `Math.random` 换成固定种子的 mulberry32；Canvas 粒子、场景明暗、DOM 反馈文字因此都来自**真实游戏代码的执行**，而不是重绘或合成。每帧还断言 `state.clock === f+1` 且待执行回调数恰为 1。

因此 `pixel-frames/frame-<f>.png` 对应 `solution/trajectory-frames.csv` 的 `frame=f` 行（`timestamp_ms = f × 1000/60`，保留两位小数）；`pixel-frames.manifest.jsonl` 每行给出该帧的文件、字节数、SHA-256、CSV 期望值、真实 DOM 观测值、逐项检查结果，以及该帧点击的按钮和动作后状态。

## 3. 实测环境与原始输出

环境：Windows 11（`Microsoft Windows [Version 10.0.26300.10251]`）、Node.js `v24.22.3`、Microsoft Edge `159.0.4402.78`、Git `2.56.0.windows.2`；Python 3.12.14 仅用于外围统计，录制器本身只用 Node.js 内置模块（`node:fs/os/path/crypto/child_process/url` 与全局 `WebSocket`、`fetch`），**零第三方依赖**。

录制命令（在仓库根目录执行，游戏仓库与交付仓库同级为 `../lost-and-found`，已检出 tag `v0.3`）：

```sh
node tools/record_pixel_frames.mjs --game ../lost-and-found --out pixel-frames --force --browser-version 159.0.4402.78
```

本次提交所用运行的 stdout 原始输出（进度行为 stderr/stdout 混排，以下为最终 `PIXEL_RECORD` 行原文）：

```text
captured 60/600 frames (7.6s)
captured 120/600 frames (13.9s)
captured 180/600 frames (20.4s)
captured 240/600 frames (27.1s)
captured 300/600 frames (33.9s)
captured 360/600 frames (45.3s)
captured 420/600 frames (56.6s)
captured 480/600 frames (67.5s)
captured 540/600 frames (79.8s)
captured 600/600 frames (90.1s)
PIXEL_RECORD {"package":"clawhunt-play-trajectory","evidence_version":"0.3.1","frames":600,"actions_clicked":22,"width":1440,"height":1000,"browser":"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe","browser_version":"159.0.4402.78","seed":20261227,"png_bytes_total":57301087,"mismatches":0,"all_frames_match_logical_csv":true,"manifest_sha256":"54b3415abddc31f528c9976b8777d62f0c9ffc373b86ad5fa59003adfc1bb6f3","checksums_sha256":"a8f650569c9dd1cd577f94c8aafa84d51ddfff6939f152d47a1e02ed964acdee","final_state":{"phase":"done","pos":10,"score":1155,"sat":90,"event_count":22,"wrong":2,"clock":600,"raf_queue":1},"initial_clock":1,"network_requests":["file:///C:/Users/%E5%B0%8F%E8%9B%8B%E7%B3%95/Documents/deepseek-harness/default-workspace/deliverables/lost-and-found/src/index.html?seed=20261227&pixel=1","file:///C:/Users/%E5%B0%8F%E8%9B%8B%E7%B3%95/Documents/deepseek-harness/default-workspace/deliverables/lost-and-found/src/style.css","file:///C:/Users/%E5%B0%8F%E8%9B%8B%E7%B3%95/Documents/deepseek-harness/default-workspace/deliverables/lost-and-found/src/game.js"],"external_requests":0,"elapsed_ms":90148}
```

`elapsed_ms` 只出现在 stdout，不写入 manifest 或任何截图哈希；每次运行的耗时可以不同。

逐帧 PNG 哈希核验（Git for Windows 自带 `sha256sum`）：

```text
$ sha256sum -c pixel-frames.sha256
pixel-frames/frame-0000.png: OK
pixel-frames/frame-0001.png: OK
...
pixel-frames/frame-0598.png: OK
pixel-frames/frame-0599.png: OK
exit=0 total_lines=600 ok=600 failed=0
```

冻结核心未被改动的复核：`sha256sum -c CHECKSUMS.sha256` → `exit=0 total_lines=18 ok=18 failed=0`。

`pixel-frames.manifest.jsonl` 聚合核对（PowerShell 7.4.22 解析本次提交的 manifest）：

```text
rows=600 match_true=600 action_frames=22 all_action_result_checks_true=True wrong_events=2 png_total_bytes=57301087
last_frame_observed={"score":1155,"day":2,"done":10,"sat":90,"item_name":"今日已完成","phase":"done","pos":10,"selected_cat":null,"clock":600,"event_count":22}
last_action_frame=210 last_action=chooseClaim:何同学
```

本增补自身的 SHA-256（见 `PIXEL-EVIDENCE.sha256`）：

| 文件 | SHA-256 |
|---|---|
| `pixel-frames.manifest.jsonl` | `54b3415abddc31f528c9976b8777d62f0c9ffc373b86ad5fa59003adfc1bb6f3` |
| `pixel-frames.sha256` | `a8f650569c9dd1cd577f94c8aafa84d51ddfff6939f152d47a1e02ed964acdee` |
| `pixel-evidence-contact-sheet.png` | `fde1f10a3585ae4a5535aa2a74657346d0cc96c39864fd9967e244af8675d8ae` |
| `tools/record_pixel_frames.mjs` | `5612641286ff70f4a4c4402784ed69263a83d67f79c4f9e2a823aa9240912a66` |

## 4. 复现方式与可重复性边界

```sh
# 需要 Node.js >= 22（全局 WebSocket/fetch）与已安装的 Edge 或 Chrome
git clone --branch v0.3.1 https://github.com/shenglihalisen/clawhunt-play-trajectory.git
git clone --branch v0.3 https://github.com/shenglihalisen/clawhunt-game-lost-and-found.git
cd clawhunt-play-trajectory
node tools/record_pixel_frames.mjs --game ../lost-and-found --out pixel-frames --force --browser-version 159.0.4402.78
sha256sum -c pixel-frames.sha256
```

- 浏览器默认自动探测 Windows 的 Edge/Chrome 标准安装路径；其他位置用 `--browser <可执行文件>`，其他平台用 `--browser` 或环境变量 `EDGE_PATH`/`CHROME_PATH`。`--limit 31` 可做快速冒烟（只录前 31 帧，不用于交付校验）。`--force` 只覆盖输出目录里已有的 `frame-NNNN.png`。
- **逐帧逻辑与 DOM 一致是可重复的**：两次完整独立运行（不同临时输出目录）均为 600 帧、22 次点击、`mismatches=0`，最终状态均为 `done/10/1155/90/22 events`。
- **像素字节不作跨环境确定性承诺**：同一台机器两次运行的 600 张 PNG 中，**580 张 SHA-256 完全相同**；仅 `frame-0081.png` … `frame-0100.png` 共 20 张不同，逐像素比较显示差异只在得分数字「474」的 HUD 区域 `(x 1120–1232, y 60–61)`：8 个像素、单通道最大差 1/255、绝对差合计 12，属于字体抗锯齿/光栅化的微差，不影响任何内容、可读性或对齐。不同操作系统/字体/浏览器版本可能产生更多像素级差异；因此 `pixel-frames.sha256` 固定的是**本次提交的这份录制**，复现时应以 DOM/逻辑一致与目视一致为准，而不是要求另一台机器逐字节相同。
- 录制是**脚本化自动游玩**（固定策略、含 2 次故意错误），不是真人玩家或真人多样性采样；`headless` 浏览器没有物理显示器、音频或 GPU 硬件差异，不等同于真机帧率性能测试。像素证据是核心逻辑轨迹的视觉补证，不替代核心 `trajectory.jsonl`/CSV 的字段级数据。

## 5. 新增文件与授权

| 文件 | 说明 |
|---|---|
| `pixel-frames/frame-0000.png` … `frame-0599.png` | 600 张真实浏览器整页 PNG，1440×1000 |
| `pixel-frames.sha256` | 600 行 `SHA-256  pixel-frames/frame-NNNN.png`，`sha256sum -c` 全 OK |
| `pixel-frames.manifest.jsonl` | 600 行 JSONL：帧号、时间戳、文件、字节数、哈希、CSV 期望、真实 DOM 观测、检查项、点击动作与动作后状态 |
| `pixel-evidence-contact-sheet.png` | 10 个代表帧的标注拼图（1800×3750，缩略预览，不是原始像素） |
| `tools/record_pixel_frames.mjs` | 录制器，Node.js 零第三方依赖，MIT |
| `PIXEL-EVIDENCE.md` / `PIXEL-EVIDENCE.sha256` | 本说明与增补文件校验清单 |

授权：新增脚本与文档原创，MIT；新增 PNG 截图、manifest 与拼图是本项目原创游戏的合成画面，按 CC0-1.0 提供，授权覆盖 AI 训练/评测及改写再分发。被评游戏工程自身为公开原创仓库（代码 MIT、素材/数据 CC0-1.0）。全部画面为固定种子虚构内容，不含真实玩家、真实生产数据、有效凭证、个人隐私或第三方受限素材。
