"""Turn Linnzi's Phase 5, 6 and 7 packs into game-sized art and sound.

Usage: python3 tools/prepare_phase5_7_art.py <art_dir>
  <art_dir> holds last-lantern-phase5, last-lantern-phase6 (with
  refined-items-pack inside) and last-lantern-phase7, unpacked.
Needs: pip install pillow

Animations: each character's clips are cropped to one shared box (so every
clip lines up), scaled so the character's resting pose is twice its largest
on-screen size, and saved as horizontal sprite sheets. src/game/anim.ts is
written with the frame times and the box the game needs to place them.
"""
import json
import os
import shutil
import sys

from PIL import Image

ART = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P5 = os.path.join(ART, "last-lantern-phase5")
P6 = os.path.join(ART, "last-lantern-phase6")
P7 = os.path.join(ART, "last-lantern-phase7")
REFINED = os.path.join(P6, "refined-items-pack", "Game_512")
OUT = os.path.join(ROOT, "assets")


def visible(im, cut=40):
    """Bounds of the clearly visible pixels (ignores faint glow halos)."""
    return im.getchannel("A").point(lambda v: 255 if v > cut else 0).getbbox()


def abox(im):
    """Bounds of every pixel that is not fully transparent (RGB in clear pixels is ignored)."""
    return im.getchannel("A").getbbox()


def union(a, b):
    if a is None:
        return b
    if b is None:
        return a
    return (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))


def save_scaled(im, path, k):
    im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).save(path, optimize=True)


# ---- Animations ------------------------------------------------------------
# character -> (name in the game, resting clip, resting pose size on screen in points)
CHARACTERS = {
    "red_flame": ("redFlame", "idle_motion", 56),
    "ice_spirit": ("blueFlame", "idle_motion", 56),
    "shadow_wisp": ("wisp", "move", 66),
    "dark_moth": ("moth", "move", 60),
    "gloom_blob": ("blob", "move", 84),
    "smother_shade": ("shade", "move", 72),
    "hollow_owl": ("owl", "move", 110),
    "the_long_night": ("longNight", "move", 242),
    "lantern": ("lantern", "restore", 116),
    "ember": ("ember", "pickup", 24),
}
manifest = json.load(open(os.path.join(P5, "Integration/manifest.json")))
clips = {}
for c in manifest["clips"]:
    clips.setdefault(c["character"], {})[c["animation"]] = c

ts = [
    "// Written by tools/prepare_phase5_7_art.py from Linnzi's Phase 5 pack. Do not edit by hand.",
    "import type { ImageSourcePropType } from 'react-native';",
    "",
    "export interface Clip {",
    "  sheet: ImageSourcePropType;",
    "  /** Milliseconds each frame shows. */",
    "  ms: number[];",
    "  loop: boolean;",
    "}",
    "export interface Rig {",
    "  /** Frame size in source pixels (every clip of a character shares it). */",
    "  w: number;",
    "  h: number;",
    "  /** The resting pose's centre and size inside a frame, in source pixels. */",
    "  rx: number;",
    "  ry: number;",
    "  rw: number;",
    "  rh: number;",
    "  clips: Record<string, Clip>;",
    "}",
    "",
    "export const RIGS: Record<string, Rig> = {",
]
os.makedirs(os.path.join(OUT, "anim"), exist_ok=True)
for ch, (name, rest, pts) in CHARACTERS.items():
    box = None
    for c in clips[ch].values():
        for f in c["frames"]:
            box = union(box, visible(Image.open(os.path.join(P5, f)).convert("RGBA")))
    ref = visible(Image.open(os.path.join(P5, clips[ch][rest]["frames"][0])).convert("RGBA"))
    k = (pts * 2) / max(ref[2] - ref[0], ref[3] - ref[1])
    fw, fh = round((box[2] - box[0]) * k), round((box[3] - box[1]) * k)
    ts.append(f"  {name}: {{")
    ts.append(f"    w: {fw},")
    ts.append(f"    h: {fh},")
    ts.append(f"    rx: {round(((ref[0] + ref[2]) / 2 - box[0]) * k)},")
    ts.append(f"    ry: {round(((ref[1] + ref[3]) / 2 - box[1]) * k)},")
    ts.append(f"    rw: {round((ref[2] - ref[0]) * k)},")
    ts.append(f"    rh: {round((ref[3] - ref[1]) * k)},")
    ts.append("    clips: {")
    for anim, c in clips[ch].items():
        sheet = Image.new("RGBA", (fw * len(c["frames"]), fh))
        for i, f in enumerate(c["frames"]):
            fr = Image.open(os.path.join(P5, f)).convert("RGBA").crop(box).resize((fw, fh), Image.LANCZOS)
            sheet.paste(fr, (i * fw, 0))
        fname = f"{name}-{anim.replace('_', '-')}.png"
        sheet.save(os.path.join(OUT, "anim", fname), optimize=True)
        key = "".join(p if i == 0 else p.capitalize() for i, p in enumerate(anim.split("_")))
        ms = ", ".join(str(m) for m in c["frame_duration_ms"])
        ts.append(f"      {key}: {{ sheet: require('../../assets/anim/{fname}'), ms: [{ms}], loop: {str(c['loop']).lower()} }},")
    ts.append("    },")
    ts.append("  },")
    print(f"{name}: frame {fw}x{fh}, {len(clips[ch])} clips")
ts.append("};")
open(os.path.join(ROOT, "src/game/anim.ts"), "w").write("\n".join(ts) + "\n")

