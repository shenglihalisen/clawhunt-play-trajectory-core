#!/usr/bin/env python3
"""Independent verifier for the clawhunt-play-trajectory package (stdlib only).

It does not import or re-run the recorder. It reads the committed artefacts
(solution/trajectory.jsonl, solution/trajectory-frames.csv,
solution/trajectory-summary.json) and checks the invariants that make the
three trajectory elements (screen / action / result) frame-aligned, plus the
pinned identity of the game engine when --game is supplied.

Usage (from the package root):
    python3 tools/check_trajectory.py --game game
    python3 tools/check_trajectory.py --game ../clawhunt-game-lost-and-found
    python3 tools/check_trajectory.py                 # artefacts only
Exit code 0 = every check passed, 1 = at least one check failed.
"""
import argparse
import csv
import hashlib
import io
import json
import re
import sys
from collections import Counter
from pathlib import Path

EXPECTED = {
    "package": "clawhunt-play-trajectory",
    "package_version": "0.3.0",
    "tag": "v0.3",
    "game_tag": "v0.3",
    "game_commit": "a60f998b48a6018ad12c244c026cd3c858eb361c",
    "game_source_sha256": "5e7825ada17101784e4fb1b398c0f25b5d358f44779ae04653936a0f9199a80f",
    "seed": 20261227,
    "fps": 60,
    "decision_interval_frames": 10,
    "rows": 22,
    "frames_simulated": 220,
    "table_frames": 600,
    "items_handled": 10,
    "final_score": 1155,
    "final_sat": 90,
    "final_phase": "done",
    "wrong_actions": 2,
    "three_elements_aligned": True,
}
SCREEN_KEYS = ["hud_score", "hud_day", "hud_done", "hud_sat", "item_name", "phase", "state_key"]
RESULT_KEYS = ["score", "sat", "pos", "phase", "outcome"]
CSV_HEADER = ["frame", "timestamp_ms", "scene_id", "item_id", "hud_score", "hud_day", "hud_done",
              "hud_sat", "item_name", "phase", "state_key", "action", "event", "result_score", "result_sat"]
