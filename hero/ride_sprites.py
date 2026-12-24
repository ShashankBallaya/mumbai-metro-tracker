"""Draws the cab front (--front), then straightens the raw ride frames and packs them as WebP for the page.

The camera looks 32 degrees along the track and 8 degrees down, so the raw track runs downhill. Each column
is moved by a fixed slope: the track becomes level, verticals stay vertical, and every sprite slides or
repeats sideways with no seam.
"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
RAW = Path(__file__).parent / "frames" / "ride"
OUT = Path(__file__).parent.parent / "public" / "ride"

def front():
    k = 400; W, H = int(3.2 * k), int(3.6 * k)          # y -1.6..1.6, z 0.5..4.1
    P = lambda *p: [((y + 1.6) * k, (4.1 - z) * k) for y, z in p]
    c = Image.new("RGB", (W, H), (12, 32, 130)); d = ImageDraw.Draw(c)
    e = Image.new("RGB", (W, H)); g = ImageDraw.Draw(e)
    k_ = Image.new("RGB", (W, H)); n = ImageDraw.Draw(k_)
    d.polygon(P((-1.6, 1.66), (-1.05, 1.56), (0, 1.52), (1.05, 1.56), (1.6, 1.66), (1.6, 4.1), (-1.6, 4.1)), fill=(7, 7, 9))
    for s in (-1, 1):
        d.polygon(P((s * 1.6, 3.5), (s * 1.3, 3.42), (s * 1.2, 1.75), (s * 1.22, 1.2), (s * .82, .92), (s * .9, .78), (s * 1.6, 1.1)), fill=(228, 228, 228))
        n.polygon(P((s * 1.6, 3.5), (s * 1.3, 3.42), (s * 1.2, 1.75), (s * 1.22, 1.2), (s * .82, .92), (s * .9, .78), (s * 1.6, 1.1)), fill="white")
        d.polygon(P((s * 1.17, 1.62), (s * 1.04, 1.6), (s * .86, 1.02), (s * 1.17, 1.24)), fill=(9, 9, 11))
        n.polygon(P((s * 1.17, 1.62), (s * 1.04, 1.6), (s * .86, 1.02), (s * 1.17, 1.24)), fill="black")
        g.polygon(P((s * 1.145, 1.57), (s * 1.065, 1.56), (s * 1.0, 1.32), (s * 1.145, 1.3)), fill=(255, 150, 40))
        for y, z in ((1.1, 1.21), (1.02, 1.19), (1.03, 1.1), (.95, 1.1)):
            x0, y0 = P((s * y, z))[0]; r = 15; g.ellipse((x0 - r, y0 - r, x0 + r, y0 + r), fill=(255, 250, 235))
        d.rounded_rectangle([*map(int, P((min(s * .7, s * 1.14), 3.0))[0]), *map(int, P((max(s * .7, s * 1.14), 2.05))[0])], 26, fill=(30, 36, 44))
    d.rounded_rectangle([*map(int, P((-.6, 3.0))[0]), *map(int, P((.6, 2.0))[0])], 26, fill=(34, 41, 50))
    # A dim cab behind the glass, and the wiper.
    g.rounded_rectangle([*map(int, P((-.55, 2.95))[0]), *map(int, P((.55, 2.1))[0])], 22, fill=(16, 17, 16))
    d.line(P((-.42, 2.62), (0.0, 2.12)), fill=(2, 2, 2), width=14)
    d.rectangle([*map(int, P((-.45, 3.36))[0]), *map(int, P((.45, 3.12))[0])], fill=(3, 3, 3))
    f = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", 62)
    g.text(P((0, 3.24))[0], "MUMBAI METRO", font=f, fill=(255, 165, 20), anchor="mm")
    for y, z in ((-.05, 3.62), (.05, 3.62)):
        x0, y0 = P((y, z))[0]; g.ellipse((x0 - 9, y0 - 9, x0 + 9, y0 + 9), fill=(255, 250, 235))
    RAW.mkdir(parents=True, exist_ok=True)
    c.filter(ImageFilter.GaussianBlur(1)).save(RAW / "front_col.png"); k_.save(RAW / "front_mask.png"); e.filter(ImageFilter.GaussianBlur(1.5)).save(RAW / "front_emit.png")

def straighten(name):
    m = json.loads((RAW / f"{name}.json").read_text()); a = np.asarray(Image.open(RAW / f"{name}.png").convert("RGBA")).astype(np.float32)
    a[..., :3] *= a[..., 3:] / 255
    h, w = a.shape[:2]; H = round((m["v1"] - m["v0"]) * m["ppm"]); out = np.zeros((H, w, 4), np.float32); rows = np.arange(H)
    for i in range(w):
        x = m["x0"] + (i + .5) / m["ppm"]
        top = (m["hi"] - (m["v1"] - m["slope"] * x)) * m["ppm"]
        y = rows + top; y0 = np.floor(y).astype(int); t = (y - y0)[:, None]
        p = lambda q: a[np.clip(q, 0, h - 1), i] * ((q >= 0) & (q < h))[:, None]
        out[:, i] = p(y0) * (1 - t) + p(y0 + 1) * t
    al = np.maximum(out[..., 3:], 1e-3); out[..., :3] = np.where(out[..., 3:] > .5, out[..., :3] * 255 / al, 0)
    return Image.fromarray(np.clip(out + .5, 0, 255).astype(np.uint8), "RGBA"), m

if "--front" in sys.argv: front(); sys.exit()
ART = RAW
for RAW, OUT in ((ART, OUT), (ART / "day", OUT / "day")):      # night edition, then morning edition
    if not RAW.exists(): continue
    OUT.mkdir(parents=True, exist_ok=True)
    for f in sorted(RAW.glob("*.json")):
        if f.stem.endswith("_mask"): continue
        im, m = straighten(f.stem)
        if f.stem == "city": im = im.filter(ImageFilter.GaussianBlur(1.1))   # far away, out of focus
        if f.stem[0] == "p" and f.stem[1:].isdigit():   # people stand near the lens, against the light
            q = np.asarray(im.filter(ImageFilter.GaussianBlur(0.7))).astype(np.float32); q[..., :3] *= 0.72 if RAW == ART else 0.94
            im = Image.fromarray(q.astype(np.uint8), "RGBA")
        im.save(OUT / f"{f.stem}.webp", quality=84, alpha_quality=90, method=6)
        if (ART / f"{f.stem}_mask.json").exists():
            # The line-coloured parts alone, a little brighter: the page multiplies them by the line's colour. One mask serves both.
            here, RAW = RAW, ART
            k = np.asarray(straighten(f.stem + "_mask")[0].convert("RGB").filter(ImageFilter.MaxFilter(3)))[..., 0].astype(np.float32)
            RAW = here
            a = np.asarray(im).astype(np.float32); a[..., :3] = np.clip(a[..., :3] * 1.18, 0, 255); a[..., 3] *= k / 255
            Image.fromarray(a.astype(np.uint8), "RGBA").save(OUT / f"{f.stem}_paint.webp", quality=84, alpha_quality=90, method=6)
        print(OUT.name, f.stem, im.size, (OUT / f"{f.stem}.webp").stat().st_size // 1024, "KB", [round(m["x0"], 3), round(m["v1"], 3), round(m["ppm"], 3)])
