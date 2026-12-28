# 商业化上线项目 · 游玩轨迹（失物招领站 v0.3）

本仓库是 ClawHunt 订单 **#16703**（`[客户代发] B3 游玩轨迹·商业化上线项目·中等·#07691`）的交付物：一套可匿名取回、可逐帧查表、可由公开游戏引擎确定性复现的「游玩轨迹」评测素材。

- 交付包：`clawhunt-play-trajectory` **v0.3.0**（本仓库 tag `v0.3`）
- 被评游戏工程（公开仓库）：<https://github.com/shenglihalisen/clawhunt-game-lost-and-found>，tag `v0.3`，commit `a60f998b48a6018ad12c244c026cd3c858eb361c`
- 固定源文件：`src/game.js`，SHA-256 `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f`
- 录制对象：原创 HTML5 游戏「失物招领站」固定种子 `20261227` 的完整一局（10 件失物）

## 一套材料包含什么

| 内容 | 文件 | 实测规模 |
|---|---|---|
| 动作事件流（画面/操作/结果三要素） | `solution/trajectory.jsonl` | 22 条动作事件，帧 0,10,…,210 |
| 逐帧对齐表 | `solution/trajectory-frames.csv` | 600 帧（60 fps × 10 s），22 个动作帧 + 189 个局内保持帧 + 389 个结算保持帧 |
| 回放汇总与完整性信息 | `solution/trajectory-summary.json` | `items_handled=10`、`final_score=1155`、`final_sat=90`、`wrong_actions=2`、`three_elements_aligned=true` |
| 结构与格式说明 | `solution/README.md`、`inputs/replay-spec.md` | 字段、口径、场景/阶段映射、复现命令 |
| 确定性生成器 | `tools/record_trajectory.js` | Node.js 标准库，零第三方依赖；直接执行被钉住的真实 `src/game.js` |
| 独立校验器 | `tools/check_trajectory.py` | Python 3 标准库；不调用生成器，15 项检查 |
| 来源、授权、可供量、验收映射 | `PROVENANCE.md`、`SUPPLY.md`、`CHECKLIST.md`、`rubric.md`、`brief.md` | — |
| 实测记录 | `verification-record.md`、`verification-evidence.json` | 环境版本、真实命令与原始输出 |

轨迹覆盖完整一局的正确与错误分支：10 次分类正确（`sort_ok`）、2 次故意分类错误后纠正（`sort_wrong`，满意度各 -5）、10 次认领归还成功（`return_ok`），终局得分 1155、满意度 90、阶段 `done`。

## 目录结构

```
clawhunt-play-trajectory/
├── README.md                    本文件：交付说明与快速开始
├── brief.md                     原始需求拆解（R1–R10）与合规边界
├── inputs/replay-spec.md        回放规格：种子、策略、时间基准、对齐口径
├── solution/
│   ├── README.md                结构与格式说明（字段级）
│   ├── trajectory.jsonl         22 条动作事件
│   ├── trajectory-frames.csv    600 帧逐帧对齐表
│   └── trajectory-summary.json  回放汇总、版本定位与输出哈希
├── tools/
│   ├── record_trajectory.js     确定性轨迹生成器（Node.js）
│   └── check_trajectory.py      独立轨迹校验器（Python 3）
├── rubric.md                    可判定的质量 rubric（V/F/Q）
├── CHECKLIST.md                 逐条验收标准 → 证据映射
├── SUPPLY.md                    同类可供量
├── PROVENANCE.md                来源与授权说明
├── REVIEW.md                    质量自审报告（含已修复缺陷与残余边界）
├── MANIFEST.md                  全部文件清单、格式与用途
├── verification-record.md       本次实测的原始输出（环境、命令、退出码）
├── verification-evidence.json   机器可读的证据摘要
├── CHECKSUMS.sha256             SHA-256 校验清单
├── LICENSE                      MIT（代码/文档）+ CC0-1.0（轨迹数据）
└── .gitattributes               统一 LF，避免跨平台换行漂移
```

