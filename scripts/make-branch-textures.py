"""
Paints the fir-branch textures used by the Light Up the Tree scene.

Writes four PNGs into src/assets/tree/:
  fir-branch.png         realistic: colour + alpha, two branch variants side by side
  fir-branch-normal.png  matching normal map, so the needles catch the light
  fir-branch-toon.png    cel-shaded: the green tree cut out of reference/cel-trees.webp
  fir-branch-snow.png    snowy: the snow-covered tree cut out of the same picture

Run:  python scripts/make-branch-textures.py
      python scripts/make-branch-textures.py --painted   (paint the cel-shaded and
                                                          snowy boughs instead)
"""
import math
import os
import random
import sys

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


# ── Cel-shaded variant ─────────────────────────────────────────
# Painterly flat style: each sprig is a feather of tapered, leaf-like blades
# laid down in flat greens, darkest at the back and brightest on top.
TOON_DARK = [(30, 74, 44), (36, 84, 48)]
TOON_MID_DARK = [(52, 104, 58), (60, 112, 60)]
TOON_MID = [(66, 128, 64), (74, 136, 70)]
TOON_LIGHT = [(96, 160, 74), (112, 180, 82)]


def blade(x, y, ang, length, width, bend):
    """A tapered blade: rounded at the base, pointed at the tip, gently curved."""
    ca, sa = math.cos(ang), math.sin(ang)
    nx, ny = -sa, ca
    left, right = [], []
    steps = 10
    for k in range(steps + 1):
        t = k / steps
        off = bend * length * t * t
        cx = x + ca * length * t + nx * off
        cy = y + sa * length * t + ny * off
        w = width * (0.45 + 0.55 * math.sin(math.pi * min(1.0, t * 0.92 + 0.08))) * (1 - t) ** 0.35
        left.append((cx + nx * w, cy + ny * w))
        right.append((cx - nx * w, cy - ny * w))
    return left + right[::-1]


def sprig_blades(pts, size, rnd):
    """Blade layout for one sprig along a twig: list of (layer, polygon)."""
    seg = [0.0]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        seg.append(seg[-1] + math.hypot(x1 - x0, y1 - y0))
    total = seg[-1]

    def at(d):
        j = 0
        while j < len(seg) - 2 and seg[j + 1] < d:
            j += 1
        f = (d - seg[j]) / max(1e-6, seg[j + 1] - seg[j])
        (x0, y0), (x1, y1) = pts[j], pts[j + 1]
        return x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, math.atan2(y1 - y0, x1 - x0)

    out = []
    spacing = size * 0.13
    n = max(4, int(total / spacing))
    for i in range(n + 1):
        along = i / n
        if along < 0.08:
            continue
        x, y, axis = at(total * along)
        for side in (-1, 1):
            spread = math.radians(rnd.uniform(26, 44) * (1 - 0.45 * along))
            L = size * rnd.uniform(0.42, 0.56) * (1 - 0.42 * along)
            W = L * rnd.uniform(0.095, 0.12)
            ang = axis + side * spread
            bend = -side * rnd.uniform(0.05, 0.14)      # curls back toward the tip
            # layer: back blades dark, then lighter toward the tip and on the lit (left) side
            r = rnd.random()
            if along < 0.2 or r < 0.2:
                layer = 0
            elif side > 0 and r < 0.65:
                layer = 1
            elif along > 0.4 and (side < 0 or r > 0.85) and r < 0.9:
                layer = 3
            else:
                layer = 2
            out.append((layer, blade(x, y, ang, L, W, bend)))
    # a small fan of blades at the tip
    x, y, axis = at(total)
    for k in range(3):
        L = size * rnd.uniform(0.22, 0.3)
        out.append((3 if k == 1 else 2, blade(x - math.cos(axis) * L * 0.6, y - math.sin(axis) * L * 0.6,
                                             axis + (k - 1) * 0.28, L, L * 0.15, 0)))
    return out


SNOW_SHADOW = (176, 198, 224)
SNOW = (241, 246, 252)
SNOW_GLINT = (255, 255, 255)


