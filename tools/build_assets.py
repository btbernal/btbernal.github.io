#!/usr/bin/env python3
"""Turn the room renders into web images and measure the wall screen.

For each room in tools/sources.json:
  1. download any missing render into renders-src/ (not committed)
  2. find the four corners of the dark wall screen in every shot
  3. line every shot up with the room's base shot, so lighting states cross-fade cleanly
  4. write AVIF and WebP at 1920 and 1280 wide into assets/rooms/<room>/
  5. write the screen corners (as fractions of the image) into assets/rooms.js

Run:  python3 tools/build_assets.py
Needs: Pillow 11.3+ (AVIF built in) and numpy.
"""
import json, pathlib, urllib.request
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "renders-src"
WIDTHS = (1920, 1280)


def screen_corners(im):
    """Corners of the dark screen that contains the image centre: TL, TR, BR, BL in pixels."""
    g = np.asarray(im.convert("L"), dtype=np.float32)
    h, w = g.shape
    dark = g < 75
    cy, cx = h // 2, w // 2
    if not dark[cy, cx]:
        raise SystemExit("image centre is not on the screen")

    def run(line, start, step):
        i = start
        while 0 <= i + step < len(line) and line[i + step]:
            i += step
        return i

    x0, x1 = run(dark[cy], cx, -1), run(dark[cy], cx, 1)
    y0, y1 = run(dark[:, cx], cy, -1), run(dark[:, cx], cy, 1)

    def edge(axis, pos, start, step):
        """Sub-pixel edge along a row/column: where brightness crosses halfway."""
        line = g[:, pos] if axis == "y" else g[pos]
        i = run(line < 75, start, step)
        a, b = line[i], line[min(max(i + 2 * step, 0), len(line) - 1)]
        mid = (a + b) / 2
        j = i
        while 0 <= j + step < len(line) and (line[j] - mid) * (a - mid) > 0:
            j += step
        return j - step / 2

    inset_x, inset_y = (x1 - x0) * 0.04, (y1 - y0) * 0.06
    xl, xr = int(x0 + inset_x), int(x1 - inset_x)
    yt, yb = int(y0 + inset_y), int(y1 - inset_y)
    top = [(xl, edge("y", xl, cy, -1)), (xr, edge("y", xr, cy, -1))]
    bot = [(xl, edge("y", xl, cy, 1)), (xr, edge("y", xr, cy, 1))]
    left = [(edge("x", yt, cx, -1), yt), (edge("x", yb, cx, -1), yb)]
    right = [(edge("x", yt, cx, 1), yt), (edge("x", yb, cx, 1), yb)]

    def meet(l1, l2):
        (xa, ya), (xb, yb_) = l1
        (xc, yc), (xd, yd) = l2
        d = (xa - xb) * (yc - yd) - (ya - yb_) * (xc - xd)
        px = ((xa * yb_ - ya * xb) * (xc - xd) - (xa - xb) * (xc * yd - yc * xd)) / d
        py = ((xa * yb_ - ya * xb) * (yc - yd) - (ya - yb_) * (xc * yd - yc * xd)) / d
        return px, py

    return [meet(top, left), meet(top, right), meet(bot, right), meet(bot, left)]


def align(im, corners, base_size, base_corners):
    """Scale and shift a shot so its screen sits where the base shot's screen sits."""
    c, b = np.array(corners), np.array(base_corners)
    sx = (b[:, 0].max() - b[:, 0].min()) / (c[:, 0].max() - c[:, 0].min())
    sy = (b[:, 1].max() - b[:, 1].min()) / (c[:, 1].max() - c[:, 1].min())
    tx, ty = b[:, 0].mean() - sx * c[:, 0].mean(), b[:, 1].mean() - sy * c[:, 1].mean()
    # PIL wants the inverse map: output pixel -> input pixel
    return im.transform(base_size, Image.AFFINE, (1 / sx, 0, -tx / sx, 0, 1 / sy, -ty / sy), Image.BICUBIC)


def main():
    rooms = json.loads((ROOT / "tools/sources.json").read_text())
    SRC.mkdir(exist_ok=True)
    out = {}
    for room, spec in rooms.items():
        shots = {}
        for state, url in spec["shots"].items():
            p = SRC / f"{room}-{state}.png"
            if not p.exists():
                print("downloading", p.name)
                req = urllib.request.Request(url, headers={"User-Agent": "curl/8"})  # the CDN refuses Python's default agent
                p.write_bytes(urllib.request.urlopen(req).read())
            shots[state] = Image.open(p).convert("RGB")
        base = shots[spec["base"]]
        base_c = screen_corners(base)
        dest = ROOT / "assets/rooms" / room
        dest.mkdir(parents=True, exist_ok=True)
        for state, im in shots.items():
            if state != spec["base"]:
                im = align(im, screen_corners(im), base.size, base_c)
                err = np.abs(np.array(screen_corners(im)) - np.array(base_c)).max()
                print(f"{room}/{state}: aligned, screen within {err:.1f}px of base")
            for w in WIDTHS:
                r = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
                r.save(dest / f"{state}-{w}.avif", quality=58, speed=3)
                r.save(dest / f"{state}-{w}.webp", quality=80, method=6)
        W, H = base.size
        out[room] = {
            "aspect": round(W / H, 5),
            "screen": [[round(x / W, 5), round(y / H, 5)] for x, y in base_c],
            "states": list(shots),
        }
        print(room, out[room])
    (ROOT / "assets/rooms.js").write_text(
        "/* Written by tools/build_assets.py. Screen corners are fractions of the image: TL, TR, BR, BL. */\n"
        "window.ROOM_SHOTS = " + json.dumps(out, indent=2) + ";\n")


if __name__ == "__main__":
    main()
