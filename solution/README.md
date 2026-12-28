# 游玩轨迹 · 结构与格式说明

本目录是「失物招领站」v0.3 在固定种子 `20261227` 下完整一局（10 件失物）的游玩轨迹数据。轨迹把**画面状态（screen）· 操作（action）· 结果（result）**按同一逻辑帧号与时间戳对齐，并把每个状态关联到可定位的版本、场景与阶段。

## 1. 文件一览

| 文件 | 格式 | 行数/规模 | 作用 |
|---|---|---|---|
| `trajectory.jsonl` | UTF-8 JSON Lines，每行一个 JSON 对象 | 22 行 | 22 个动作决策事件，每个事件同时带动作前画面、动作、动作后结果 |
| `trajectory-frames.csv` | UTF-8 CSV，首行表头 | 1 表头 + 600 数据行 | 60 fps × 10 s 的逐帧查表；动作帧、局内保持帧、终局结算保持帧 |
| `trajectory-summary.json` | UTF-8 JSON（2 空格缩进） | 1 个对象 | 版本/引擎固定信息、关键计数、场景覆盖、输出文件 SHA-256 |
| `README.md` | Markdown | — | 本说明 |

生成器在上级目录 `tools/record_trajectory.js`，独立校验器在 `tools/check_trajectory.py`。

## 2. 被评工程与版本定位

- 游戏工程：`https://github.com/shenglihalisen/clawhunt-game-lost-and-found`
- tag：`v0.3`；commit：`a60f998b48a6018ad12c244c026cd3c858eb361c`
- 源文件：`src/game.js`，SHA-256 `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f`；生成器启动时重新计算哈希，不等于该值即拒绝录制（退出码 2）。
- 引擎以 IIFE 导出 `window.__LOST_AND_FOUND__ = { state, reset, chooseCategory, chooseClaim, … }`；状态字段含 `seed, queue, pos, score, sat, phase`。`pos` 是已处理件数（0–10），`score` 为得分，`sat` 为满意度（初始 100），`phase ∈ {sort, claim, done}`。

### 场景 ID 与阶段

| `scene_id` | 对应阶段 | 何时出现 | 本局帧范围 |
|---|---|---|---|
| `S02_SORT` | `sort` | 分类操作界面；`screen.phase="sort"` | 分类动作帧 0, 20, 40, 60, 70, 90, 110, 130, 150, 160, 180, 200（共 12 个，含 2 个纠错动作） |
| `S03_MATCH` | `claim` | 认领匹配界面；`screen.phase="claim"` | 认领动作帧 10, 30, 50, 80, 100, 120, 140, 170, 190, 210（共 10 个） |
| `S04_SETTLE` | `done` | 10 件全部归还后的结算保持态 | 帧 211–599（389 帧） |

`S01_RECEIVE` 是引擎渲染层里常驻的传送带背景，不构成独立决策阶段，因此本数据集的 `scene_id` 不取该值；本局实际出现的场景以上表为准（汇总中 `scenes` 为动作事件场景，`table_scenes` 为帧表全部场景）。每个事件/帧都带版本化状态键，可在无需截图的情况下精确定位到「哪个版本、哪件物品、哪个阶段、多少分」的状态。

非动作的保持帧不带新操作，其 `scene_id` 取其所处稳定状态的下一动作场景（例如帧 1–9 是帧 0 分类成功后的 `claim` 稳定态，标为 `S03_MATCH`；帧 61–69 是帧 60 分类错误后的 `sort` 稳定态，标为 `S02_SORT`）。因此动作帧的 `scene_id` 表示「该操作发生在哪个界面」，保持帧的 `scene_id` 表示「当前停留在哪个界面」。

## 3. `trajectory.jsonl` 字段

每行一个动作事件，键顺序固定为 `frame, timestamp_ms, scene_id, item_id, action, screen, result`。

| 字段 | 类型 | 含义 |
|---|---|---|
| `frame` | int | 逻辑帧号（60 fps 时间基准）。动作事件位于 `0,10,20,…,210`（每 10 帧一个决策点，6 次/秒） |
| `timestamp_ms` | number | 毫秒时间戳 `round(frame × 1000 / 60, 2)`；例如帧 10 → 166.67，帧 210 → 3500 |
| `scene_id` | string | 动作发生时的场景：分类 `S02_SORT`、认领 `S03_MATCH` |
| `item_id` | int | 当前失物编号（1–10，等于引擎队列里的物品 `id`） |
| `action` | string | 实际下发的操作：`chooseCategory:<cat>`，`<cat> ∈ {umbrella, stationery, electronics, keys}`；或 `chooseClaim:<owner>`（认领单上的姓名，取自引擎当前物品的 `correctClaim`） |
| `screen` | object | **动作前**由引擎实时状态读出的画面/ HUD 快照，7 个字段见下 |
| `result` | object | **动作后**的引擎状态与结果归类，5 个字段见下 |