def snow_caps(dc, da, pts, size, rnd):
    """Lumpy two-tone snow lying along a sprig, leaving the blade tips showing."""
    seg = [0.0]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        seg.append(seg[-1] + math.hypot(x1 - x0, y1 - y0))
    total = seg[-1]

    def at(d):
        j = 0
        while j < len(seg) - 2 and seg[j + 1] < d:
            j += 1
        f = (d - seg[j]) / max(1e-6, seg[j + 1] - seg[j])
        (x0, y0), (x1, y1) = pts[j], pts[j + 1]
        return x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, math.atan2(y1 - y0, x1 - x0)

    clumps = []
    d = total * rnd.uniform(0.15, 0.22)
    while d < total * 0.8:
        along = d / total
        x, y, axis = at(d)
        r = size * rnd.uniform(0.085, 0.11) * (1 - 0.5 * along)
        nx, ny = -math.sin(axis), math.cos(axis)
        j = rnd.uniform(-0.25, 0.25) * r
        clumps.append((x + nx * j, y + ny * j, r, axis))
        d += r * rnd.uniform(1.1, 1.6)

    def lump(cx, cy, along_r, across_r, axis, fill):
        """An ellipse stretched along the sprig, as a polygon."""
        ca, sa = math.cos(axis), math.sin(axis)
        poly = []
        for k in range(28):
            a = k / 28 * math.pi * 2
            u, v = math.cos(a) * along_r, math.sin(a) * across_r
            poly.append((cx + u * ca - v * sa, cy + u * sa + v * ca))
        dc.polygon(poly, fill=fill)
        da.polygon(poly, fill=255)

    for x, y, r, axis in clumps:               # blue shadow underneath
        lump(x + r * 0.1, y + r * 0.28, r * 1.75, r * 1.05, axis, SNOW_SHADOW)
    for x, y, r, axis in clumps:               # white cushion on top
        lump(x - r * 0.04, y - r * 0.06, r * 1.6, r * 0.9, axis, SNOW)
    for x, y, r, axis in clumps:               # a soft glint on some lumps
        if rnd.random() < 0.4:
            lump(x - r * 0.3, y - r * 0.38, r * 0.6, r * 0.22, axis, SNOW_GLINT)


def paint_toon_branch(seed, snow=False):
    rnd = random.Random(seed + 900)
    snow_rnd = random.Random(seed + 7)      # separate, so snowy boughs match the green ones
    W, H = TILE_W * SS, TILE_H * SS
    rgb = Image.new('RGB', (W, H), TOON_DARK[0])
    alpha = Image.new('L', (W, H), 0)
    dc, da = ImageDraw.Draw(rgb), ImageDraw.Draw(alpha)

    main = curve((W * 0.5, H * 0.99), (W * (0.5 + rnd.uniform(-0.03, 0.03)), H * 0.05), rnd.uniform(-20, 20), n=40)
    sprigs = []
    for i in range(4, len(main) - 6, 4):
        for side in (-1, 1):
            t = i / len(main)
            bx, by = main[i]
            px, py = main[i + 1]
            ang = math.atan2(py - by, px - bx) + side * math.radians(rnd.uniform(34, 48))
            length = H * (0.27 * (1 - t) + 0.12) * rnd.uniform(0.85, 1.05)
            length = min(length, W * 0.40 / max(0.25, abs(math.cos(ang))))
            end = (bx + math.cos(ang) * length, by + math.sin(ang) * length)
            sprigs.append((t, curve((bx, by), end, side * rnd.uniform(-14, 0) * SS, 10), length))
    sprigs.sort(key=lambda sp: sp[0])          # base sprigs first, so upper ones overlap them
    sprigs.append((1.0, main, H * 0.34))       # the leading sprig sits on top

    palette = [TOON_DARK, TOON_MID_DARK, TOON_MID, TOON_LIGHT]
    for _, pts, length in sprigs:
        blades = sprig_blades(pts, min(length, H * 0.34), rnd)
        for layer in range(4):                 # paint back to front
            for lay, poly in blades:
                if lay == layer:
                    dc.polygon(poly, fill=rnd.choice(palette[layer]))
                    da.polygon(poly, fill=255)
        if snow and snow_rnd.random() < 0.8:
            snow_caps(dc, da, pts, min(length, H * 0.34), snow_rnd)

    size = (TILE_W, TILE_H)
    return rgb.resize(size, Image.LANCZOS), alpha.resize(size, Image.LANCZOS)


