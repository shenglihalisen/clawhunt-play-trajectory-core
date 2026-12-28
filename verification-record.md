# 实测验证记录 — clawhunt-play-trajectory v0.3

执行时间：2026-12-28 20:18–20:20（Asia/Shanghai）。
执行位置：仓库根目录 `deliverables/play-trajectory`（Windows PowerShell 7.4.22）。
以下均为本机**实际运行的命令与原始输出**（stdout/stderr 原样粘贴；唯一格式处理是省略了重复的空行）。

## 1. 环境与版本

```text
PowerShell=7.4.22
node --version
v24.22.3

& $py --version        # $py = C:\Users\小蛋糕\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe
Python 3.12.14

git --version
git version 2.56.0.windows.2

cmd /c ver

Microsoft Windows [Version 10.0.26300.10251]
```

Node 可执行文件为 `C:\Program Files\nodejs\node.exe`。`sha256sum` 不在 PATH，使用 Git for Windows 自带的 `C:\Program Files\Git\usr\bin\sha256sum.exe`。

## 2. 被回放的引擎版本固定（v0.3）

本地引擎克隆目录 `../lost-and-found` 即公开仓库 `https://github.com/shenglihalisen/clawhunt-game-lost-and-found` 的 tag `v0.3`。

```text
> git -C ../lost-and-found rev-parse HEAD
a60f998b48a6018ad12c244c026cd3c858eb361c

> git -C ../lost-and-found describe --tags --exact-match HEAD
v0.3

> git -C ../lost-and-found status --porcelain
（无输出，工作树干净，exit 0）
```

引擎自带的静态校验器：

```text
> & $py ../lost-and-found/tools/verify.py
{
  "package": "lost-and-found",
  "required_files": 17,
  "external_urls": 0,
  "errors": [],
  "passed": true
}
exit=0
```

## 3. 生成器独立运行两次（真实执行引擎）

```powershell
$base = Join-Path $env:TEMP 'clawhunt-pt-16703'
node tools/record_trajectory.js "$base\runA\trajectory" ../lost-and-found
node tools/record_trajectory.js "$base\runB\trajectory" ../lost-and-found
```

原始输出（runA）：

```text
TRAJECTORY={"package":"clawhunt-play-trajectory","package_version":"0.3.0","tag":"v0.3","game_repo":"https://github.com/shenglihalisen/clawhunt-game-lost-and-found","game_tag":"v0.3","game_commit":"a60f998b48a6018ad12c244c026cd3c858eb361c","game_source_file":"src/game.js","game_source_sha256":"5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f","seed":20261227,"fps":60,"decision_interval_frames":10,"rows":22,"frames_simulated":220,"table_frames":600,"items_handled":10,"final_score":1155,"final_sat":90,"final_phase":"done","scenes":["S02_SORT","S03_MATCH"],"table_scenes":["S02_SORT","S03_MATCH","S04_SETTLE"],"action_types":["chooseCategory","chooseClaim"],"wrong_actions":2,"three_elements_aligned":true,"outputs_sha256":{"trajectory.jsonl":"0c316368bae60d1375a6a548b7700765aa335b454189b5c71a9e41f6b2d08bfe","trajectory-frames.csv":"e616749be7236e201fc0bb6ac471a3d25554ea65229247393daaa6d18d7acf5d"}}
WROTE=C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runA\trajectory.jsonl,C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runA\trajectory-frames.csv,C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runA\trajectory-summary.json
ELAPSED_MS=11
exit=0
```

原始输出（runB）：

```text
TRAJECTORY={"package":"clawhunt-play-trajectory","package_version":"0.3.0","tag":"v0.3","game_repo":"https://github.com/shenglihalisen/clawhunt-game-lost-and-found","game_tag":"v0.3","game_commit":"a60f998b48a6018ad12c244c026cd3c858eb361c","game_source_file":"src/game.js","game_source_sha256":"5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f","seed":20261227,"fps":60,"decision_interval_frames":10,"rows":22,"frames_simulated":220,"table_frames":600,"items_handled":10,"final_score":1155,"final_sat":90,"final_phase":"done","scenes":["S02_SORT","S03_MATCH"],"table_scenes":["S02_SORT","S03_MATCH","S04_SETTLE"],"action_types":["chooseCategory","chooseClaim"],"wrong_actions":2,"three_elements_aligned":true,"outputs_sha256":{"trajectory.jsonl":"0c316368bae60d1375a6a548b7700765aa335b454189b5c71a9e41f6b2d08bfe","trajectory-frames.csv":"e616749be7236e201fc0bb6ac471a3d25554ea65229247393daaa6d18d7acf5d"}}
WROTE=C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runB\trajectory.jsonl,C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runB\trajectory-frames.csv,C:\Users\小蛋糕\AppData\Local\Temp\clawhunt-pt-16703\runB\trajectory-summary.json
ELAPSED_MS=13
exit=0
```

`ELAPSED_MS` 只打印到 stdout，不写入任何产物。两次 stdout 的 `TRAJECTORY` 行完全一致。

## 4. 两次运行与仓库内产物的 SHA-256 逐字节比对

```powershell
Get-FileHash "$base\runA\trajectory.jsonl","$base\runA\trajectory-frames.csv","$base\runA\trajectory-summary.json" -Algorithm SHA256 | ForEach-Object { $_.Hash.ToLower() }
Get-FileHash "$base\runB\trajectory.jsonl","$base\runB\trajectory-frames.csv","$base\runB\trajectory-summary.json" -Algorithm SHA256 | ForEach-Object { $_.Hash.ToLower() }
```

