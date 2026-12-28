# 文件清单、格式与用途

全部文本文件为 UTF-8（无 BOM）、LF 换行、末尾有换行符；由 `.gitattributes` 固定 `eol=lf`。无二进制依赖、无第三方包。

| 路径 | 格式 | 用途 |
|---|---|---|
| `README.md` | Markdown | 交付总览：是什么、包含什么、目录、快速复现、验收标准对照、环境与边界 |
| `brief.md` | Markdown | 订单背景、需求拆解 R1–R10 与判定证据、合规边界 |
| `inputs/replay-spec.md` | Markdown | 回放规格：被评工程固定身份、种子/时间基准、动作策略、对齐口径、场景阶段映射 |
| `solution/README.md` | Markdown | 结构与格式说明：三份数据文件逐字段含义、逐帧规则、汇总字段、复现与校验命令 |
| `solution/trajectory.jsonl` | UTF-8 JSON Lines（22 行） | 22 条动作事件，每行动作前 `screen` + `action` + 动作后 `result`，帧 0..210 步长 10 |
| `solution/trajectory-frames.csv` | UTF-8 CSV（1 表头 + 600 数据行，15 列） | 60 fps × 10 s 逐帧对齐表：动作帧、局内保持帧、终局 `S04_SETTLE` 保持帧 |
| `solution/trajectory-summary.json` | JSON（UTF-8，2 空格缩进） | 版本/引擎固定信息、计数、场景、outcome 汇总、输出文件 SHA-256 |
| `tools/record_trajectory.js` | JavaScript（Node.js ≥ 18，CommonJS，标准库） | 确定性轨迹生成器：校验引擎源哈希、以最小 DOM/Canvas 桩真实执行 `src/game.js`、固定策略回放并写出三份产物 |
| `tools/check_trajectory.py` | Python 3（≥ 3.8，标准库） | 独立校验器：不调用生成器，15 项断言覆盖格式、对齐、状态链、帧表、哈希、固定引擎 |
| `rubric.md` | Markdown | 可判定的质量 rubric：V1–V4、F1–F6、Q1–Q5 及反向检查 |
| `CHECKLIST.md` | Markdown | 订单四条验收标准（含 2a/2b/1a）→ 交付证据 → 复核命令与实测结果 |
| `SUPPLY.md` | Markdown | 同类可供量：≥10 套、题材列表、交付周期、一致性口径、本单数量 |
| `PROVENANCE.md` | Markdown | 来源清单、许可证（MIT + CC0-1.0）、授权范围（含 AI 训练评测与改写）、可追溯链 |
| `REVIEW.md` | Markdown | 质量自审：7 项已修复问题、最终实测、合规复核、残余边界 |
| `verification-record.md` | Markdown（含原始命令输出） | 本次实际运行的命令、环境版本、退出码与原始 stdout/stderr |
| `verification-evidence.json` | JSON | 机器可读的证据摘要：环境、引擎固定信息、轨迹计数、哈希、检查结果 |
| `CHECKSUMS.sha256` | GNU coreutils 校验清单（`<sha256>  <相对路径>`） | 覆盖除自身与 `verification-record.md`（该记录报告本清单的校验结果）外的全部受控文件；`sha256sum -c CHECKSUMS.sha256` 复核 |
| `LICENSE` | 纯文本 | MIT（生成器、校验器、文档）+ CC0-1.0（轨迹数据）许可声明 |
| `.gitattributes` | Git 配置文本 | `* text=auto eol=lf`，保证跨平台检出保持 LF、哈希稳定 |
| `MANIFEST.md` | Markdown | 本文件：文件清单、格式与用途 |
| `.git/` | Git 仓库元数据 | 版本历史与 tag（`v0.3` 为本交付版本） |

不包含：游戏工程源码（在公开仓库 `clawhunt-game-lost-and-found`，tag `v0.3`）、视频/截图、真实个人数据、任何凭证或密钥。