ACTION_RE = re.compile(r"^choose(Category:(umbrella|stationery|electronics|keys)|Claim:\S+)$")
STATE_KEY_RE = re.compile(r"^lostfound:v0\.3:item=(\d+):phase=(sort|claim|done):score=(\d+)$")
TAIL_START = 211  # first frame after the last decision (frame 210)


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def main():
    ap = argparse.ArgumentParser(description="Independent verifier for the play-trajectory package")
    ap.add_argument("--game", help="path to the pinned game repository (or its src/game.js); optional")
    args = ap.parse_args()

    root = Path(__file__).resolve().parent.parent
    sol = root / "solution"
    total = 0
    failed = []

    def check(ok, message, detail=""):
        nonlocal total
        total += 1
        print(("[PASS] " if ok else "[FAIL] ") + message + ((" | " + detail) if detail else ""))
        if not ok:
            failed.append(message)

    def note(message):
        print("[INFO] " + message)

    # ---------- summary ----------
    summary_raw = (sol / "trajectory-summary.json").read_bytes()
    summary = json.loads(summary_raw.decode("utf-8"))
    mismatched = [k for k, v in EXPECTED.items() if summary.get(k) != v]
    check(not mismatched, "summary.json matches pinned expectations",
          "rows=22 frames_simulated=220 table_frames=600 items_handled=10 final_score=1155 final_sat=90 final_phase=done wrong_actions=2 three_elements_aligned=true"
          if not mismatched else "mismatched keys: %s" % mismatched)

    # ---------- JSONL action events ----------
    jsonl_raw = (sol / "trajectory.jsonl").read_bytes()
    jsonl_lines = jsonl_raw.decode("utf-8").splitlines()
    rows = []
    parse_errors = []
    for i, line in enumerate(jsonl_lines):
        try:
            rows.append(json.loads(line))
        except Exception as exc:  # noqa: BLE001
            parse_errors.append("line %d: %s" % (i + 1, exc))
    check(not parse_errors and len(rows) == 22 and len(rows) == summary["rows"],
          "trajectory.jsonl parses as 22 action events",
          "lines=%d parsed=%d" % (len(jsonl_lines), len(rows)))

    schema_errors = []
    for i, r in enumerate(rows):
        if list(r.keys()) != ["frame", "timestamp_ms", "scene_id", "item_id", "action", "screen", "result"]:
            schema_errors.append("row %d keys" % i)
        if list(r.get("screen", {}).keys()) != SCREEN_KEYS:
            schema_errors.append("row %d screen keys" % i)
        if list(r.get("result", {}).keys()) != RESULT_KEYS:
            schema_errors.append("row %d result keys" % i)
    check(not schema_errors, "every event carries frame/timestamp_ms/scene_id/item_id/action/screen/result",
          "screen fields=%d result fields=%d" % (len(SCREEN_KEYS), len(RESULT_KEYS)))

    frame_errors = []
    for i, r in enumerate(rows):
        if r["frame"] != i * 10:
            frame_errors.append("row %d frame=%r" % (i, r["frame"]))
        if r["timestamp_ms"] != round(r["frame"] * 1000 / 60, 2):
            frame_errors.append("row %d timestamp=%r" % (i, r["timestamp_ms"]))
        if r["scene_id"] not in ("S02_SORT", "S03_MATCH"):
            frame_errors.append("row %d scene=%r" % (i, r["scene_id"]))
        if not (isinstance(r["item_id"], int) and 1 <= r["item_id"] <= 10):
            frame_errors.append("row %d item_id=%r" % (i, r["item_id"]))
        if not ACTION_RE.match(r["action"]):
            frame_errors.append("row %d action=%r" % (i, r["action"]))
        s = r["screen"]
        expected_key = "lostfound:v0.3:item=%d:phase=%s:score=%d" % (r["item_id"], s["phase"], s["hud_score"])
        if s["state_key"] != expected_key:
            frame_errors.append("row %d state_key" % i)
    check(not frame_errors, "event frames are 0,10,...,210 and timestamps follow frame*1000/60",
          "frames=%d..%d step=10 first_ts=%s last_ts=%s" % (rows[0]["frame"], rows[-1]["frame"], rows[0]["timestamp_ms"], rows[-1]["timestamp_ms"])
          if not frame_errors else "; ".join(frame_errors[:4]))

    align_errors = []
    for i, r in enumerate(rows):
        s, a, res = r["screen"], r["action"], r["result"]
        if not (isinstance(s, dict) and s and isinstance(a, str) and a and isinstance(res, dict) and res):
            align_errors.append("row %d empty element" % i)
        if not isinstance(r["timestamp_ms"], (int, float)):
            align_errors.append("row %d timestamp not numeric" % i)
        if s["hud_done"] != res["pos"] and res["pos"] != s["hud_done"] + 1:
            align_errors.append("row %d pos jumps" % i)
        if s["hud_score"] != res["score"] and res["outcome"] != "return_ok":
            align_errors.append("row %d score changed outside a return" % i)
        if res["sat"] > s["hud_sat"]:
            align_errors.append("row %d sat increased" % i)
        if s["hud_day"] != s["hud_done"] // 10 + 1:
            align_errors.append("row %d hud_day" % i)
    check(not align_errors, "three elements aligned inside every event (screen=before, action, result=after)",
          "22/22 events; three_elements_aligned=%s" % str(summary["three_elements_aligned"]).lower()
          if not align_errors else "; ".join(align_errors[:4]))

    cont_errors = []
    first = rows[0]
    if (first["screen"]["hud_score"], first["screen"]["hud_done"], first["screen"]["hud_sat"], first["screen"]["phase"]) != (0, 0, 100, "sort"):
        cont_errors.append("initial state")
    for i in range(1, len(rows)):
        prev, cur = rows[i - 1]["result"], rows[i]["screen"]
        if (prev["score"], prev["pos"], prev["sat"], prev["phase"]) != (cur["hud_score"], cur["hud_done"], cur["hud_sat"], cur["phase"]):
            cont_errors.append("row %d result != row %d screen" % (i - 1, i))
    last = rows[-1]["result"]
    if (last["score"], last["sat"], last["pos"], last["phase"]) != (1155, 90, 10, "done"):
        cont_errors.append("final result %r" % (last,))
    check(not cont_errors, "state continuity: each result equals the next event's screen; final state is (1155, 90, 10, done)",
          "0 -> ... -> 1155, sat 100 -> 90, handled 0 -> 10" if not cont_errors else "; ".join(cont_errors[:4]))

    outcomes = Counter(r["result"]["outcome"] for r in rows)
    expected_outcomes = Counter({"sort_ok": 10, "sort_wrong": 2, "return_ok": 10})
    check(outcomes == expected_outcomes and summary["wrong_actions"] == 2,
          "outcomes cover correct and error branches",
          "sort_ok=10 sort_wrong=2 return_ok=10 total=%d" % len(rows))

    # ---------- frame table ----------
    csv_raw = (sol / "trajectory-frames.csv").read_bytes()
    reader = list(csv.reader(io.StringIO(csv_raw.decode("utf-8"), newline="")))
    header, data = reader[0], reader[1:]
    check(header == CSV_HEADER, "trajectory-frames.csv header is the documented 15-column schema",
          "columns=%d" % len(header))
    check(len(data) == 600 and all(len(r) == 15 and all(c != "" for c in r) for r in data),
          "frame table has exactly 600 data rows with no empty field",
          "data_rows=%d fields_per_row=15" % len(data))

    by_frame = {r["frame"]: r for r in rows}
    csv_errors = []
    event_frames = hold_frames = tail_frames = 0
    for f, row in enumerate(data):
        cols = dict(zip(CSV_HEADER, row))
        if cols["frame"] != str(f):
            csv_errors.append("row %d frame=%s" % (f, cols["frame"]))
        if cols["timestamp_ms"] != "%.2f" % (f * 1000 / 60):
            csv_errors.append("row %d ts=%s" % (f, cols["timestamp_ms"]))
        if cols["scene_id"] not in ("S02_SORT", "S03_MATCH", "S04_SETTLE"):
            csv_errors.append("row %d scene=%s" % (f, cols["scene_id"]))
        m = STATE_KEY_RE.match(cols["state_key"])
        if not m or int(m.group(1)) != int(cols["item_id"]) or m.group(2) != cols["phase"] or int(m.group(3)) != int(cols["hud_score"]):
            csv_errors.append("row %d state_key" % f)
        if int(cols["hud_day"]) != int(cols["hud_done"]) // 10 + 1:
            csv_errors.append("row %d hud_day" % f)
        ev = by_frame.get(f)
        if ev is not None:
            event_frames += 1
            s, res = ev["screen"], ev["result"]
            want = [str(ev["frame"]), "%.2f" % (f * 1000 / 60), ev["scene_id"], str(ev["item_id"]),
                    str(s["hud_score"]), str(s["hud_day"]), str(s["hud_done"]), str(s["hud_sat"]), s["item_name"], s["phase"], s["state_key"],
                    ev["action"], res["outcome"], str(res["score"]), str(res["sat"])]
            if row != want:
                csv_errors.append("event frame %d row mismatch" % f)
        elif f > rows[-1]["frame"]:
            tail_frames += 1
            want = [str(f), "%.2f" % (f * 1000 / 60), "S04_SETTLE", "0", "1155", "2", "10", "90", "今日已完成", "done",
                    "lostfound:v0.3:item=0:phase=done:score=1155", "hold", "none", "1155", "90"]
            if row != want:
                csv_errors.append("tail frame %d row mismatch" % f)
        else:
            hold_frames += 1
            nxt = rows[(f // 10) + 1]["screen"]
            want = [str(f), "%.2f" % (f * 1000 / 60), next(r["scene_id"] for r in rows if r["frame"] == ((f // 10) + 1) * 10),
                    str(rows[(f // 10) + 1]["item_id"]), str(nxt["hud_score"]), str(nxt["hud_day"]), str(nxt["hud_done"]), str(nxt["hud_sat"]),
                    nxt["item_name"], nxt["phase"], nxt["state_key"], "hold", "none", str(nxt["hud_score"]), str(nxt["hud_sat"])]
            if row != want:
                csv_errors.append("hold frame %d row mismatch" % f)
    check(not csv_errors and event_frames == 22 and hold_frames == 578 - 389 and tail_frames == 389,
          "every frame row is consistent: 22 action frames, 189 in-round hold frames, 389 settled tail frames",
          "action_frames=22 hold_frames=%d tail_frames=%d (frames %d..599 = S04_SETTLE done)" % (hold_frames, tail_frames, TAIL_START)
          if not csv_errors else "; ".join(csv_errors[:4]))

    mono_errors = []
    for a, b in zip(data, data[1:]):
        if int(b[6]) < int(a[6]):
            mono_errors.append("hud_done decreased at %s" % b[0])
        if int(b[4]) < int(a[4]):
            mono_errors.append("hud_score decreased at %s" % b[0])
        if int(b[7]) > int(a[7]):
            mono_errors.append("hud_sat increased at %s" % b[0])
        if int(b[5]) < int(a[5]):
            mono_errors.append("hud_day decreased at %s" % b[0])
    check(not mono_errors, "HUD counters are monotonic across all 600 frames",
          "hud_done 0->10, hud_score 0->1155, hud_sat 100->90, hud_day 1->2" if not mono_errors else "; ".join(mono_errors[:4]))

    scenes = sorted({r[2] for r in data})
    phases = sorted({r[9] for r in data})
    check(scenes == ["S02_SORT", "S03_MATCH", "S04_SETTLE"] and phases == ["claim", "done", "sort"] and summary["table_scenes"] == ["S02_SORT", "S03_MATCH", "S04_SETTLE"],
          "table locates version v0.3 and scenes S02_SORT / S03_MATCH / S04_SETTLE across phases sort / claim / done",
          "scenes=%s phases=%s" % (",".join(scenes), ",".join(phases)))

    # ---------- hashes / provenance ----------
    sha_jsonl = sha256_bytes(jsonl_raw)
    sha_csv = sha256_bytes(csv_raw)
    out_hashes = summary.get("outputs_sha256", {})
    check(out_hashes.get("trajectory.jsonl") == sha_jsonl and out_hashes.get("trajectory-frames.csv") == sha_csv,
          "summary.outputs_sha256 matches the committed bytes of both generated files",
          "jsonl=%s csv=%s" % (sha_jsonl[:16], sha_csv[:16]))
    check(b"\r" not in jsonl_raw and b"\r" not in csv_raw and jsonl_raw.endswith(b"\n") and csv_raw.endswith(b"\n"),
          "generated artefacts are UTF-8 with LF line endings and a final newline",
          "jsonl_bytes=%d csv_bytes=%d" % (len(jsonl_raw), len(csv_raw)))

    if args.game:
        gpath = Path(args.game)
        if gpath.is_dir():
            gpath = gpath / "src" / "game.js"
        if not gpath.is_file():
            check(False, "pinned game source is readable", "not found: %s" % gpath)
        else:
            game_bytes = gpath.read_bytes()
            game_sha = sha256_bytes(game_bytes)
            check(game_sha == EXPECTED["game_source_sha256"] and summary["game_source_sha256"] == game_sha and summary["game_commit"] == EXPECTED["game_commit"],
                  "game source is the pinned v0.3 engine (commit a60f998, src/game.js sha256 matches)",
                  "src/game.js sha256=%s" % game_sha)
    else:
        note("--game not supplied: game source hash check skipped (artefacts were still verified)")

    print("RESULT: %d/%d checks passed, %d failed" % (total - len(failed), total, len(failed)))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
