"""Cut character sprites out of Linnzi's character board.

Usage: python3 tools/cut_sprites.py <board.png> <out_dir>
Crops each expression cell, removes the cream board background by flood fill
from the cell edges, trims, and saves a transparent PNG.
"""
import sys
from collections import deque
from PIL import Image

BOARD, OUT = sys.argv[1], sys.argv[2]
im = Image.open(BOARD).convert("RGBA")

COLS = {
    "fuzzy": [180, 270, 356, 440, 526],
    "red": [630, 722, 812, 903, 995],
    "blue": [1105, 1198, 1290, 1382, 1476],
}
ROW1 = ["neutral", "happy", "excited", "angry", "laughing"]
ROW2 = ["surprised", "worried", "sad", "playful", "inlove"]
ROWS = [(ROW1, 352, 470), (ROW2, 505, 626)]
HALF = 46
BG = (253, 242, 236)  # cream colour of the board cells


def cut(box):
    c = im.crop(box)
    w, h = c.size
    px = c.load()
    bg = BG
    seen = [[False] * h for _ in range(w)]
    q = deque((x, y) for x in range(w) for y in (0, h - 1))
    q.extend((x, y) for y in range(h) for x in (0, w - 1))

    def close(p):
        return sum(abs(p[i] - bg[i]) for i in range(3)) < 60 and min(p[:3]) > 175

    while q:
        x, y = q.popleft()
        if seen[x][y]:
            continue
        seen[x][y] = True
        if not close(px[x, y]):
            continue
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[nx][ny]:
                q.append((nx, ny))
    drop_edge_scraps(c)
    bbox = c.getbbox()
    return c.crop(bbox) if bbox else c


def drop_edge_scraps(c):
    """Remove small pieces of neighbouring sprites that touch the crop's sides."""
    w, h = c.size
    px = c.load()
    seen = set()
    for sx in range(w):
        for sy in range(h):
            if (sx, sy) in seen or px[sx, sy][3] == 0:
                continue
            comp, q, edge = [], deque([(sx, sy)]), False
            seen.add((sx, sy))
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                edge = edge or x in (0, w - 1)
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and px[nx, ny][3]:
                        seen.add((nx, ny))
                        q.append((nx, ny))
            if edge and len(comp) < 400:
                for x, y in comp:
                    px[x, y] = (0, 0, 0, 0)


for who, xs in COLS.items():
    for names, top, bottom in ROWS:
        for name, cx in zip(names, xs):
            if who == "red" and name == "laughing":
                name = "maniacal"
            if who == "blue" and name == "laughing":
                name = "mischievous"
            cut((cx - HALF, top, cx + HALF, bottom)).save(f"{OUT}/{who}-{name}.png")

# Header art: the illustrated banner across the top of the board.
im.crop((0, 0, 1290, 275)).convert("RGB").save(f"{OUT}/banner.png")
print("done")
