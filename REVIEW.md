# 质量自审报告（失物招领站 v0.3 · 游玩轨迹）

- 审查对象：本仓库 v0.3 交付（`tools/record_trajectory.js`、`tools/check_trajectory.py`、`solution/` 三份产物、`inputs/replay-spec.md` 及全部文档）。
- 审查日期：2026-12-28。
- 审查方法：① 把包克隆到隔离目录、按 README 命令从零复现；② 生成器输出到两个不同临时前缀，比对三个文件的 SHA-256；③ 独立校验器逐事件、逐帧断言（不复用生成器逻辑）；④ 核对被评工程 tag/commit/源文件哈希与游戏自带 `tools/verify.py`；⑤ 逐份文档对照实际字段与数值。
- 审查结论：发现并修复 7 项问题（2 高、3 中、2 低），最终独立校验 **15/15 通过**，被评工程静态校验 `passed=true`，两次独立重跑字节一致，无未关闭的高/中优先级缺陷。

## 一、发现与修复

| 编号 | 级别 | 发现（修复前） | 处理 | 状态 |
|---|---|---|---|---|
| R-01 | 高 | 生成器写死读取工作区相对路径 `deliverables/lost-and-found/src/game.js`，匿名评审克隆本包后按 README 运行报 `ENOENT`，无法复现 | 重写参数解析：第二个参数可为 `src/game.js` 文件、游戏仓库根目录（`<dir>/src/game.js`）或原工作区根目录；克隆到隔离目录实测 `node tools/record_trajectory.js solution/trajectory game` 成功并复现字节一致 | 已修复 |
| R-02 | 高 | 帧表帧 211–599 错误复用最后动作前的 `claim` 状态（`S03_MATCH`, `hud_score=1044`），而引擎终局为 `done`（1155）；局内保持帧的 `result_score/result_sat` 误用下一动作结果 | 生成器改为：保持帧取下一事件 `screen` 且 `result_*` 等于当前 HUD；终局 389 帧独立构造为 `S04_SETTLE/item_id=0/done/1155/90/10/今日已完成`。独立校验器逐帧比对 600 行全部通过 | 已修复 |
| R-03 | 中 | `trajectory-summary.json` 含墙钟字段 `elapsed_ms`，两次运行汇总字节不同，违背「全部产物确定性」 | 汇总移除耗时字段，`ELAPSED_MS=` 仅打印到 stdout；两次独立运行三文件哈希全同 | 已修复 |
| R-04 | 中 | 字段 `canvas_hash` 实为逻辑状态字符串，文档却称「Canvas 指纹/像素哈希」，名实不符 | 更名并重构为版本化 `state_key=lostfound:v0.3:item=<id>:phase=<phase>:score=<score>`，文档、rubric、brief 全部改称「确定性逻辑状态键，不是像素哈希」 | 已修复 |
| R-05 | 中 | 文档声称覆盖 `S01_RECEIVE` 且将 `S04_SETTLE` 仅作描述；与实际 `scene_id` 不符，易误导评审 | 按引擎真实阶段重写：动作场景仅 `S02_SORT/S03_MATCH`，终局帧为 `S04_SETTLE`；`S01_RECEIVE` 是常驻传送带背景层，不取为 `scene_id`，明确披露不覆盖 | 已修复 |
| R-06 | 低 | 文档含过时 tag 列表、旧字段名、旧复现命令，`MANIFEST` 用途为空泛「见 README」 | 重写 README、solution/README、replay-spec、rubric、CHECKLIST、SUPPLY、PROVENANCE、MANIFEST，逐字段逐文件说明；新增 `.gitattributes` 统一 LF | 已修复 |
| R-07 | 低 | 缺少不依赖生成器的第三方校验，只有自报汇总 | 新增 `tools/check_trajectory.py`（Python 标准库，15 项断言，含固定引擎源哈希），实跑 `RESULT: 15/15 checks passed, 0 failed` | 已修复 |

## 二、最终一致性实测（原始输出见 `verification-record.md`）

- 环境：Windows 11 专业版，Node.js v24.22.3，Python 3.12.14，git 2.56.0.windows.2。
- 被评工程：`git -C game rev-parse HEAD` = `a60f998b48a6018ad12c244c026cd3c858eb361c`，tag `v0.3`；`src/game.js` SHA-256 = `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f`。
- 游戏自带校验 `python game/tools/verify.py`：`"passed": true`，`"errors": []`。
- 两次独立生成（临时前缀 `runA`、`runB`）输出三个文件 SHA-256 两两相同；与仓库 `solution/` 文件相同；`git diff --exit-code -- solution/` 为空。
- 独立校验 15 项：汇总固定值、22 行解析、键集合、帧号/时间戳、三要素非空、状态链连续、outcome 计数、CSV 表头、600 行无空字段、三类帧逐行一致、HUD 单调、场景/阶段/版本定位、输出哈希、LF/末尾换行、固定引擎源哈希。
- 文档中数值与实际产物交叉核对：`rows=22`、`frames_simulated=220`、`table_frames=600`、`items_handled=10`、`final_score=1155`、`final_sat=90`、`wrong_actions=2`、`sort_ok=10`、`sort_wrong=2`、`return_ok=10`。

## 三、合规与授权复核

生成器、校验器与文档原创 MIT；轨迹数据 CC0-1.0；被评游戏工程为公开原创仓库（MIT + CC0-1.0）。生成器与校验器零第三方依赖、不发起网络请求；轨迹由公开引擎固定种子合成，物品、姓名、分数均为虚构，不含真实玩家个人信息、生产数据、有效凭证或第三方受限素材。授权覆盖 AI 训练评测并允许改写加工（详见 `PROVENANCE.md`、`LICENSE`）。

## 四、残余边界（明确披露，不夸大）

1. **逻辑帧，不是像素录像**：`screen`/HUD 是引擎真实状态的结构化映射，`state_key` 是逻辑状态键；本交付不含 MP4、PNG 截图或 Canvas 像素哈希。适合做状态级对齐、行为/结果评测；不适用于需要真实视觉画面的评测。
2. **自动脚本策略，不是真人玩家**：22 个动作由固定策略产生（含 2 次故意错误），不代表真人多样性或主观体验评分；同一框架可扩展不同题材与策略（见 `SUPPLY.md`）。
3. **被评工程独立托管**：游戏源码在另一公开仓库，以 tag + commit + 源文件 SHA-256 固定；离线环境需先克隆该仓库，不能仅凭本仓库重跑生成器。
4. **校验范围**：独立校验器证明内部一致性、确定性、版本定位与固定引擎哈希，不评价游戏可玩性、美术或音效；游戏浏览器渲染质量由其自身仓库的 `REVIEW.md` 披露。
5. **可供量是产能承诺**：本单实交 1 套；`SUPPLY.md` 的 ≥10 套为同框架可接产能，并非已预制的 10 套成品。
