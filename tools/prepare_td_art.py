"""Copy Linnzi's Tower Defense Core pack into the game, unchanged apart from names.

Usage: python3 tools/prepare_td_art.py <pack_dir>
  <pack_dir> is last-lantern-td-core, unpacked. The art is already game-sized.
"""
import os
import shutil
import sys

PACK = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, "assets", "td")
SOUND = os.path.join(ROOT, "assets", "audio")

os.makedirs(ART, exist_ok=True)
for folder in ("Build_Pads", "Level_Select", "Towers", "UI"):
    src = os.path.join(PACK, "PNG", folder)
    for name in sorted(os.listdir(src)):
        if name.endswith(".png"):
            shutil.copyfile(os.path.join(src, name), os.path.join(ART, name.replace("_", "-")))
for name in ("tower_placed", "tower_upgraded", "tower_sold", "wave_start", "enemy_reaches_lantern"):
    shutil.copyfile(os.path.join(PACK, "Audio", "SFX", name + ".mp3"), os.path.join(SOUND, name.replace("_", "-") + ".mp3"))
print(len(os.listdir(ART)), "images")