# ── Cut-outs from the reference illustration ───────────────────
REFERENCE = os.path.join(os.path.dirname(__file__), 'reference', 'cel-trees.webp')


def cut_reference_trees():
    """Key the cream background out of the reference and return the green and
    snowy trees as tiles (base at the bottom, tip at the top)."""
    src = np.asarray(Image.open(REFERENCE).convert('RGB')).astype(np.float32)
    bg = np.median(np.concatenate([src[:8].reshape(-1, 3), src[-8:].reshape(-1, 3),
                                   src[:, :8].reshape(-1, 3), src[:, -8:].reshape(-1, 3)]), axis=0)
    diff = np.abs(src - bg).sum(axis=2)
    # Snow is bluish white (blue above red); the background is warm cream.
    blueness = (src[..., 2] - src[..., 0]) - (bg[2] - bg[0])
    dist = diff + 3 * np.clip(blueness, 0, None)
    alpha = np.clip((dist - 22) / (64 - 22), 0, 1)
    # drop compression specks, then pull the edge in by a pixel to lose the cream halo
    mask = Image.fromarray((alpha * 255).astype(np.uint8), 'L')
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))   # open: removes specks
    mask = mask.filter(ImageFilter.MinFilter(3))                                    # erode the halo
    alpha = np.minimum(alpha, np.asarray(mask, dtype=np.float32) / 255)
    # remove the cream from half-transparent edge pixels
    a = np.maximum(alpha[..., None], 1e-3)
    rgb = np.clip((src - (1 - a) * bg) / a, 0, 255)
    rgb[alpha < 0.02] = 0
    rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')

    tiles = []
    half = img.width // 2
    for x0, x1 in ((0, half), (half, img.width)):
        part = img.crop((x0, 0, x1, img.height))
        bbox = part.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
        part = part.crop(bbox)
        k = min(TILE_W / part.width, TILE_H / part.height)
        part = part.resize((max(1, int(part.width * k)), max(1, int(part.height * k))), Image.LANCZOS)
        tile = Image.new('RGBA', (TILE_W, TILE_H), (0, 0, 0, 0))
        tile.paste(part, ((TILE_W - part.width) // 2, TILE_H - part.height))
        tiles.append(tile)
    return tiles  # [green, snowy]


def atlas_of(tile):
    """Two variants side by side: the tree and its mirror image."""
    atlas = Image.new('RGBA', (TILE_W * 2, TILE_H))
    atlas.paste(tile, (0, 0))
    atlas.paste(tile.transpose(Image.FLIP_LEFT_RIGHT), (TILE_W, 0))
    return atlas


def main():
    os.makedirs(OUT, exist_ok=True)
    if '--painted' not in sys.argv and os.path.exists(REFERENCE):
        green, snowy_tree = cut_reference_trees()
        atlas_of(green).save(os.path.join(OUT, 'fir-branch-toon.png'), optimize=True)
        atlas_of(snowy_tree).save(os.path.join(OUT, 'fir-branch-snow.png'), optimize=True)
    else:
        paint_toon_atlases()
    paint_realistic_atlas()
    print('wrote', os.path.abspath(OUT))


def paint_toon_atlases():
    toon = Image.new('RGBA', (TILE_W * 2, TILE_H))
    for i, seed in enumerate((11, 47)):
        rgb, alpha = paint_toon_branch(seed)
        tile = rgb.copy()
        tile.putalpha(alpha)
        toon.paste(tile, (i * TILE_W, 0))
    toon.save(os.path.join(OUT, 'fir-branch-toon.png'), optimize=True)

    snowy = Image.new('RGBA', (TILE_W * 2, TILE_H))
    for i, seed in enumerate((11, 47)):
        rgb, alpha = paint_toon_branch(seed, snow=True)
        tile = rgb.copy()
        tile.putalpha(alpha)
        snowy.paste(tile, (i * TILE_W, 0))
    snowy.save(os.path.join(OUT, 'fir-branch-snow.png'), optimize=True)


def paint_realistic_atlas():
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


if __name__ == '__main__':
    main()
