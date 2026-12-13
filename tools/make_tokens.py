"""Make the flame token colours from Linnzi's own Red Flame and Blue Flame art.

Usage: python3 tools/make_tokens.py  (run after tools/cut_sprites.py)
red and blue are her flames as drawn; pink, violet and mint are hue shifts of them.
"""
import colorsys
import shutil
from PIL import Image

SRC, OUT = "assets/characters", "assets/tokens"


def shift(src, dst, dh):
    im = Image.open(f"{SRC}/{src}").convert("RGBA")
    px = im.load()
    for x in range(im.width):
        for y in range(im.height):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            r2, g2, b2 = colorsys.hsv_to_rgb((h + dh) % 1, s, v)
            px[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
    im.save(f"{OUT}/{dst}")


shutil.copy(f"{SRC}/red-neutral.png", f"{OUT}/red.png")
shutil.copy(f"{SRC}/blue-neutral.png", f"{OUT}/blue.png")
shift("red-neutral.png", "pink.png", -0.17)
shift("blue-neutral.png", "violet.png", 0.12)
shift("blue-neutral.png", "mint.png", -0.2)
