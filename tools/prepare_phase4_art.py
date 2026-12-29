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

# ---- Pieces with more than one state share one crop box so they line up. ----
P3 = os.path.join(os.path.dirname(P4.rstrip("/")), "last-lantern-phase3", "PNG")


def shared_box(paths, names, longest):
    ims = [Image.open(p).convert("RGBA") for p in paths]
    boxes = [im.getbbox() for im in ims]
    box = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
    for im, name in zip(ims, names):
        c = im.crop(box)
        k = longest / max(c.size)
        c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)


shared_box([os.path.join(P3, f"chests/chest_{n}.png") for n in ("closed", "opening", "open")], ["chest-closed.png", "chest-opening.png", "chest-open.png"], 144)
shared_box([os.path.join(P4, f"PNG/props/breakable_rune_pot_{n}.png") for n in ("intact", "broken")], ["pot-intact.png", "pot-broken.png"], 104)
portal = Image.open(os.path.join(P4, "PNG/structures/enemy_portal.png")).convert("RGBA")
portal = portal.crop(portal.getbbox())
k = 260 / max(portal.size)
portal.resize((round(portal.width * k), round(portal.height * k)), Image.LANCZOS).save(os.path.join(OUT, "portal.png"), optimize=True)
for n in ("frost", "ember"):
    Image.open(os.path.join(P4, f"PNG/terrain/{n}_ground_tile.png")).convert("RGB").resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, f"{n}-ground.jpg"), quality=85)

# Phase 3 power icons and milestone banners go with the other UI art.
UI_OUT = os.path.join(os.path.dirname(OUT.rstrip("/")), "ui")
for n in ("fire", "ice", "combo", "cooldown_overlay"):
    Image.open(os.path.join(P3, f"controls/ability_{n}.png")).save(os.path.join(UI_OUT, f"ability-{n.replace('_overlay', '')}.png"), optimize=True)
for n in ("incoming", "complete"):
    Image.open(os.path.join(P3, f"banners/wave_{n}.png")).save(os.path.join(UI_OUT, f"milestone-{n}.png"), optimize=True)
