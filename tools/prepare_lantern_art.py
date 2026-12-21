"""Shrink Linnzi's Last Lantern art pack into game-sized sprites.

Usage: python3 tools/prepare_lantern_art.py <art_pack_dir> <blue_flame_png> <out_dir>
Trims empty transparent edges, then scales each sprite so its longest side
fits the size below. The forest ground tile is resized whole (it tiles).
"""
import os
import sys
from PIL import Image

PACK, BLUE, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)

SPRITES = {
    "lanterns/lantern_healthy.png": ("lantern-healthy.png", 320),
    "lanterns/lantern_damaged.png": ("lantern-damaged.png", 320),
    "lanterns/lantern_critical.png": ("lantern-critical.png", 320),
    "enemies/shadow_wisp_idle.png": ("wisp-idle.png", 128),
    "enemies/shadow_wisp_hit.png": ("wisp-hit.png", 128),
    "effects/fire_hit.png": ("fire-hit.png", 128),
    "collectibles/ember.png": ("ember.png", 64),
}


def fit(im, size):
    im = im.convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if box:
        im = im.crop(box)
    im.thumbnail((size, size), Image.LANCZOS)
    return im


for src, (name, size) in SPRITES.items():
    fit(Image.open(os.path.join(PACK, src)), size).save(os.path.join(OUT, name), optimize=True)

fit(Image.open(BLUE), 160).save(os.path.join(OUT, "blue-flame.png"), optimize=True)

ground = Image.open(os.path.join(PACK, "environment/forest_ground.png")).convert("RGB")
ground.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "forest-ground.jpg"), quality=85)
print("done")