# ---- Effects ---------------------------------------------------------------
FX = {
    "fire_projectile": 128, "ice_projectile": 128, "shadow_orb": 96, "burn_status": 64, "frozen_status": 64,
    "attack_warning_ring": 384, "healing_pulse": 320, "darkness_explosion": 512, "critical_burst": 160,
    "protective_shield": 256, "frost_trap": 320, "fusion_pulse": 192,
}
for fid, px in FX.items():
    im = Image.open(os.path.join(P5, "Effects/PNG", fid + ".png")).convert("RGBA")
    save_scaled(im, os.path.join(OUT, "fx", fid.replace("_", "-") + ".png"), px / max(im.size))

# ---- Rarity chests (Phase 6): one shared crop so every state and tier lines up ----
names = [(r, st) for r in ("common", "rare", "epic", "legendary") for st in ("closed", "opening", "open")]
ims = {n: Image.open(os.path.join(P6, f"PNG/chests/chest_{n[0]}_{n[1]}.png")).convert("RGBA") for n in names}
box = None
for im in ims.values():
    box = union(box, abox(im))
k = 240 / (box[2] - box[0])
for (r, st), im in ims.items():
    save_scaled(im.crop(box), os.path.join(OUT, "world", f"chest-{r}-{st}.png"), k)
ground = json.load(open(os.path.join(P6, "Integration/manifest.json")))["state_alignment"]
print("chest crop", box, "ground line y=414 ->", round((414 - box[1]) / (box[3] - box[1]), 3), "of height;", ground)

# ---- Refined items: pots and crystals keep their on-screen size and stand on their bottom centre ----


def fit_bottom(paths, outs, w, h):
    """Crop the pieces to one box and centre them on a w x h canvas, standing on its bottom edge."""
    ims = [Image.open(p).convert("RGBA") for p in paths]
    b = None
    for im in ims:
        b = union(b, visible(im, 16))
    for im, out in zip(ims, outs):
        c = im.crop(b)
        k = min(w / c.width, h / c.height)
        c = c.resize((round(c.width * k), round(c.height * k)), Image.LANCZOS)
        canvas = Image.new("RGBA", (w, h))
        canvas.paste(c, ((w - c.width) // 2, h - c.height))
        canvas.save(os.path.join(OUT, "world", out), optimize=True)


fit_bottom([os.path.join(REFINED, "pot_intact.png"), os.path.join(REFINED, "pot_broken.png")], ["pot-intact.png", "pot-broken.png"], 104, 104)
fit_bottom([os.path.join(REFINED, "crystal_cluster.png")], ["crystals.png"], 164, 208)

# Pickups on the ground: the refined ember and Light Essence.
for src, out in (("ember", "ember.png"), ("light_essence", "light-essence.png")):
    im = Image.open(os.path.join(REFINED, src + ".png")).convert("RGBA")
    im = im.crop(visible(im, 16))
    save_scaled(im, os.path.join(OUT, "world", out), 64 / max(im.size))

# New card icons from the effect art (Linnzi approved, 2026-12-29).
for fid, out in (("protective_shield", "card-shield.png"), ("frost_trap", "card-frost-trap.png"), ("critical_burst", "card-critical.png")):
    im = Image.open(os.path.join(P5, "Effects/PNG", fid + ".png")).convert("RGBA")
    im = im.crop(visible(im, 8))
    save_scaled(im, os.path.join(OUT, "lantern", out), 128 / max(im.size))

# ---- Phase 7 branding ----
B = os.path.join(P7, "Branding/PNG")
for a in ("first_light", "ember_master", "frost_master", "fusion_master", "hollow_owl_victory", "long_night_victory"):
    save_scaled(Image.open(os.path.join(B, f"achievement_{a}.png")).convert("RGBA"), os.path.join(OUT, "brand", f"achievement-{a.replace('_', '-')}.png"), 0.5)
logo = Image.open(os.path.join(B, "last_lantern_logo.png")).convert("RGBA")
logo.crop(abox(logo)).save(os.path.join(OUT, "brand", "logo.png"), optimize=True)
for n in ("title_art", "loading_art"):
    Image.open(os.path.join(B, f"last_lantern_{n}.png")).convert("RGB").resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT, "brand", n.replace("_", "-") + ".jpg"), quality=86)
icon = Image.open(os.path.join(B, "last_lantern_app_icon.png")).convert("RGBA")
# App icons must be opaque and 1024 px (the stores round the corners): fill the
# transparent rounded corners with the icon's own background colour.
bg = icon.getpixel((10, icon.height // 2))
full = Image.new("RGBA", icon.size, bg)
full.alpha_composite(icon)
full.convert("RGB").resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, "icon.png"), optimize=True)
print("app icon corner colour", bg)

# ---- Phase 7 audio: the pack's MP3s, copied as they are ----
os.makedirs(os.path.join(OUT, "audio"), exist_ok=True)
for kind in ("Music", "SFX"):
    d = os.path.join(P7, "Audio", kind)
    for f in sorted(os.listdir(d)):
        if f.endswith(".mp3"):
            shutil.copy(os.path.join(d, f), os.path.join(OUT, "audio", f.replace("_", "-")))
print("done")

# ---- Android adaptive icon and web favicon from the game mark ----
mark = Image.open(os.path.join(B, "last_lantern_mark.png")).convert("RGBA")
mark = mark.crop(abox(mark))
fg = Image.new("RGBA", (1024, 1024))
k = 600 / max(mark.size)  # stays inside the adaptive icon's 66% safe circle
m = mark.resize((round(mark.width * k), round(mark.height * k)), Image.LANCZOS)
fg.paste(m, ((1024 - m.width) // 2, (1024 - m.height) // 2))
fg.save(os.path.join(OUT, "android-icon-foreground.png"), optimize=True)
full.convert("RGB").resize((48, 48), Image.LANCZOS).save(os.path.join(OUT, "favicon.png"), optimize=True)
print("android background #%02X%02X%02X" % bg[:3])
