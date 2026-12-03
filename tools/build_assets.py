#!/usr/bin/env python3
"""Turn the room renders into web images and measure the wall screen.

For each room in tools/sources.json:
  1. download any missing render into renders-src/ (not committed)
  2. find the four corners of the dark wall screen (or, for the gallery, each blank print) in every shot
  3. line every shot up with the room's base shot, so lighting states cross-fade cleanly
     (a shot with no screen or prints, like the outside of the house, is lined up by its edges)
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
TRIM = 10   # pixels trimmed off every edge of the full-size render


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


def flat_rect(im, cx, cy):
    """The flat rectangle (a blank print in a frame) around a seed point: x0, y0, x1, y1 in pixels.
    Walks out from the seed until the brightness steps, so it works in any light."""
    from PIL import ImageFilter
    g = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(1.2)), dtype=np.float32)
    h, w = g.shape

    def walk(line, start, step):
        i = start
        while 4 <= i + step < len(line) - 4 and abs(line[i + 3 * step] - line[i]) < 9:
            i += step
        return i + step

    x, y = int(cx * w), int(cy * h)
    x0, x1 = walk(g[y], x, -1), walk(g[y], x, 1)
    y0, y1 = walk(g[:, x], y, -1), walk(g[:, x], y, 1)
    # measure again a third of the way off-centre and keep the middle value, in case a line hit a speck
    xs, ys = [x - (x - x0) // 3, x, x + (x1 - x) // 3], [y - (y - y0) // 3, y, y + (y1 - y) // 3]
    med = lambda v: sorted(v)[1]
    return [med([walk(g[j], x, -1) for j in ys]), med([walk(g[:, i], y, -1) for i in xs]),
            med([walk(g[j], x, 1) for j in ys]), med([walk(g[:, i], y, 1) for i in xs])]


def rect_corners(r):
    return [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]


def wall_color(im):
    """Average colour of a strip at the top centre, used behind the image on phones."""
    w, h = im.size
    px = np.asarray(im.crop((int(w * .4), int(h * .02), int(w * .6), int(h * .06)))).reshape(-1, 3).mean(0)
    return "#%02x%02x%02x" % tuple(int(v) for v in px)


def align(im, corners, base_size, base_corners):
    """Scale and shift a shot so its screen sits where the base shot's screen sits."""
    c, b = np.array(corners), np.array(base_corners)
    sx = (b[:, 0].max() - b[:, 0].min()) / (c[:, 0].max() - c[:, 0].min())
    sy = (b[:, 1].max() - b[:, 1].min()) / (c[:, 1].max() - c[:, 1].min())
    tx, ty = b[:, 0].mean() - sx * c[:, 0].mean(), b[:, 1].mean() - sy * c[:, 1].mean()
    # PIL wants the inverse map: output pixel -> input pixel
    return im.transform(base_size, Image.AFFINE, (1 / sx, 0, -tx / sx, 0, 1 / sy, -ty / sy), Image.BICUBIC)


