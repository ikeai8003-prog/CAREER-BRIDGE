"""Generate all CareerBridge brand assets from branding/careerbridge-logo-source.png.

Usage:  pip install pillow numpy && python scripts/brand/generate_brand_assets.py
Outputs: client/src/assets/brand/*, client/public/icons/*, Android launcher icons and splash screens.
Region coordinates are in source pixels (1279 x 508) and match client/src/components/brand/logoRegions.ts.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "branding" / "careerbridge-logo-source.png"
ASSETS = ROOT / "client" / "src" / "assets" / "brand"
PUBLIC = ROOT / "client" / "public" / "icons"
RES = ROOT / "client" / "android" / "app" / "src" / "main" / "res"

ARCH_TOP = [(545, 421), (540, 416), (480, 390), (420, 376), (330, 372), (250, 393), (160, 436), (110, 467), (60, 508)]
ILLUS = [(0, 0), (355, 0), (355, 162), (398, 162), (398, 330), (500, 330), (500, 393), (545, 393), *ARCH_TOP, (0, 508)]
BRIDGE = [(60, 508), *reversed(ARCH_TOP), (545, 508)]
STAR = [(355, 0), (470, 0), (470, 162), (355, 162)]
VISIBLE = [ILLUS, BRIDGE, STAR,
           [(398, 162), (1279, 162), (1279, 393), (398, 393)],      # wordmark + tagline
           [(545, 393), (1279, 393), (1279, 470), (545, 470)]]      # swoosh (excludes stray mark below)


def masked(img, polys):
    m = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon(p, fill=255)
    white = Image.new("RGB", img.size, "white")
    return Image.composite(img, white, m)


def fit_square(img, size, scale, bg="white"):
    canvas = Image.new("RGB", (size, size), bg)
    w, h = img.size
    k = size * scale / max(w, h)
    im = img.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
    canvas.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return canvas


def circle(img):
    m = Image.new("L", img.size, 0)
    ImageDraw.Draw(m).ellipse((0, 0, img.width - 1, img.height - 1), fill=255)
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    out.paste(img, (0, 0), m)
    return out


def main():
    src = Image.open(SRC).convert("RGB")
    assert src.size == (1279, 508), f"Unexpected source size {src.size}; update region coordinates."
    ASSETS.mkdir(parents=True, exist_ok=True)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    clean = masked(src, VISIBLE)                       # removes the stray mark under the swoosh
    clean.save(ASSETS / "careerbridge-logo.webp", quality=92, method=6)

    mark = masked(src, [ILLUS, BRIDGE, STAR]).crop((40, 50, 548, 508))   # mother & child + bridge + star
    fit_square(mark, 512, 0.96).save(ASSETS / "careerbridge-mark.webp", quality=92, method=6)

    for s in (32, 64, 180, 192, 512):
        fit_square(mark, s, 0.92).save(PUBLIC / f"icon-{s}.png", optimize=True)

    # Android launcher icons
    legacy = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for dpi, s in legacy.items():
        d = RES / f"mipmap-{dpi}"
        fit_square(mark, s, 0.86).save(d / "ic_launcher.png", optimize=True)
        circle(fit_square(mark, s, 0.74)).save(d / "ic_launcher_round.png", optimize=True)
        # adaptive foreground: 108dp canvas, keep artwork inside the 66dp safe zone
        fit_square(mark, round(s * 108 / 48), 0.58).save(d / "ic_launcher_foreground.png", optimize=True)

    # Splash screens (same pixel sizes as before): white background + centered mark
    for p in RES.glob("drawable*/splash.png"):
        w, h = Image.open(p).size
        canvas = Image.new("RGB", (w, h), "white")
        side = round(min(w, h) * 0.42)
        icon = fit_square(mark, side, 1.0)
        canvas.paste(icon, ((w - side) // 2, (h - side) // 2))
        canvas.save(p, optimize=True)

    # Brand colours sampled from the wordmark
    a = np.asarray(src).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    band = (slice(200, 320),)
    def sample(x0, x1):
        sub = a[200:320, x0:x1].reshape(-1, 3)
        dark = sub[sub.min(axis=1) < 140]
        return "#%02X%02X%02X" % tuple(np.median(dark, axis=0).astype(int))
    colors = {"purple": sample(405, 826), "magenta": sample(836, 1237)}
    (ASSETS / "colors.json").write_text(json.dumps(colors, indent=2))
    print("Brand colours:", colors)
    print("Done.")


if __name__ == "__main__":
    main()
