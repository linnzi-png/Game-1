"""Turn Linnzi's Wispy Fuzzy Sprite pack into game-sized sprite sheets.

Usage: python3 -I tools/prepare_fuzzy_art.py <pack_dir>
  <pack_dir> is the unpacked Last_Lantern_Wispy_Sprite_57_Assets zip
  (it holds Integration/manifest.json and PNG/).
Needs: pip install pillow

Every clip and still is cropped to one shared box, so they all line up, and
scaled so the resting pose (idle frame 1) is twice its on-screen size. The box
is made even on both sides of the pack's pivot line (x = 256), so a mirrored
clip lines up too. src/game/fuzzyAnim.ts is written with the frame times.
"""
import json
import os
import sys

from PIL import Image

PACK = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "anim")
REST_POINTS = 64  # the resting pose's larger side on screen, in points
STILLS = ["worried"]  # single expressions the game uses


def visible(im, cut=8):
    return im.getchannel("A").point(lambda v: 255 if v > cut else 0).getbbox()


def union(a, b):
    if a is None:
        return b
    if b is None:
        return a
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


m = json.load(open(os.path.join(PACK, "Integration", "manifest.json")))
pivot_x = m["pivot_px"][0]
clips = {a["name"]: ([f["png"] for f in a["frames"]], [f["duration_ms"] for f in a["frames"]], a["loop"]) for a in m["animations"]}
exprs = {e["name"]: e["png"] for e in m["expressions"]}
for name in STILLS:
    clips[name] = ([exprs[name]], [1000], True)

box = None
for frames, _, _ in clips.values():
    for f in frames:
        box = union(box, visible(Image.open(os.path.join(PACK, f)).convert("RGBA")))
half = max(pivot_x - box[0], box[2] - pivot_x)
box = (pivot_x - half, box[1], pivot_x + half, box[3])
ref = visible(Image.open(os.path.join(PACK, clips["idle"][0][0])).convert("RGBA"), 40)
k = (REST_POINTS * 2) / max(ref[2] - ref[0], ref[3] - ref[1])
fw, fh = round((box[2] - box[0]) * k), round((box[3] - box[1]) * k)

ts = [
    "// Written by tools/prepare_fuzzy_art.py from Linnzi's Wispy Fuzzy Sprite pack. Do not edit by hand.",
    "import type { Rig } from './anim';",
    "",
    "/** Fuzzy Sprite's clips. Run faces right; draw it mirrored for left. */",
    "export const FUZZY: Rig = {",
    f"  w: {fw},",
    f"  h: {fh},",
    f"  rx: {round(((ref[0] + ref[2]) / 2 - box[0]) * k)},",
    f"  ry: {round(((ref[1] + ref[3]) / 2 - box[1]) * k)},",
    f"  rw: {round((ref[2] - ref[0]) * k)},",
    f"  rh: {round((ref[3] - ref[1]) * k)},",
    "  clips: {",
]
os.makedirs(OUT, exist_ok=True)
for name, (frames, ms, loop) in clips.items():
    sheet = Image.new("RGBA", (fw * len(frames), fh))
    for i, f in enumerate(frames):
        fr = Image.open(os.path.join(PACK, f)).convert("RGBA").crop(box).resize((fw, fh), Image.LANCZOS)
        sheet.paste(fr, (i * fw, 0))
    fname = f"fuzzy-{name}.png"
    sheet.save(os.path.join(OUT, fname), optimize=True)
    ts.append(f"    {name}: {{ sheet: require('../../assets/anim/{fname}'), ms: [{', '.join(map(str, ms))}], loop: {str(loop).lower()} }},")
ts += ["  },", "};", ""]
open(os.path.join(ROOT, "src", "game", "fuzzyAnim.ts"), "w").write("\n".join(ts))
print(f"fuzzy: frame {fw}x{fh}, box {box}, {len(clips)} clips")