全部文本文件为 UTF-8、LF；轨迹与工具无二进制依赖。本包不含真实玩家、真实生产数据、有效凭证或个人隐私；全部物品、姓名、数值为固定种子合成。

## 快速复现与核验

要求：Node.js ≥ 18（本次实测 v24.22.3）、Python ≥ 3.8（本次实测 3.12.14）、git。以下命令在仓库根目录执行；Linux/macOS/Git Bash 用 `python3`，Windows 视环境用 `python` 或 `py -3`。

```sh
# 1. 取回交付包与被评工程，均固定到交付 tag
git clone https://github.com/shenglihalisen/clawhunt-play-trajectory.git
cd clawhunt-play-trajectory
git checkout v0.3
git clone https://github.com/shenglihalisen/clawhunt-game-lost-and-found.git game
git -C game checkout v0.3
git -C game rev-parse HEAD        # 应为 a60f998b48a6018ad12c244c026cd3c858eb361c

# 2. 用真实游戏引擎重新生成整局轨迹（会校验 src/game.js 的 SHA-256）
node tools/record_trajectory.js solution/trajectory game

# 3. 重新生成后应与提交的版本逐字节一致
git diff --exit-code -- solution/

# 4. 独立校验：15 项断言全部通过，末行 RESULT: 15/15 checks passed, 0 failed
python3 tools/check_trajectory.py --game game

# 5. 校验文件哈希
sha256sum -c CHECKSUMS.sha256
```

`record_trajectory.js` 的第二个参数可以是 `src/game.js` 文件路径、游戏仓库根目录（如 `game`），或同时含 `deliverables/lost-and-found/src/game.js` 的工作区根目录。生成器 stdout 的 `ELAPSED_MS=` 是唯一随运行变化的量，只用于观察耗时，不写入任何产物；三个输出文件字节级确定。

被评工程自身另带独立静态校验：`python3 game/tools/verify.py`（实测 `passed=true, errors=[]`）。游戏运行方式见其 `README.md`：`cd game/src && python3 -m http.server 8080` 后浏览器打开 `http://127.0.0.1:8080/`，或加 `?verify=1` 自动通关。

## 验收标准对照

| 订单验收标准 | 交付位置 | 可复核证据 |
|---|---|---|
| 1. 一套「商业化上线项目·游玩轨迹」材料并附结构/格式说明 | 本仓库全部文件；结构说明见 `solution/README.md` 与 `inputs/replay-spec.md` | 22 条动作事件 + 600 帧对齐表 + 生成器 + 校验器 + 文档；`verification-record.md` 原始输出 |
| 2. 工程能运行 / 轨迹三要素可对齐 / 评审可定位到版本场景 | 被评工程公开仓库 tag `v0.3`（commit `a60f998`）；本包 `solution/` | 生成器真实执行 `src/game.js` 并校验其哈希；独立校验 15/15 通过（含状态连续性、600 帧逐行一致）；每行带版本化 `state_key`、`scene_id`、`phase` |
| 3. 写明可供量 | `SUPPLY.md` | 同框架可稳定供给 ≥10 套，单套 1–2 天，当前已交付 1 套 |
| 4. 附来源与授权说明 | `PROVENANCE.md`、`LICENSE` | 原创引擎与生成器 MIT，轨迹数据 CC0-1.0，授权覆盖 AI 训练评测与改写；无第三方受限素材 |

## 验证环境与边界

本次实测环境：Windows 11 专业版；Node.js v24.22.3；Python 3.12.14；git 2.56.0.windows.2。原始命令与输出见 `verification-record.md`。

边界说明（不隐瞒）：本包的「画面」是引擎逐帧的**结构化屏幕状态**（HUD 数值、当前物品、阶段、版本化状态键），不是视频或像素截图；`state_key` 是确定性逻辑状态键，不是 Canvas 像素哈希。被评游戏工程独立存放在上面的公开仓库，以 tag + commit + 源文件 SHA-256 三重固定，本仓库不内嵌其源码。详见 `REVIEW.md`。
