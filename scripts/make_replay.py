"""Convert a SITL mission recording into the client's replay file.

    python scripts/make_replay.py \
        ../NIDAR-RescueSwarm/simulations/recordings/mission-telemetry-speedup1.json

Writes client/src/replay/sitl-mission.json, which the hosted demo build
(REACT_APP_REPLAY=1) plays back as if it were /api/fleet.

The input is three real ArduCopter SITL autopilots flying the planner's output,
recorded by simulations/sitl/fly_and_record.py in the RescueSwarm repo. Positions
are local metres; they are put back on the globe with the same anchor that
render_dashboard.py uses, so the replay lands where the recording was flown.

What the recording does NOT contain, and the replay therefore does not invent:
survivor detections, kit deliveries, GNSS fix type, link RSSI, video. Those
fields are left empty or at their honest SITL value (a 3D fix, not RTK).
"""
from __future__ import annotations

import json
import math
import os
import sys

PAD_LAT, PAD_LON = 12.99700, 80.00000          # render_dashboard.py
M_PER_DEG_LAT = 111_320.0
BATT_MAH = 13_500                               # SIM_BATT_CAP_AH in sitl-sim.parm at record time

OUT = os.path.join(os.path.dirname(__file__), "..", "client", "src", "replay", "sitl-mission.json")


def main(src: str) -> None:
    with open(src, encoding="utf-8") as f:
        d = json.load(f)

    pads = d["pad_xy"]
    cy = (min(p[1] for p in pads) + max(p[1] for p in pads)) / 2
    lat0 = PAD_LAT - cy / M_PER_DEG_LAT
    m_lon = M_PER_DEG_LAT * math.cos(math.radians(PAD_LAT))

    def ll(x: float, y: float) -> list[float]:
        return [round(lat0 + y / M_PER_DEG_LAT, 7), round(PAD_LON + x / m_lon, 7)]

    modes: list[str] = []
    tracks = {}
    for did, samples in sorted(d["tracks"].items()):
        rows = []
        for s in samples:
            if not s.get("got"):
                continue
            if s["mode"] not in modes:
                modes.append(s["mode"])
            lat, lon = ll(s["x"], s["y"])
            rows.append([round(s["t"], 2), lat, lon, round(s["alt"], 2),
                         round(s["volt"], 2), int(s["mah"]), 1 if s["armed"] else 0,
                         modes.index(s["mode"])])
        tracks[did] = rows

    out = {
        "source": os.path.basename(src),
        "note": "ArduCopter SITL x3, recorded by fly_and_record.py. Flight data only.",
        "duration_s": round(d["done_at"], 1),
        "batt_mah": BATT_MAH,
        "modes": modes,
        "columns": ["t", "lat", "lon", "alt_m", "volt", "mah", "armed", "mode"],
        "boundary": [ll(x, y) for x, y in d["boundary_xy"]],
        "regions": {str(i + 1): [ll(x, y) for x, y in strip]
                    for i, strip in enumerate(d["strips"])},
        "tracks": tracks,
        "events": [[round(t, 1), int(did), msg] for t, did, msg in d["events"]],
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, separators=(",", ":"))
        f.write("\n")
    print(f"wrote {os.path.relpath(OUT)}: {sum(len(r) for r in tracks.values())} samples, "
          f"{out['duration_s']} s")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
