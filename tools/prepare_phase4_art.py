"""Turn Linnzi's Phase 4 environment pack into game-sized scenery.

Usage: python3 tools/prepare_phase4_art.py <phase4_dir> <out_dir>
Needs: pip install pillow

Props are trimmed to their visible bounds (from the pack's manifest) and
scaled to twice their on-screen size. The anchor (where the prop meets the
ground) is printed so src/game/scenery.ts can line it up.
Atmosphere overlays are soft gradients, so they are stored smaller.
"""
import json
import os
import sys

from PIL import Image

P4, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
manifest = {a["id"]: a for a in json.load(open(os.path.join(P4, "Integration/manifest.json")))["assets"]}

# id -> (file, on-screen size of the longer side in points)
PROPS = {
    "enchanted_tree": ("tree.png", 210),
    "glowing_mushroom_cluster": ("mushrooms.png", 84),
    "shadow_bush": ("bush.png", 96),
    "crystal_cluster": ("crystals.png", 104),
    "fallen_log": ("log.png", 150),
    "moss_boulder": ("boulder.png", 120),
    "ruined_arch": ("arch.png", 170),
    "rune_standing_stone": ("rune-stone.png", 104),
    "path_stone_patch": ("stepping-stones.png", 180),
}
ATMOS = {
    "lantern_light_pool": ("light-pool.png", 512),
    "darkness_pool": ("darkness-pool.png", 512),
    "drifting_fog": ("fog.png", 768),
    "floating_spores": ("spores.png", 1024),
}

for pid, (name, pts) in PROPS.items():
    a = manifest[pid]
    im = Image.open(os.path.join(P4, "PNG", a["category"], pid + ".png")).convert("RGBA")
    l, t, r, b = a["visible_bounds_alpha16"]
    im = im.crop((l, t, r, b))
    k = (pts * 2) / max(im.size)
    out = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out.save(os.path.join(OUT, name), optimize=True)
    px, py = a["pivot"]
    ax = (px * a["width"] - l) / (r - l)
    ay = (py * a["height"] - t) / (b - t)
    print(f"{name}: {out.width // 2}x{out.height // 2} pt, anchor ({ax:.3f}, {ay:.3f})")

for pid, (name, w) in ATMOS.items():
    a = manifest[pid]
    im = Image.open(os.path.join(P4, "PNG", "atmosphere", pid + ".png")).convert("RGBA")
    out = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    out.save(os.path.join(OUT, name), optimize=True)
    print(f"{name}: {out.size}")
