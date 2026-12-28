# 原始需求：商业化上线项目 · 游玩轨迹（游戏类评测素材）

## 委托背景

本单为 ClawHunt 订单 #16703（`[客户代发] B3 游玩轨迹·商业化上线项目·中等·#07691`）。订单把「游玩轨迹」归入游戏类评测素材：画面·操作·结果按时间对齐的录制，须关联版本与场景；同时要求交付材料附结构/格式说明、写明可供量、附来源与授权说明。

本方案基于我方原创、公开可运行的 HTML5 游戏「失物招领站」v0.3，按固定种子 `20261227` 确定性回放完整一局（10 件失物），产出 22 条动作事件与 600 帧逐帧对齐表。画面状态（HUD 得分/天数/进度/满意度、当前失物、阶段、版本化状态键）、操作（分类/认领及时间戳）、结果（得分、满意度、进度、阶段迁移与 outcome）三层按帧对齐；任何复核者可用随包生成器从公开游戏仓库的固定版本逐字节复现。本交付是结构化逻辑帧轨迹，不含视频或像素截图（见 `REVIEW.md` 残余边界）。

## 需求拆解（R1–R10）

| 编号 | 需求 | 判定方式（实测证据） |
|---|---|---|
| R1 | 轨迹三要素（画面/操作/结果）按时间与帧号对齐 | `trajectory.jsonl` 22 行，每行同时含 `frame`、`timestamp_ms`、`screen`、`action`、`result`；校验器 15/15 通过 |
| R2 | 逐帧采样 600 帧（60 fps × 10 s） | `trajectory-frames.csv` 1 表头 + 600 数据行，`frame` 0–599，时间戳 `frame×1000/60` |
| R3 | 关联版本 tag 与场景 ID | 汇总记录 `game_tag=v0.3`、`game_commit=a60f998…`；每帧带 `scene_id`（S02_SORT / S03_MATCH / S04_SETTLE）与 `state_key=lostfound:v0.3:…` |
| R4 | 覆盖完整一局 10 件失物 | `items_handled=10`，`final_score=1155`，`final_phase=done` |
| R5 | 含正确与错误两类操作，结果可区分 | `sort_ok=10`、`sort_wrong=2`、`return_ok=10`；`wrong_actions=2`，`final_sat=90` |
| R6 | 画面状态含 HUD 数值、当前失物、阶段与版本化状态键 | `screen` 7 字段：`hud_score,hud_day,hud_done,hud_sat,item_name,phase,state_key`；CSV 对应 7 列逐帧有值 |
| R7 | 操作含具体动作与参数（分类类别/认领人） | `action` 为 `chooseCategory:<cat>` 或 `chooseClaim:<owner>`；非动作帧为 `hold` |
| R8 | 结果含动作后的得分、满意度、进度与阶段及归类 | `result{score,sat,pos,phase,outcome}`；结果与下一事件画面状态连续 |
| R9 | 全部为合成数据、可追溯、可复现 | `node tools/record_trajectory.js solution/trajectory game` 重跑后 `git diff --exit-code -- solution/` 为空；三个输出文件字节级一致 |
| R10 | 附结构/格式说明、可供量与授权 | `README.md`、`solution/README.md`、`inputs/replay-spec.md`、`SUPPLY.md`、`PROVENANCE.md`、`LICENSE` |

## 合规边界

轨迹数据由公开的原创游戏引擎按固定种子合成；全部物品、姓名、金额、分数为虚构合成值，不含真实玩家个人信息、真实生产数据、有效凭证或第三方受限素材。授权覆盖 AI 模型训练与评测并允许改写加工。