### `screen` 对象（动作前画面状态）

| 字段 | 类型 | 含义 |
|---|---|---|
| `hud_score` | int | HUD 得分（动作前） |
| `hud_day` | int | HUD 天数，`floor(hud_done / 10) + 1`；本局处理中恒为 1，结算后为 2 |
| `hud_done` | int | HUD 已完成件数，等于动作前 `pos`（0–9；终局为 10） |
| `hud_sat` | int | HUD 满意度（动作前），初始 100 |
| `item_name` | string | 当前待处理失物的名称（合成物品名） |
| `phase` | string | 动作前阶段：`sort` 或 `claim` |
| `state_key` | string | 确定性逻辑状态键 `lostfound:v0.3:item=<item_id>:phase=<phase>:score=<hud_score>`；用于按版本/物品/阶段/得分定位状态。它是状态键，**不是**像素或 Canvas 哈希 |

### `result` 对象（动作后结果）

| 字段 | 类型 | 含义 |
|---|---|---|
| `score` | int | 动作后的得分 |
| `sat` | int | 动作后的满意度 |
| `pos` | int | 动作后的已完成件数 |
| `phase` | string | 动作后的阶段：`sort` / `claim` / `done` |
| `outcome` | string | 结果归类：`sort_ok`（分类正确，进入 claim，分数/满意度/进度不变）、`sort_wrong`（分类错误，满意度 -5，停留 sort，进度不变）、`return_ok`（认领正确，`score += 100 + max(0, 20 − pos % 20)`，`pos += 1`，之后 `phase` 为 `sort` 或 `done`） |

对齐语义：第 i 行的 `result`（动作后）与第 i+1 行的 `screen`（下一动作前）在 `score/sat/pos/phase` 上完全相等；首行 `screen` 为初始状态 `(score=0, sat=100, pos=0, phase=sort)`；末行 `result` 为终局 `(score=1155, sat=90, pos=10, phase=done)`。因此 22 个事件构成一条无断点的状态链。

## 4. `trajectory-frames.csv` 字段与逐帧规则

表头（15 列，逗号分隔，字段内不含逗号/引号，无空字段）：

```
frame,timestamp_ms,scene_id,item_id,hud_score,hud_day,hud_done,hud_sat,item_name,phase,state_key,action,event,result_score,result_sat
```

| 列 | 含义 |
|---|---|
| `frame` | 逻辑帧号，0–599 连续整数（60 fps × 10 s = 600 帧） |
| `timestamp_ms` | 帧时间戳，`frame × 1000 / 60` 固定两位小数（如 `0.00`, `16.67`, `3500.00`, `9983.33`） |
| `scene_id` | 该帧场景：`S02_SORT` / `S03_MATCH` / `S04_SETTLE` |
| `item_id` | 当前失物编号 1–10；终局保持帧为 `0`（无当前物品） |
| `hud_score,hud_day,hud_done,hud_sat,item_name,phase,state_key` | 该帧画面状态，含义同 `screen`；`state_key` 格式同上，终局为 `lostfound:v0.3:item=0:phase=done:score=1155` |
| `action` | 该帧发生的操作：动作帧为具体 `chooseCategory:…` / `chooseClaim:…`；非动作帧为 `hold` |
| `event` | 该帧结果归类：动作帧为 `sort_ok` / `sort_wrong` / `return_ok`；非动作帧为 `none` |
| `result_score,result_sat` | 动作帧为动作后的得分/满意度（等于 `result.score/result.sat`）；非动作帧的引擎状态没有变化，等于该帧当前 `hud_score/hud_sat` |

逐帧生成规则（`F = 10k` 为第 k 个动作事件帧，k=0..21）：

