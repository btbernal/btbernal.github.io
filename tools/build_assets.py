#!/usr/bin/env python3
"""Turn the room renders into web images and measure the wall screen.

For each room in tools/sources.json:
  1. download any missing render into renders-src/ (not committed)
  2. find the four corners of the dark wall screen (or, for the gallery, each blank print) in every shot
  3. line every shot up with the room's base shot, so lighting states cross-fade cleanly
     (a shot with no screen or prints, like the outside of the house, is lined up by its edges)
  4. outside the house (a model on a plain backdrop), make room around the model for the headline, and cut out
     the little figure at the door and the clip of him walking up (the clip needs ffmpeg)
  5. write AVIF and WebP at 1920 and 1280 wide (or the room's own "widths") into assets/rooms/<room>/
  6. write the screen corners (as fractions of the image) into assets/rooms.js

Run:  python3 tools/build_assets.py            (every room)
      python3 tools/build_assets.py outside    (just the rooms named)
      python3 tools/build_assets.py --depth    (only remake the depth maps, for every room or the rooms named)
Needs: Pillow 11.3+ (AVIF built in) and numpy.
"""
import hashlib, json, pathlib, shutil, subprocess, sys, urllib.request
import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "renders-src"
WIDTHS = (1920, 1280)
TRIM = 10   # pixels trimmed off every edge of a 2304-wide render (more on a bigger one, in proportion)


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


def extend(im, k, aspect):
    """Make room around a model shot on a plain backdrop: shrink it toward the bottom centre of a
    wider canvas (as tall as the shot, `aspect` times as wide) and carry the backdrop on above it
    and out to both sides. Returns the new image and where the shrunken shot's corner landed."""
    W, H = im.size
    r = im.resize((round(W * k), round(H * k)), Image.LANCZOS)
    rw, rh = r.size
    Wc = round(H * aspect)
    x0, y0 = (Wc - rw) // 2, H - rh
    # above: the rows just under the top edge, carried upward and smoothed
    top = r.crop((0, 6, rw, 14)).resize((rw, 1), Image.BOX).resize((rw, y0 + 14), Image.BILINEAR)
    mid = Image.new("RGB", (rw, H))
    mid.paste(top.filter(ImageFilter.GaussianBlur(24)), (0, 0))
    mid.paste(r.crop((0, 14, rw, rh)), (0, y0 + 14))
    # sides: the outer strip (clear of the model) stretched outward, so the backdrop and the lawn's edge carry on
    s = int(0.065 * rw)
    out = Image.new("RGB", (Wc, H))
    out.paste(mid, (x0, 0))
    out.paste(mid.crop((4, 0, s, H)).resize((x0 + s, H), Image.BICUBIC), (0, 0))
    out.paste(mid.crop((rw - s, 0, rw - 4, H)).resize((Wc - x0 - rw + s, H), Image.BICUBIC), (x0 + rw - s, 0))
    return out, (x0, y0)


def fetch(url, p):
    """Download a render once. The file's name carries a few characters of its address, so swapping
    a render in sources.json fetches the new one and never reuses the old one's file."""
    p = p.with_name(f"{p.stem}-{hashlib.sha1(url.encode()).hexdigest()[:8]}{p.suffix}")
    if not p.exists():
        print("downloading", p.name)
        req = urllib.request.Request(url, headers={"User-Agent": "curl/8"})  # the CDN refuses Python's default agent
        p.write_bytes(urllib.request.urlopen(req).read())
    return p


def walk_clip(clip, dest, box, size, end):
    """Cut the part of a walk-up clip that sits over `box` (fractions of the render it was made
    from) into a small silent video. The clip is the render letterboxed to 16:9."""
    W0, H0 = size
    probe = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                            "-of", "csv=p=0", str(clip)], capture_output=True, text=True, check=True).stdout.strip().split(",")
    cw, ch = int(probe[0]), int(probe[1])
    sc = cw / W0
    bar = (ch - H0 * sc) / 2                 # black bars above and below the picture
    x, y = box[0] * W0 * sc, box[1] * H0 * sc + bar
    w, h = (box[2] - box[0]) * W0 * sc, (box[3] - box[1]) * H0 * sc
    even = lambda v: int(round(v / 2)) * 2
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(clip), "-t", str(end), "-an",
                    "-vf", f"crop={even(w)}:{even(h)}:{round(x)}:{round(y)}", "-c:v", "libx264", "-crf", "24",
                    "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dest)], check=True)


