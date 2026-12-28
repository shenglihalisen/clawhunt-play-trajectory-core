# 来源与授权说明

## 1. 来源清单

| 类别 | 具体文件/对象 | 来源 | 许可证 |
|---|---|---|---|
| 确定性轨迹生成器 | `tools/record_trajectory.js` | 本次交付原创编写；仅用 Node.js 标准库，执行公开原创引擎的固定版本 | MIT |
| 独立校验器 | `tools/check_trajectory.py` | 本次交付原创编写；仅用 Python 标准库 | MIT |
| 文档、规格与证据 | `README.md`、`brief.md`、`rubric.md`、`CHECKLIST.md`、`SUPPLY.md`、`PROVENANCE.md`、`REVIEW.md`、`MANIFEST.md`、`inputs/replay-spec.md`、`solution/README.md`、`verification-record.md`、`verification-evidence.json`、`LICENSE` | 本次交付原创编写 | MIT（文档/证据）；随附数据部分 CC0-1.0 |
| 轨迹数据 | `solution/trajectory.jsonl`、`solution/trajectory-frames.csv`、`solution/trajectory-summary.json` | 由我方原创游戏引擎（下）按固定种子 `20261227` 确定性合成 | CC0-1.0 |
| 被评游戏工程 | `https://github.com/shenglihalisen/clawhunt-game-lost-and-found`，tag `v0.3`，commit `a60f998b48a6018ad12c244c026cd3c858eb361c`，录制源 `src/game.js`（SHA-256 `5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f`） | 我方原创、公开可查；含自绘 SVG 图标与设计文档 | MIT（代码）+ CC0-1.0（素材/数据），详见该仓库 `LICENSE`、`PROVENANCE.md` |

本仓库不内嵌游戏工程源码，仅以公开仓库的 tag + commit + 源文件 SHA-256 三重固定被评对象；`LICENSE` 为本交付包许可声明。

## 2. 授权范围

- 以上全部交付内容（轨迹数据、生成器、校验器、文档）授权用于 **AI 模型训练与评测**，并允许改写、加工、再分发与衍生创作；商用与再许可按 MIT / CC0-1.0 条款执行（CC0 数据无署名要求；MIT 代码保留版权与许可声明）。
- 数据为固定种子确定性回放：物品名、认领人姓名（如“罗同学”“林同学”等）、地点、分数均为虚构合成值，不对应真实个人或真实交易。
- 不含真实玩家个人信息、真实生产数据、有效凭证（账号、密码、API 密钥等）、无权对外交付的第三方内容或受限素材；生成器与校验器不联网、无第三方依赖、无嵌入的第三方代码。
- 我方保证对上述原创内容有处分权，授权不侵犯第三方权利；若被评游戏仓库的许可声明与本文件有出入，以该仓库内 `LICENSE` 原文为准，本包不包含其源码。

## 3. 可追溯链

1. 被评工程公开仓库 tag `v0.3` → commit `a60f998…` → `src/game.js` SHA-256 `5e7825ad…a80f`。
2. 生成器启动时重算源文件哈希，等于上值才录制；`trajectory-summary.json` 记录同一组值。
3. 固定种子 `20261227` + 固定动作策略 → 22 条事件、600 帧表 → `outputs_sha256` 记录两个输出哈希。
4. `CHECKSUMS.sha256` 覆盖全部受控文件；`verification-record.md` 保留本次实际运行的命令与原始输出。
