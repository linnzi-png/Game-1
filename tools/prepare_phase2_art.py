"""Turn Linnzi's Red Flame remake and Phase 2 art pack into game-sized sprites.

Usage: python3 tools/prepare_phase2_art.py <red_flame_dir> <phase2_dir> <out_dir>
Needs: pip install cairosvg pillow

Red Flame: the five looping animation frames (SVG) are rendered, then cropped
with one shared box so the frames line up and the loop doesn't jitter.
Phase 2: each PNG is trimmed of empty edges and scaled to fit the size below.
"""
import io
import os
import sys

import cairosvg
from PIL import Image

RED, P2, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)

PHASE2 = {
    "enemies/dark_moth_idle.png": ("moth-idle.png", 128),
    "enemies/dark_moth_hit.png": ("moth-hit.png", 128),
    "enemies/gloom_blob_idle.png": ("blob-idle.png", 128),
    "enemies/gloom_blob_hit.png": ("blob-hit.png", 128),
    "enemies/smother_shade_idle.png": ("shade-idle.png", 128),
    "enemies/smother_shade_hit.png": ("shade-hit.png", 128),
    "enemies/hollow_owl_idle.png": ("owl-idle.png", 220),
    "enemies/hollow_owl_hit.png": ("owl-hit.png", 220),
    "enemies/the_long_night_idle.png": ("long-night-idle.png", 400),
    "enemies/the_long_night_hit.png": ("long-night-hit.png", 400),
    "effects/ice_freeze.png": ("ice-freeze.png", 128),
    "effects/steam_blast.png": ("steam-blast.png", 220),
    "upgrades/upgrade_fire_power.png": ("card-fire-power.png", 128),
    "upgrades/upgrade_freeze_power.png": ("card-freeze-power.png", 128),
    "upgrades/upgrade_combo.png": ("card-combo.png", 128),
    "upgrades/upgrade_ember_pull.png": ("card-ember-pull.png", 128),
    "upgrades/upgrade_bigger_light.png": ("card-bigger-light.png", 128),
    "upgrades/upgrade_revive.png": ("card-revive.png", 128),
}


def trim_box(im):
    return im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()


def fit(im, size):
    im = im.convert("RGBA")
    box = trim_box(im)
    if box:
        im = im.crop(box)
    im.thumbnail((size, size), Image.LANCZOS)
    return im


for src, (name, size) in PHASE2.items():
    fit(Image.open(os.path.join(P2, src)), size).save(os.path.join(OUT, name), optimize=True)

frames = []
for i in range(1, 6):
    svg = os.path.join(RED, "02_animation", f"red_flame_frame_{i:02d}.svg")
    png = cairosvg.svg2png(url=svg, output_width=640, output_height=640)
    frames.append(Image.open(io.BytesIO(png)).convert("RGBA"))
boxes = [trim_box(f) for f in frames]
union = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
for i, f in enumerate(frames, start=1):
    f = f.crop(union)
    f.thumbnail((160, 160), Image.LANCZOS)
    f.save(os.path.join(OUT, f"red-flame-{i}.png"), optimize=True)
print("done", union)