def edge_shift(im, base):
    """How far (dx, dy, in pixels) a shot sits from the base shot, read from the edges they share.
    The top two fifths are ignored: that is sky or windows, which change with the light."""
    def edges(i):
        g = np.asarray(i.convert("L").resize((base.width // 2, base.height // 2), Image.BILINEAR), dtype=np.float32)
        gy, gx = np.gradient(g)
        e = np.log1p(np.hypot(gx, gy))
        h, w = e.shape
        # fade the measured area in and out, so its own border is not mistaken for a shared edge
        wy = np.clip((np.arange(h) / h - 0.4) / 0.1, 0, 1) * np.clip((1 - np.arange(h) / h) / 0.06, 0, 1)
        wx = np.clip(np.minimum(np.arange(w), w - 1 - np.arange(w)) / (0.06 * w), 0, 1)
        win = np.outer(wy, wx)
        return (e - (e * win).sum() / win.sum()) * win
    a, b = edges(im), edges(base)
    F = np.fft.rfft2(a) * np.conj(np.fft.rfft2(b))
    r = np.fft.irfft2(F / (np.abs(F) + 1e-6), s=a.shape)
    R = 10                                   # look no further than 20px either way
    win = np.roll(np.roll(r, R, 0), R, 1)[: 2 * R + 1, : 2 * R + 1]
    py, px = np.unravel_index(win.argmax(), win.shape)

    def peak(v, i):                          # sub-pixel: fit a parabola through the peak and its neighbours
        if 0 < i < len(v) - 1:
            d = v[i - 1] - 2 * v[i] + v[i + 1]
            return i + (0.5 * (v[i - 1] - v[i + 1]) / d if d else 0)
        return i
    return 2 * (peak(win[py], px) - R), 2 * (peak(win[:, px], py) - R)


def align_edges(im, base):
    """Line a shot up with the base when there is no screen to measure: fit it to the base's width,
    centre it, then nudge it by whatever offset the shared edges show."""
    s = base.width / im.width
    tx, ty = 0.0, (base.height - s * im.height) / 2
    fit = lambda: im.transform(base.size, Image.AFFINE, (1 / s, 0, -tx / s, 0, 1 / s, -ty / s), Image.BICUBIC)
    dx, dy = edge_shift(fit(), base)
    tx, ty = tx - dx, ty - dy
    out = fit()
    return out, max(abs(v) for v in edge_shift(out, base))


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
        seeds = spec.get("frames")           # a gallery wall: blank prints instead of a screen
        if seeds:
            rects = [flat_rect(base, cx, cy) for cx, cy in seeds]
            anchor = max(range(len(rects)), key=lambda i: (rects[i][2] - rects[i][0]) * (rects[i][3] - rects[i][1]))
            find = lambda im: rect_corners(flat_rect(im, *seeds[anchor]))
        elif spec.get("screen", True):
            find = screen_corners
        else:
            find = None                      # no screen: the outside of the house
        base_c = find(base) if find else None
        dest = ROOT / "assets/rooms" / room
        dest.mkdir(parents=True, exist_ok=True)
        walls = {}
        # An edited shot comes back a few pixels short at the top and bottom once it is lined up,
        # so every state loses the same thin margin and no dark strip shows at the edge.
        W0, H0 = base.size
        box = (TRIM, TRIM, W0 - TRIM, H0 - TRIM)
        for state, im in shots.items():
            if state != spec["base"]:
                if find:
                    im = align(im, find(im), base.size, base_c)
                    err = np.abs(np.array(find(im)) - np.array(base_c)).max()
                else:
                    im, err = align_edges(im, base)
                print(f"{room}/{state}: aligned, within {err:.1f}px of base")
            im = im.crop(box)
            walls[state] = wall_color(im)
            for w in WIDTHS:
                r = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
                r.save(dest / f"{state}-{w}.avif", quality=58, speed=3)
                r.save(dest / f"{state}-{w}.webp", quality=80, method=6)
        walls.update(spec.get("wall", {}))               # a colour picked by hand wins
        W, H = W0 - 2 * TRIM, H0 - 2 * TRIM
        fx = lambda x: round((x - TRIM) / W, 5)          # pixels in the full render -> fraction of the trimmed image
        fy = lambda y: round((y - TRIM) / H, 5)
        out[room] = {"aspect": round(W / H, 5), "states": [s for s in ("day", "dusk", "night") if s in shots], "wall": walls}
        if "door" in spec:                               # measured by hand, as fractions of the full render
            d = spec["door"]
            out[room]["door"] = [fx(d[0] * W0), fy(d[1] * H0), fx(d[2] * W0), fy(d[3] * H0)]
        if "roofline" in spec:
            out[room]["roofline"] = fy(spec["roofline"] * H0)
        if seeds:
            out[room]["frames"] = [[fx(r[0]), fy(r[1]), fx(r[2]), fy(r[3])] for r in rects]
        elif find:
            out[room]["screen"] = [[fx(x), fy(y)] for x, y in base_c]
        print(room, out[room])
    (ROOT / "assets/rooms.js").write_text(
        "/* Written by tools/build_assets.py. Positions are fractions of the image. screen: TL, TR, BR, BL. frames and door: x0, y0, x1, y1. */\n"
        "window.ROOM_SHOTS = " + json.dumps(out, indent=2) + ";\n")


if __name__ == "__main__":
    main()