原始输出：

```text
== sha256 runA ==
0c316368bae60d1375a6a548b7700765aa335b454189b5c71a9e41f6b2d08bfe
e616749be7236e201fc0bb6ac471a3d25554ea65229247393daaa6d18d7acf5d
9ec3acd989227138a052eae22e35ff7becd3324c8cb906fd579a835e0573cdaa
== sha256 runB ==
0c316368bae60d1375a6a548b7700765aa335b454189b5c71a9e41f6b2d08bfe
e616749be7236e201fc0bb6ac471a3d25554ea65229247393daaa6d18d7acf5d
9ec3acd989227138a052eae22e35ff7becd3324c8cb906fd579a835e0573cdaa
== byte compare A/B/committed ==
trajectory.jsonl: A==B:True A==committed:True
trajectory-frames.csv: A==B:True A==committed:True
trajectory-summary.json: A==B:True A==committed:True
```

三行依次对应 `trajectory.jsonl`、`trajectory-frames.csv`、`trajectory-summary.json`。结论：两次独立运行的三份产物彼此字节相同，且与仓库 `solution/` 内提交的版本字节相同。

## 5. 独立校验器（15 项断言，不依赖生成器内部状态）

```text
> & $py tools/check_trajectory.py --game ../lost-and-found
[PASS] summary.json matches pinned expectations | rows=22 frames_simulated=220 table_frames=600 items_handled=10 final_score=1155 final_sat=90 final_phase=done wrong_actions=2 three_elements_aligned=true
[PASS] trajectory.jsonl parses as 22 action events | lines=22 parsed=22
[PASS] every event carries frame/timestamp_ms/scene_id/item_id/action/screen/result | screen fields=7 result fields=5
[PASS] event frames are 0,10,...,210 and timestamps follow frame*1000/60 | frames=0..210 step=10 first_ts=0 last_ts=3500
[PASS] three elements aligned inside every event (screen=before, action, result=after) | 22/22 events; three_elements_aligned=true
[PASS] state continuity: each result equals the next event's screen; final state is (1155, 90, 10, done) | 0 -> ... -> 1155, sat 100 -> 90, handled 0 -> 10
[PASS] outcomes cover correct and error branches | sort_ok=10 sort_wrong=2 return_ok=10 total=22
[PASS] trajectory-frames.csv header is the documented 15-column schema | columns=15
[PASS] frame table has exactly 600 data rows with no empty field | data_rows=600 fields_per_row=15
[PASS] every frame row is consistent: 22 action frames, 189 in-round hold frames, 389 settled tail frames | action_frames=22 hold_frames=189 tail_frames=389 (frames 211..599 = S04_SETTLE done)
[PASS] HUD counters are monotonic across all 600 frames | hud_done 0->10, hud_score 0->1155, hud_sat 100->90, hud_day 1->2
[PASS] table locates version v0.3 and scenes S02_SORT / S03_MATCH / S04_SETTLE across phases sort / claim / done | scenes=S02_SORT,S03_MATCH,S04_SETTLE phases=claim,done,sort
[PASS] summary.outputs_sha256 matches the committed bytes of both generated files | jsonl=0c316368bae60d13 csv=e616749be7236e20
[PASS] generated artefacts are UTF-8 with LF line endings and a final newline | jsonl_bytes=7668 csv_bytes=72152
[PASS] game source is the pinned v0.3 engine (commit a60f998, src/game.js sha256 matches) | src/game.js sha256=5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f
RESULT: 15/15 checks passed, 0 failed
checker_exit=0
```

## 6. 包内文件完整性（SHA-256 清单）

```text
> & 'C:\Program Files\Git\usr\bin\sha256sum.exe' -c CHECKSUMS.sha256
.gitattributes: OK
CHECKLIST.md: OK
LICENSE: OK
MANIFEST.md: OK
PROVENANCE.md: OK
README.md: OK
REVIEW.md: OK
SUPPLY.md: OK
brief.md: OK
inputs/replay-spec.md: OK
rubric.md: OK
solution/README.md: OK
solution/trajectory-frames.csv: OK
solution/trajectory-summary.json: OK
solution/trajectory.jsonl: OK
tools/check_trajectory.py: OK
tools/record_trajectory.js: OK
verification-evidence.json: OK
sha256sum_exit=0
```

`CHECKSUMS.sha256` 覆盖除自身与本记录之外的 18 个文件；本记录不参与哈希，故追加本记录不改变任何被覆盖文件。

## 7. 提交后产物未被改写的检查

```text
> git diff --exit-code -- solution/
solution_diff_exit=0
```

即工作树 `solution/` 与提交内容逐字节一致。

## 8. 边界与未声称事项

- 轨迹来自对固定版本 `v0.3` 引擎源码的真实执行（Node `vm` 加载 `src/game.js`，DOM/canvas 为最小 stub）；**不是**浏览器像素级录屏，也没有声称做过 GUI 像素比对。`state_key` 是确定性逻辑状态键，不是像素哈希。
- 公开引擎仓库的旧版本与旧轨迹未被改写；本包只新增 v0.3 的产物与说明。
- 可复现性结论限定于本记录所列环境与固定输入；其他 Node/OS 版本未逐一测试。