def slide(a, k, pick):
    """The smallest (np.minimum) or largest (np.maximum) value in a k by k square around each pixel."""
    r = k // 2
    for axis in (0, 1):
        p = np.pad(a, [(r, r) if i == axis else (0, 0) for i in (0, 1)], mode="edge")
        rows = [p[o:o + a.shape[0]] if axis == 0 else p[:, o:o + a.shape[1]] for o in range(k)]
        a = rows[0]
        for row in rows[1:]:
            a = pick(a, row)
    return a


def calm(a, view):
    """Take out of a depth map what makes straight things ripple as the camera sways.

    A depth map is patchy on thin things (window bars, railings, a lamp's arm, leaves) and along the
    side walls, and every patch slides its own distance, so a straight bar comes out wavy. Thin things
    are dropped back onto whatever is behind them, so they ride with it. And toward the left and right
    edges of what the room shows (`view`), everything eases into the room's own broad shape (floor,
    walls), which moves as one smooth surface. Big things in the middle of the room keep their depth."""
    h, w = a.shape
    odd = lambda share: int(round(w * share)) // 2 * 2 + 1
    opened = lambda m, k: slide(slide(m, k, np.minimum), k, np.maximum)
    kept = opened(a, odd(0.02))
    shape = opened(kept, odd(0.12))
    shape = np.asarray(Image.fromarray(np.round(shape * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w * 0.045)), float) / 255
    x = (np.arange(w) + 0.5) / w
    x0, x1 = (view[0], view[2]) if view else (0, 1)
    t = np.clip((np.minimum(x - x0, x1 - x) / (x1 - x0) - 0.03) / 0.24, 0, 1)
    t = t * t * (3 - 2 * t)
    return shape + (kept - shape) * t[None, :]


def depth_map(src, dest, size, T, around, view=None, width=1024):
    """A room's depth map (near things bright), cut to the still's own edges and softened for the
    page, which uses it to slide near things further than far ones as the camera sways. Returns
    the depth of the wall that `around` (x0, y0, x1, y1, fractions of the still) hangs on.
    `view` is the part of the still the room opens on, if it is not all of it."""
    d = Image.open(src).convert("L")
    W0, H0 = size
    kx, ky = d.width / W0, d.height / H0
    d = d.resize((width, round(width * (H0 - 2 * T) / (W0 - 2 * T))), Image.LANCZOS,
                 box=(T * kx, T * ky, d.width - T * kx, d.height - T * ky))
    a = np.asarray(d, float) / 255
    x0, y0, x1, y1 = around
    mx, my = (x1 - x0) * 0.1, (y1 - y0) * 0.1
    wall = np.median(a[int(max(0, y0 - my) * d.height):int(min(1, y1 + my) * d.height),
                       int(max(0, x0 - mx) * d.width):int(min(1, x1 + mx) * d.width)])
    # What is further off than that wall is the view through a window. Left alone it would smear
    # between the window's bars, so each pane is filled in from its frame and moves with it.
    hole = a < wall - 0.03
    for _ in range(max(a.shape)):
        if not hole.any():
            break
        known = np.pad(np.where(hole, -1.0, a), 1, constant_values=-1.0)
        near = np.max([known[1 + dy:1 + dy + a.shape[0], 1 + dx:1 + dx + a.shape[1]]
                       for dy in (-1, 0, 1) for dx in (-1, 0, 1)], axis=0)
        grow = hole & (near >= 0)
        a[grow] = near[grow]
        hole &= ~grow
    d = Image.fromarray(np.round(calm(a, view) * 255).astype(np.uint8))
    # Ripples in the map would bend straight things like window bars, so they are evened out without
    # softening edges. Then near things grow by a pixel or two, so the stretch at their edges lands
    # on what is behind them.
    d = d.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1.1))
    d.save(dest, quality=86, method=6)
    return round(float(wall), 4)


