# 回放规格与对齐口径

## 1. 被评工程与固定身份

| 项 | 值 |
|---|---|
| 游戏 | 失物招领站（Lost & Found Station），原创 HTML5 单机经营小游戏 |
| 仓库 | `https://github.com/shenglihalisen/clawhunt-game-lost-and-found` |
| tag | `v0.3` |
| commit | `a60f998b48a6018ad12c244c026cd3c858eb361c` |
| 录制源文件 | `src/game.js` |
| 源文件 SHA-256 | `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f` |

生成器 `tools/record_trajectory.js` 在启动时对传入的 `src/game.js` 重新计算 SHA-256；与上表不符即报错退出（退出码 2），不会录制其他版本。`trajectory-summary.json` 记录同一组固定信息，独立校验器再次核对。

## 2. 确定性回放

- **种子**：`20261227`。调用引擎 `reset(SEED)`，队列为 10 件失物（`queue.length = 10`）。
- **时间基准**：逻辑帧 60 fps；每 10 个逻辑帧一个决策点（帧 `0, 10, 20, …, 210`，即 6 次决策/秒），共 22 个动作事件。
- **状态读取**：每个动作前后直接从引擎的 `window.__LOST_AND_FOUND__.state` 读取 `score / sat / pos / phase`，以及队列当前物品的 `id / name / item.cat / correctClaim`；HUD 字段由这些真实状态映射得到：`hud_score=score`、`hud_sat=sat`、`hud_done=pos`、`hud_day=floor(pos/10)+1`、`item_name=当前物品 name`、`phase`。没有手工填数或事后改写结果。

### 动作策略（固定、可重复）

1. `phase === "sort"`：对当前 `pos`，若 `pos % 4 === 3` 且该 `pos` 尚未试错，则**故意先选一次错误类别**（当前物品真实类别为 `umbrella` 时选 `stationery`，否则选 `umbrella`），记录 `sort_wrong`；下一个决策点再选正确类别 `cur.item.cat`，记录 `sort_ok`。其余 `pos` 直接选正确类别。
2. `phase === "claim"`：选择 `cur.correctClaim`，记录 `return_ok`。
3. 循环直到 `state.phase === "done"`（10 件全部归还）；若超过 6000 帧仍未完成则视为回放失败（生成器报错退出，不产出残缺数据）。

本局故意试错发生在 `pos=3`（第 4 件，帧 60，`chooseCategory:umbrella`）与 `pos=7`（第 8 件，帧 150，`chooseCategory:stationery`），各扣满意度 5，随后分别纠正为 `electronics` 与 `umbrella`。

## 3. 对齐口径

- **事件对齐**：每个动作事件在 `frame` 与 `timestamp_ms = round(frame × 1000 / 60, 2)` 上同时记录动作前 `screen`、动作 `action`、动作后 `result`。`screen.state_key = lostfound:v0.3:item=<id>:phase=<phase>:score=<hud_score>` 是版本化逻辑状态键，用于按版本/物品/阶段/得分定位状态；它不是像素哈希。
- **状态链**：事件 i 的 `result`（动作后 `score/sat/pos/phase`）与事件 i+1 的 `screen`（动作前 HUD/阶段）逐字段相等。首事件动作前为 `(0,100,0,sort)`；末事件动作后为 `(1155,90,10,done)`。
- **逐帧扩展**：`trajectory-frames.csv` 把同一局展开为帧 `0..599` 的查表。动作帧 `10k` 写该事件动作前画面、动作与动作后结果；两个决策点之间的 9 帧为 `hold/none`，画面停在上一动作后的稳定态（等于下一事件的 `screen`），`result_score/result_sat` 等于当前 HUD 值；帧 `211..599` 为终局 `done` 的结算保持态（`S04_SETTLE`，`hud_score=1155, hud_sat=90, hud_done=10, hud_day=2, item_id=0, item_name=今日已完成`）。
- 每帧都有 `scene_id`、`phase`、`state_key`，因此任意一帧都能回答「版本 v0.3、哪件物品、哪个场景/阶段、多少分、什么操作、结果如何」。

## 4. 场景与阶段映射

引擎有三个阶段 `sort → claim → (下一件) sort … → done`，对应场景：

| 阶段 | 场景 ID | 说明 |
|---|---|---|
| `sort` | `S02_SORT` | 分类界面，等待/执行 `chooseCategory` |
| `claim` | `S03_MATCH` | 认领匹配界面，等待/执行 `chooseClaim` |
| `done` | `S04_SETTLE` | 10 件全部归还后的结算保持态（本表帧 211–599） |

`S01_RECEIVE` 是引擎渲染中常驻的传送带背景层，不是独立决策阶段，本数据集的 `scene_id` 不取该值。动作事件的场景集合为 `["S02_SORT","S03_MATCH"]`，帧表场景集合为 `["S02_SORT","S03_MATCH","S04_SETTLE"]`，与 `trajectory-summary.json` 一致。

## 5. 复核

```sh
node tools/record_trajectory.js solution/trajectory game   # game = 被评工程 v0.3 克隆
git diff --exit-code -- solution/
python3 tools/check_trajectory.py --game game
```

字段级说明见 `solution/README.md`；本次实测命令与原始输出见 `verification-record.md`。