1. **动作帧 `frame = F`**：`scene_id/item_id/hud_*/item_name/phase/state_key` 取该事件动作前的 `screen`；`action`、`event`、`result_score`、`result_sat` 取该事件的 `action` 与 `result`。这一帧同时承载「动作前画面 + 操作 + 动作后结果」。
2. **局内保持帧 `F+1 … F+9`（到下一动作帧之前）**：引擎处于上一动作后的稳定状态，没有新操作。该帧画面取下一事件的 `screen`（与上一事件 `result` 相同）；`action="hold"`、`event="none"`、`result_score=hud_score`、`result_sat=hud_sat`。
3. **终局保持帧 `frame = 211 … 599`**：最后一个动作在帧 210 完成并进入 `done`。此后全部为结算保持态：`scene_id="S04_SETTLE"`、`item_id=0`、`hud_score=1155`、`hud_day=2`、`hud_done=10`、`hud_sat=90`、`item_name="今日已完成"`、`phase="done"`、`state_key="lostfound:v0.3:item=0:phase=done:score=1155"`、`action="hold"`、`event="none"`、`result_score=1155`、`result_sat=90`。

帧类型计数：动作帧 22（0,10,…,210）；局内保持帧 189（21 个 9 帧间隔）；终局保持帧 389（211–599）；合计 600。HUD 计数在 600 帧上单调：`hud_done` 0→10、`hud_score` 0→1155、`hud_sat` 100→90、`hud_day` 1→2。

## 5. `trajectory-summary.json` 字段

| 字段 | 示例/实测值 | 含义 |
|---|---|---|
| `package`, `package_version`, `tag` | `clawhunt-play-trajectory`, `0.3.0`, `v0.3` | 本包标识与版本 |
| `game_repo`, `game_tag`, `game_commit`, `game_source_file`, `game_source_sha256` | 见上 | 被评工程固定信息；生成时实测的源文件哈希 |
| `seed`, `fps`, `decision_interval_frames` | `20261227`, `60`, `10` | 回放种子与时间基准 |
| `rows` | `22` | 动作事件行数 |
| `frames_simulated` | `220` | 决策会话覆盖的逻辑帧预算（22 个决策点 × 10 帧，帧 0–219；末次决策在 210） |
| `table_frames` | `600` | 帧表数据行数（延长到 10 秒观察窗以覆盖终局结算态） |
| `items_handled` | `10` | 完整处理的失物件数（整局） |
| `final_score`, `final_sat`, `final_phase` | `1155`, `90`, `done` | 终局得分、满意度、阶段 |
| `scenes` | `["S02_SORT","S03_MATCH"]` | 动作事件出现的场景 |
| `table_scenes` | `["S02_SORT","S03_MATCH","S04_SETTLE"]` | 帧表出现的全部场景 |
| `action_types` | `["chooseCategory","chooseClaim"]` | 使用的引擎操作类型 |
| `wrong_actions` | `2` | 故意分类错误次数（`sort_wrong`） |
| `three_elements_aligned` | `true` | 每个事件均同时具备非空 screen / action / result 与数值时间戳 |
| `outputs_sha256` | 见文件 | 生成时 `trajectory.jsonl` 与 `trajectory-frames.csv` 的 SHA-256，独立校验器会重算比对 |

汇总不含任何墙钟时间字段（耗时只打印到 stdout 的 `ELAPSED_MS=`），因此三个输出文件均字节级确定。

## 6. 复现与独立校验

```sh
# 仓库根目录；game 为被评工程克隆，固定在 tag v0.3
git clone https://github.com/shenglihalisen/clawhunt-game-lost-and-found.git game
git -C game checkout v0.3
node tools/record_trajectory.js solution/trajectory game
git diff --exit-code -- solution/          # 无输出、退出码 0：字节一致
python3 tools/check_trajectory.py --game game
sha256sum -c CHECKSUMS.sha256
```

独立校验器 `tools/check_trajectory.py` 不调用生成器，仅读取三份产物与固定引擎源文件，执行 15 项断言：汇总固定值；JSONL 行数/键集合；每事件七字段画面与五字段结果；帧号与时间戳；三要素非空且动作前后自洽；结果→下一画面状态连续且终值正确；outcome 计数；CSV 表头/600 行/无空字段；动作帧、保持帧、结算帧逐列一致；HUD 单调；场景/阶段/版本定位；输出哈希与摘要一致；LF 与末尾换行；固定引擎源哈希。任一项失败退出码为 1，并打印 `[FAIL]` 行。

实测哈希（与 `trajectory-summary.json` 及 `CHECKSUMS.sha256` 一致）：

- `trajectory.jsonl`：`0c316368bae60d1375a6a548b7700765aa335b454189b5c71a9e41f6b2d08bfe`
- `trajectory-frames.csv`：`e616749be7236e201fc0bb6ac471a3d25554ea65229247393daaa6d18d7acf5d`
- `trajectory-summary.json`：`9ec3acd989227138a052eae22e35ff7becd3324c8cb906fd579a835e0573cdaa`