def hangs_on(room):
    """The box around a room's screen, or around all the gallery's prints: x0, y0, x1, y1."""
    pts = np.array(room.get("frames") or [c + c for c in room["screen"]])
    return [pts[:, 0].min(), pts[:, 1].min(), pts[:, 2].max(), pts[:, 3].max()]


def main():
    rooms = json.loads((ROOT / "tools/sources.json").read_text())
    SRC.mkdir(exist_ok=True)
    Image.MAX_IMAGE_PIXELS = None            # the kitchen renders are 4K
    out = {}
    depth_only = "--depth" in sys.argv       # leave the stills alone and only remake the depth maps
    only = [a for a in sys.argv[1:] if not a.startswith("--")]   # room names: rebuild just those, and keep the rest as they are
    js = ROOT / "assets/rooms.js"
    if only or depth_only:
        out = json.loads(js.read_text().split("window.ROOM_SHOTS = ", 1)[1].rstrip().rstrip(";"))
    for room, spec in rooms.items():
        if only and room not in only:
            continue
        if depth_only:
            if "depth" in spec:
                W0, H0 = Image.open(fetch(spec["shots"][spec["base"]], SRC / f"{room}-{spec['base']}.png")).size
                out[room]["depth"] = depth_map(fetch(spec["depth"], SRC / f"{room}-depth.png"), ROOT / "assets/rooms" / room / "depth.webp",
                                               (W0, H0), round(TRIM * W0 / 2304), hangs_on(out[room]), out[room].get("view"))
                print(room, "depth", out[room]["depth"])
            continue
        shots = {}
        for state, url in spec["shots"].items():
            shots[state] = Image.open(fetch(url, SRC / f"{room}-{state}.png")).convert("RGB")
        base = shots[spec["base"]]
        seeds = spec.get("frames")           # a gallery wall: blank prints instead of a screen
        hand = spec.get("screen_box")        # a screen measured by hand (x0, y0, x1, y1): shots are lined up by their edges
        if seeds:
            rects = [flat_rect(base, cx, cy) for cx, cy in seeds]
            anchor = max(range(len(rects)), key=lambda i: (rects[i][2] - rects[i][0]) * (rects[i][3] - rects[i][1]))
            find = lambda im: rect_corners(flat_rect(im, *seeds[anchor]))
        elif hand or not spec.get("screen", True):
            find = None                      # no screen to measure: the outside of the house, or a hand-measured one
        else:
            find = screen_corners
        base_c = find(base) if find else None
        dest = ROOT / "assets/rooms" / room
        dest.mkdir(parents=True, exist_ok=True)
        # line every state up with the base
        for state, im in list(shots.items()):
            if state == spec["base"]:
                continue
            if find:
                im = align(im, find(im), base.size, base_c)
                err = np.abs(np.array(find(im)) - np.array(base_c)).max()
            else:
                im, err = align_edges(im, base)
            shots[state] = im
            print(f"{room}/{state}: aligned, within {err:.1f}px of base")
        # the little figure at the front door: the same shot with him in it, one for each light
        fig = spec.get("figure")
        figs = {}
        for state, url in (fig or {}).get("shots", {}).items():
            # an edit of the empty shot, so it already sits on it pixel for pixel (and he would throw the edge matching off)
            figs[state] = Image.open(fetch(url, SRC / f"{room}-figure-{state}.png")).convert("RGB").resize(base.size, Image.LANCZOS)
        # An edited shot comes back a few pixels short at the top and bottom once it is lined up,
        # so every state loses the same thin margin and no dark strip shows at the edge.
        W0, H0 = base.size
        T = round(TRIM * W0 / 2304)
        widths = spec.get("widths", WIDTHS)
        ext = spec.get("extend")             # a model on a backdrop, with room made around it
        trim = lambda im: im.crop((T, T, W0 - T, H0 - T))
        finish = lambda im: extend(trim(im), ext["k"], ext["aspect"])[0] if ext else trim(im)
        walls = {}
        for state, im in shots.items():
            im = finish(im)
            walls[state] = wall_color(im)
            for w in widths:
                r = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS)
                r.save(dest / f"{state}-{w}.avif", quality=58, speed=3)
                r.save(dest / f"{state}-{w}.webp", quality=80, method=6)
        walls.update(spec.get("wall", {}))               # a colour picked by hand wins
        W, H = W0 - 2 * T, H0 - 2 * T
        fx = lambda x: round((x - T) / W, 5)             # pixels in the full render -> fraction of the trimmed image
        fy = lambda y: round((y - T) / H, 5)
        box = lambda d: [fx(d[0] * W0), fy(d[1] * H0), fx(d[2] * W0), fy(d[3] * H0)]
        out[room] = {"aspect": round(W / H, 5), "states": [s for s in ("day", "dusk", "night") if s in shots], "wall": walls}
        if ext:                                          # the shot was shrunk onto a wider canvas: follow it there
            k = ext["k"]
            (ex, ey), rw = extend(trim(base), k, ext["aspect"])[1], round(W * k)
            Wc = round(H * ext["aspect"])
            fx = lambda x: round((ex + (x - T) * k) / Wc, 5)
            fy = lambda y: round((ey + (y - T) * k) / H, 5)
            out[room]["aspect"] = round(Wc / H, 5)
            out[room]["fit"] = round(ext["span"] * rw / Wc, 4)   # the share of the still's width a phone shows
        if list(widths) != list(WIDTHS):
            out[room]["widths"] = sorted(widths)
        if "door" in spec:                               # measured by hand, as fractions of the full render
            out[room]["door"] = box(spec["door"])
        if "roofline" in spec:
            out[room]["roofline"] = fy(spec["roofline"] * H0)
        if fig:
            # him at the door as a small picture, and (where there is a clip) walking up as a small video
            rb = fig["box"]                              # of the render; kept inside the trimmed part of it
            rb = [max(rb[0], T / W0), max(rb[1], T / H0), min(rb[2], 1 - T / W0), min(rb[3], 1 - T / H0)]
            b = [min(1.0, v) for v in box(rb)]
            for state, im in figs.items():
                im = finish(im)
                crop = im.crop((round(b[0] * im.width), round(b[1] * im.height), round(b[2] * im.width), round(b[3] * im.height)))
                crop.save(dest / f"figure-{state}.webp", quality=84, method=6)
            walks = []
            for state, w in fig.get("walk", {}).items():
                if not shutil.which("ffmpeg"):
                    print("ffmpeg not found: skipping the walk-up clip")
                    break
                walk_clip(fetch(w["clip"], SRC / f"{room}-walk-{state}.mp4"), dest / f"walk-{state}.mp4", rb, (W0, H0), w["end"])
                walks.append(state)
            out[room]["figure"] = {"box": b, "states": sorted(figs), "walk": walks}
        if "view" in spec:                               # the part of the still the room opens on
            out[room]["view"] = [max(0, v) if i < 2 else min(1, v) for i, v in enumerate(box(spec["view"]))]
        if seeds:
            out[room]["frames"] = [[fx(r[0]), fy(r[1]), fx(r[2]), fy(r[3])] for r in rects]
        elif find:
            out[room]["screen"] = [[fx(x), fy(y)] for x, y in base_c]
        elif hand:
            b = box(hand)
            out[room]["screen"] = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]
        if "depth" in spec:                              # for the camera's slow sway: what is near and what is far
            out[room]["depth"] = depth_map(fetch(spec["depth"], SRC / f"{room}-depth.png"), dest / "depth.webp", (W0, H0), T,
                                           hangs_on(out[room]), out[room].get("view"))
            if "hold" in spec:                           # a wider patch to keep still than the screen alone (the kitchen's pendant hangs in front of it)
                out[room]["hold"] = [min(1, max(0, v)) for v in box(spec["hold"])]
        if "screen_cut" in spec:                         # something hanging in front of the screen: the outline to cut out of it
            out[room]["cut"] = [[fx(x * W0), fy(y * H0)] for x, y in spec["screen_cut"]]
        print(room, out[room])
    out = {room: out[room] for room in rooms if room in out}
    js.write_text(
        "/* Written by tools/build_assets.py. Positions are fractions of the image. screen: TL, TR, BR, BL. frames, door and view: x0, y0, x1, y1. cut: an outline. */\n"
        "window.ROOM_SHOTS = " + json.dumps(out, indent=2) + ";\n")


if __name__ == "__main__":
    main()
