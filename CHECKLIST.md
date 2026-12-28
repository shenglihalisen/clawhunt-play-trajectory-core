# 逐条验收清单（对应订单四条标准）

环境：Windows 11 专业版；Node.js v24.22.3；Python 3.12.14；git 2.56.0.windows.2。下列命令均实际运行，原始输出见 `verification-record.md`。

| # | 验收标准 | 交付证据 | 复核命令 → 实测结果 | 结论 |
|---|---|---|---|---|
| 1 | 交付一套「商业化上线项目·游玩轨迹」材料 | 固定种子 `20261227` 完整一局：`solution/trajectory.jsonl`（22 条动作事件）、`solution/trajectory-frames.csv`（600 帧）、`solution/trajectory-summary.json`；生成器 `tools/record_trajectory.js`、校验器 `tools/check_trajectory.py`；文档齐全 | `python3 tools/check_trajectory.py --game game` → `RESULT: 15/15 checks passed, 0 failed` | 是 |
| 1a | 附结构/格式说明 | `README.md`（总览、快速开始、验收对照）；`solution/README.md`（每个文件、JSONL/CSV/JSON 逐字段含义、帧类型规则、状态键格式、复现命令）；`inputs/replay-spec.md`（种子、策略、时间基准、对齐口径、场景映射）；`MANIFEST.md`（全部文件格式与用途） | 阅读上述文件；字段名与实际产物逐项一致（校验器按键集合断言） | 是 |
| 2 | 工程能运行 | 公开被评工程 `https://github.com/shenglihalisen/clawhunt-game-lost-and-found` tag `v0.3`，commit `a60f998b48a6018ad12c244c026cd3c858eb361c`，`src/game.js` SHA-256 `5e7825ad…a80f`；生成器在 Node 中真实执行该源文件，经 `reset/chooseCategory/chooseClaim` 跑完整局；游戏仓库自带静态校验 `tools/verify.py` 实测 `passed=true` | `git -C game rev-parse HEAD` → `a60f998b…`；`node tools/record_trajectory.js solution/trajectory game` → 退出码 0，`TRAJECTORY={…}`；`python3 game/tools/verify.py` → `"passed": true, "errors": []` | 是 |
| 2a | 轨迹三要素可对齐 | 每事件 `screen`（动作前 7 字段）/`action`/`result`（动作后 5 字段）同帧同时间戳；结果→下一画面状态连续；帧表动作帧、保持帧、终局帧逐列一致 | 校验器 `[PASS] three elements aligned…22/22`、`[PASS] state continuity…`、`[PASS] every frame row is consistent…22/22/189/389` | 是 |
| 2b | 评审可定位到版本场景 | 每个事件/帧带 `scene_id`（S02_SORT / S03_MATCH / S04_SETTLE）、`phase`（sort/claim/done）与 `state_key=lostfound:v0.3:item=<id>:phase=<phase>:score=<score>`；汇总含 `game_tag`、`game_commit`、`game_source_sha256`、`scenes`、`table_scenes` | 校验器 `[PASS] table locates version v0.3 and scenes…`；`[PASS] game source is the pinned v0.3 engine…`；`inputs/replay-spec.md` §4 对照 `game/design/scenes.md` | 是 |
| 3 | 写明可供量 | `SUPPLY.md`：同框架可稳定供给 ≥10 套不同题材游玩轨迹，每套 1–2 天，单套含 600 帧表、动作 JSONL、汇总校验与独立生成器，关联独立工程 tag 与场景；当前已交付 1 套 | 阅读 `SUPPLY.md` | 是 |
| 4 | 附来源与授权说明 | `PROVENANCE.md` 表列明：原创生成器/校验器/文档 MIT；轨迹数据 CC0-1.0；被评游戏工程 MIT + CC0-1.0（公开 tag/commit）；授权覆盖 AI 训练评测与改写加工；无真实个人信息/生产数据/有效凭证/第三方受限素材。`LICENSE` 为 MIT + CC0 声明 | 阅读 `PROVENANCE.md`、`LICENSE`；游戏仓库 `LICENSE` 与 `PROVENANCE.md` 一致 | 是 |
| 5 | 可复现与完整性（支撑项） | 两次独立重跑输出到不同前缀，三个文件 SHA-256 两两一致；与仓库提交版本 `git diff --exit-code` 为空；`CHECKSUMS.sha256` 覆盖全部受控文件 | `sha256sum` 比对三对哈希全相同；`git diff --exit-code -- solution/` 退出码 0；`sha256sum -c CHECKSUMS.sha256` 全部 OK | 是 |

结论：四条验收标准及支撑项全部满足，无未关闭的高/中优先级问题；已知边界（逻辑帧非像素录像、被评工程独立仓库托管）在 `README.md` 与 `REVIEW.md` 明确披露。
