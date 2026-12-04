"""
Paints the fir-branch textures used by the Light Up the Tree scene.

Writes two PNGs into src/assets/tree/:
  fir-branch.png         colour + alpha, two branch variants side by side
  fir-branch-normal.png  matching normal map, so the needles catch the light

Run:  python scripts/make-branch-textures.py
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

TILE_W, TILE_H = 512, 1024      # one branch, base at the bottom, tip at the top
SS = 2                          # supersampling for smooth needle edges
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'tree')

# Fraser-fir greens: deep tops, lighter new growth, a few silvery undersides.
TOP = [(34, 66, 36), (42, 80, 42), (52, 94, 48), (30, 58, 34)]
NEW_GROWTH = [(78, 122, 58), (92, 136, 66)]
UNDERSIDE = [(86, 118, 104), (98, 130, 116)]
WOOD = (74, 52, 34)
FILL = (32, 60, 34)  # colour under transparent pixels, avoids dark fringes


def clamp(c):
    return tuple(int(max(0, min(255, v))) for v in c)


def scale(c, k):
    return clamp(v * k for v in c)


def curve(p0, p1, bend, n=24):
    """Points along a gently bent stem from p0 to p1."""
    (x0, y0), (x1, y1) = p0, p1
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy)
    nx, ny = -dy / length, dx / length
    pts = []
    for i in range(n + 1):
        t = i / n
        off = math.sin(t * math.pi) * bend
        pts.append((x0 + dx * t + nx * off, y0 + dy * t + ny * off))
    return pts


def paint_branch(seed):
    rnd = random.Random(seed)
    W, H = TILE_W * SS, TILE_H * SS
    rgb = Image.new('RGB', (W, H), FILL)
    alpha = Image.new('L', (W, H), 0)
    height = Image.new('L', (W, H), 0)
    dc, da, dh = ImageDraw.Draw(rgb), ImageDraw.Draw(alpha), ImageDraw.Draw(height)

    # main stem, then alternating side twigs that shorten toward the tip
    main = curve((W * 0.5, H * 0.985), (W * (0.5 + rnd.uniform(-0.04, 0.04)), H * 0.03), rnd.uniform(-30, 30), n=40)
    twigs = [(main, 1.0)]
    k = 0
    for i in range(2, len(main) - 2):
        if rnd.random() < 0.95:
            for side in (-1, 1):
                if rnd.random() < 0.06:
                    continue
                t = i / len(main)
                bx, by = main[i]
                px, py = main[i + 1]
                ang = math.atan2(py - by, px - bx) + side * math.radians(rnd.uniform(38, 55))
                length = H * (0.34 * (1 - t) + 0.08) * rnd.uniform(0.8, 1.05)
                length = min(length, W * 0.47 / max(0.2, abs(math.cos(ang))))
                end = (bx + math.cos(ang) * length, by + math.sin(ang) * length)
                twigs.append((curve((bx, by), end, side * rnd.uniform(-12, 4) * SS, 10), 0.75))
                k += 1

    needles = []
    for pts, weight in twigs:
        total = len(pts) - 1
        for j in range(total):
            (x0, y0), (x1, y1) = pts[j], pts[j + 1]
            seg = math.hypot(x1 - x0, y1 - y0)
            dirx, diry = (x1 - x0) / seg, (y1 - y0) / seg
            steps = max(1, int(seg / (2.5 * SS)))
            for s in range(steps):
                f = s / steps
                bx, by = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
                along = (j + f) / total          # 0 at twig base, 1 at tip
                for side in (-1, 1):
                    if rnd.random() < 0.12:
                        continue
                    a = math.atan2(diry, dirx) + side * math.radians(rnd.uniform(48, 78))
                    a += math.radians(rnd.uniform(-8, 8))
                    L = SS * rnd.uniform(36, 52) * (1 - 0.35 * along) * weight ** 0.3
                    L *= rnd.uniform(0.55, 1.0)  # foreshortening: some needles point at the viewer
                    needles.append((bx, by, a, L, along, rnd.random()))

        # twig wood drawn under the needles
        w = int(SS * (5 if weight == 1.0 else 2.5))
        dc.line(pts, fill=WOOD, width=w)
        da.line(pts, fill=255, width=w)
        dh.line(pts, fill=150, width=w)

    rnd.shuffle(needles)
    for bx, by, a, L, along, r in needles:
        cos_a, sin_a = math.cos(a), math.sin(a)
        nx, ny = -sin_a, cos_a
        w = SS * rnd.uniform(1.5, 2.0)
        poly = [
            (bx + nx * w * 0.6, by + ny * w * 0.6),
            (bx + cos_a * L * 0.82 + nx * w * 0.5, by + sin_a * L * 0.82 + ny * w * 0.5),
            (bx + cos_a * L, by + sin_a * L),
            (bx + cos_a * L * 0.82 - nx * w * 0.5, by + sin_a * L * 0.82 - ny * w * 0.5),
            (bx - nx * w * 0.6, by - ny * w * 0.6),
        ]
        if r < 0.1:
            base = rnd.choice(UNDERSIDE)
        elif along > 0.82 and r < 0.55:
            base = rnd.choice(NEW_GROWTH)
        else:
            base = rnd.choice(TOP)
        shade = rnd.uniform(0.72, 1.12) * (0.82 + 0.25 * along)   # darker deep in the branch
        col = scale(base, shade)
        dc.polygon(poly, fill=col)
        da.polygon(poly, fill=255)
        h = int(110 + 120 * rnd.random())
        dh.polygon(poly, fill=h - 40)
        mid0 = (bx + cos_a * L * 0.12, by + sin_a * L * 0.12)
        mid1 = (bx + cos_a * L * 0.86, by + sin_a * L * 0.86)
        dc.line([mid0, mid1], fill=scale(col, 1.28), width=max(1, SS // 2))
        dh.line([mid0, mid1], fill=h, width=SS)

    size = (TILE_W, TILE_H)
    return (rgb.resize(size, Image.LANCZOS),
            alpha.resize(size, Image.LANCZOS),
            height.resize(size, Image.LANCZOS))


def normal_map(height_img, strength=3.2):
    h = np.asarray(height_img.filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255.0
    dx = np.zeros_like(h); dy = np.zeros_like(h)
    dx[:, 1:-1] = (h[:, 2:] - h[:, :-2]) * 0.5
    dy[1:-1, :] = (h[2:, :] - h[:-2, :]) * 0.5
    nx, ny, nz = -dx * strength, dy * strength, np.ones_like(h)   # OpenGL convention, +Y up
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    out = np.stack([nx / n, ny / n, nz / n], axis=-1)
    return Image.fromarray(((out * 0.5 + 0.5) * 255).astype(np.uint8), 'RGB')


def main():
    os.makedirs(OUT, exist_ok=True)
    atlas = Image.new('RGBA', (TILE_W * 2, TILE_H))
    normals = Image.new('RGB', (TILE_W * 2, TILE_H), (128, 128, 255))
    for i, seed in enumerate((11, 47)):
        rgb, alpha, height = paint_branch(seed)
        tile = rgb.copy()
        tile.putalpha(alpha)
        atlas.paste(tile, (i * TILE_W, 0))
        normals.paste(normal_map(height), (i * TILE_W, 0))
    atlas.save(os.path.join(OUT, 'fir-branch.png'), optimize=True)
    normals.save(os.path.join(OUT, 'fir-branch-normal.png'), optimize=True)
    print('wrote', os.path.abspath(OUT))


if __name__ == '__main__':
    main()
