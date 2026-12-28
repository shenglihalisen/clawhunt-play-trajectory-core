# 验收 rubric（逐项可判定 是 / 否）

对应订单四条验收标准：①材料与结构/格式说明；②工程能运行、轨迹三要素对齐、可定位版本场景；③可供量；④来源与授权。下列 V/F/Q 项给出可机器或人工判定的条件，实测均通过（`verification-record.md`）。

## 一、画面状态与表格（Visual / Data shape）

| 编号 | 达标条件（是/否） | 复核方法 | 实测 |
|---|---|---|---|
| V1 | `trajectory.jsonl` 每行 `screen` 恰有 7 个非空字段：`hud_score,hud_day,hud_done,hud_sat,item_name,phase,state_key` | 逐行检查键集合与非空 | 是（22/22） |
| V2 | `trajectory-frames.csv` 表头为规定的 15 列，恰有 600 个数据行、每行 15 个非空字段 | 独立解析 CSV | 是（1+600 行） |
| V3 | HUD 随进度单调合理：`hud_done` 0→10、`hud_score` 0→1155 不下降，`hud_sat` 100→90 不上升，`hud_day` 1→2；终局 `done` | 独立校验器逐帧比较 | 是 |
| V4 | 帧表三类帧齐全且逐列正确：22 动作帧（0,10,…,210）、189 局内保持帧（`hold/none`）、389 终局保持帧（211–599，`S04_SETTLE`、`item_id=0`、`item_name=今日已完成`、`phase=done`、`result_score=1155`） | 独立校验器逐行比对期望行 | 是 |

## 二、操作、结果与对齐（Functional）

| 编号 | 达标条件（是/否） | 复核方法 | 实测 |
|---|---|---|---|
| F1 | `action` 仅含 `chooseCategory:<cat>`（`cat ∈ umbrella/stationery/electronics/keys`）与 `chooseClaim:<owner>`；CSV 非动作帧为 `hold` | 逐行正则检查 | 是（动作事件 22） |
| F2 | 每个动作事件同时记录动作前 `screen`、动作 `action`、动作后 `result`，`frame` 与 `timestamp_ms` 自洽 | 独立校验器检查键集合、帧号 0..210 步长 10、`timestamp_ms=round(frame*1000/60,2)` | 是（22/22，末帧 3500） |
| F3 | 状态链连续：事件 i 的 `result(score,sat,pos,phase)` = 事件 i+1 的 `screen(hud_score,hud_sat,hud_done,phase)`；首态 `(0,100,0,sort)`、末态 `(1155,90,10,done)` | 独立校验器 | 是 |
| F4 | 正确与错误分支均有真实结果：`sort_ok=10`、`sort_wrong=2`、`return_ok=10`；`wrong_actions=2` | 统计 `result.outcome` 与 summary | 是 |
| F5 | 每条状态可定位版本与场景：`scene_id` 仅取 `S02_SORT/S03_MATCH/S04_SETTLE`；`state_key=lostfound:v0.3:item=<id>:phase=<phase>:score=<hud_score>` 与同行字段一致；汇总 `scenes`/`table_scenes` 与实际一致 | 独立校验器 + `design/scenes.md` | 是 |
| F6 | 动作帧与保持帧的 `event/result_score/result_sat` 语义正确：动作帧取动作后结果；保持帧 `result_*` 等于当前 HUD | 独立校验器逐帧比对 | 是 |

## 三、定量与可复现（Quantitative / Reproducible）

| 编号 | 达标条件（是/否） | 复核方法 | 实测 |
|---|---|---|---|
| Q1 | `rows=22`、`frames_simulated=220`、`table_frames=600`、`items_handled=10`、`final_score=1155`、`final_sat=90`、`final_phase=done` | `trajectory-summary.json` + 独立校验器 | 是 |
| Q2 | `three_elements_aligned=true` 且每个事件三要素非空、时间戳为数值 | 同上 | 是 |
| Q3 | `summary.outputs_sha256` 等于实际 `trajectory.jsonl` 与 `trajectory-frames.csv` 的 SHA-256 | 重算哈希 | 是 |
| Q4 | 两次独立运行生成器，三个输出文件（jsonl/csv/summary）逐字节一致 | 两次输出到不同前缀，`sha256sum` 比对；`git diff --exit-code` 为空 | 是 |
| Q5 | 生成器与校验器仅用标准库、零第三方依赖、不发起网络请求；生成器启动时校验被钉住游戏源文件 SHA-256 | 阅读源码 + 实跑 + 校验器最后一项 `[PASS]` | 是 |

## 四、反向检查（缺失或篡改应被检出）

- 删除 `solution/trajectory.jsonl` 或 `trajectory-frames.csv`：校验器无法读取、以非零退出码失败（V1/V2 不通过）。
- 将任一 `result` 改为与下一 `screen` 不一致、或把终局帧改回 `claim/1044`：F3/V4 报 `[FAIL]`。
- 用非固定版本 `src/game.js`（哈希不符）：生成器拒绝录制并退出码 2；校验器 `--game` 项 `[FAIL]`。
- 修改任一受控文件而不更新 `CHECKSUMS.sha256`：`sha256sum -c CHECKSUMS.sha256` 报 FAILED。
