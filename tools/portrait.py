"""Cut the portrait off its plain studio backdrop, for the about screen and the gallery print.

Run:  python3 tools/portrait.py photo.png            (writes assets/brian.webp, 900 px, clear background)

Use a square photo, head and shoulders, on a plain backdrop that is clearly a different colour from
the hair, skin and clothes.

The backdrop is a smooth pale blue, so it is modelled as a gentle gradient fitted to the photo's
borders. How far a pixel is from that backdrop gives a soft matte; GrabCut settles the solid parts.
"""
import sys
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parent.parent / "assets/brian.webp")
bgr = cv2.imread(src)
h, w = bgr.shape[:2]
lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB).astype(np.float32)

# backdrop samples: the top band and the two side bands above the shoulders
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
u, v = xx / w, yy / h
band = (v < 0.08) | ((u < 0.07) & (v < 0.6)) | ((u > 0.93) & (v < 0.6)) | ((u < 0.22) & (v < 0.3)) | ((u > 0.78) & (v < 0.3))
A = np.stack([np.ones_like(u), u, v, u * u, u * v, v * v, u * u * v, u * v * v, v * v * v], -1)
W = np.array([0.3, 1.0, 1.0], np.float32)             # the backdrop darkens lower down, so colour counts more than light
known = band.copy()
for _ in range(3):                                   # fit, then widen to all the backdrop the fit reaches, and fit again
    coef = np.linalg.lstsq(A[known], lab[known], rcond=None)[0]
    back = A @ coef                                   # the backdrop as it would be behind him
    dist = np.sqrt((((lab - back) * W) ** 2).sum(-1))
    n, lab_i, stats, _ = cv2.connectedComponentsWithStats((dist < 5.0).astype(np.uint8), 8)
    known = lab_i == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
print("backdrop found:", round(float(known.mean()), 3))

lo, hi = 4.0, 13.0
soft = np.clip((dist - lo) / (hi - lo), 0, 1)

# Hair: the backdrop is every patch of backdrop colour big enough to be a real gap between wisps, not a
# glint on wet hair. Around those patches the colour decides how clear a pixel is; elsewhere he is solid.
n, lab_i, stats, cent = cv2.connectedComponentsWithStats((dist < 7.0).astype(np.uint8), 8)
main = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
keep = np.zeros(n, bool)
keep[1:] = (stats[1:, cv2.CC_STAT_AREA] > 90) & (cent[1:, 1] < 0.3 * h)
keep[main] = True
gap = keep[lab_i].astype(np.uint8)
zone = cv2.dilate(gap, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
top = cv2.GaussianBlur(np.where(zone == 1, soft, 1.0).astype(np.float32), (0, 0), 0.6)

# Neck, shoulders and sweater have a clean edge, and the knit's pale highlights sit close to the backdrop's
# colour, so there GrabCut draws the line instead.
mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
mask[dist < 6.0] = cv2.GC_PR_BGD
mask[(lab_i == main) & (dist < 3.5)] = cv2.GC_BGD
mask[dist > 18] = cv2.GC_FGD
bg_m, fg_m = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
cv2.grabCut(bgr, mask, None, bg_m, fg_m, 5, cv2.GC_INIT_WITH_MASK)
solid = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
n, lab_j, stats, _ = cv2.connectedComponentsWithStats(solid, 8)
solid = (lab_j == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
flood = solid.copy(); cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 2)
low = cv2.GaussianBlur((flood != 2).astype(np.float32), (0, 0), 1.2)

t = np.clip((v - 0.60) / 0.04, 0, 1)                  # hair rules above the jaw, the clean edge below it
alpha = top * (1 - t) + low * t

# take the backdrop's colour out of the half-clear pixels
back_bgr = cv2.cvtColor(np.clip(back, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)
a3 = np.clip(alpha, 0.08, 1)[..., None]
fg = np.clip((bgr.astype(np.float32) - (1 - a3) * back_bgr) / a3, 0, 255)
fg = np.where(alpha[..., None] > 0.97, bgr.astype(np.float32), fg)
rgba = np.dstack([fg[..., ::-1].astype(np.uint8), np.round(alpha * 255).astype(np.uint8)])
Image.fromarray(rgba, "RGBA").resize((900, 900), Image.LANCZOS).save(out, quality=88, method=6)
print("wrote", out)
