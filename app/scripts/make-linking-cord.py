"""Draws the 24x24 Linking Cord item icon in the Emerald inventory style."""
import math
from PIL import Image

N = 24
OUT = (49, 49, 49, 255)
BASE, LIGHT, DARK = (96, 190, 205, 255), (178, 238, 240, 255), (48, 120, 150, 255)
GOLD, GOLD_L, GOLD_D = (238, 200, 92, 255), (255, 240, 170, 255), (170, 122, 52, 255)

def bez(p0, p1, p2, t):
    return tuple((1 - t) ** 2 * a + 2 * (1 - t) * t * b + t * t * c for a, b, c in zip(p0, p1, p2))

# cord path: upper-left plug -> down, around the bottom -> upper-right plug
P0, P1, P2 = (5.5, 8.5), (12.0, 29.0), (18.5, 8.5)
path = [bez(P0, P1, P2, i / 60) for i in range(61)]
R = 1.9

def nearest(x, y):
    best = None
    for (px, py) in path:
        d = math.hypot(x - px, y - py)
        if best is None or d < best[0]:
            best = (d, px, py)
    return best

img = Image.new("RGBA", (N, N), (0, 0, 0, 0))
px = img.load()
body = {}
for y in range(N):
    for x in range(N):
        d, nx, ny = nearest(x + 0.5, y + 0.5)
        if d <= R:
            vx, vy = (x + 0.5 - nx), (y + 0.5 - ny)
            L = math.hypot(vx, vy) or 1
            lit = (vx / L) * -0.7071 + (vy / L) * -0.7071  # toward upper-left
            f = d / R
            col = BASE
            if lit > 0.45 and f > 0.35:
                col = LIGHT
            elif lit < -0.45 and f > 0.35:
                col = DARK
            body[(x, y)] = col

def plug(x0):
    """A gold connector end (4 wide) with two metal prongs, pointing up."""
    cells = {}
    for i in range(4):
        col = GOLD_L if i == 0 else GOLD_D if i == 3 else GOLD
        for y in range(5, 9):
            cells[(x0 + i, y)] = col
    for i in (1, 2):
        for y in (2, 3, 4):
            cells[(x0 + i, y)] = (200, 204, 214, 255)
    return cells

plugs = {}
plugs.update(plug(int(round(path[0][0])) - 2))
plugs.update(plug(int(round(path[60][0])) - 2))

cells = dict(body)
cells.update(plugs)
mask = set(cells)
for (x, y) in list(mask):
    for ddx in (-1, 0, 1):
        for ddy in (-1, 0, 1):
            nx_, ny_ = x + ddx, y + ddy
            if (ddx == 0 or ddy == 0) and 0 <= nx_ < N and 0 <= ny_ < N and (nx_, ny_) not in mask:
                px[nx_, ny_] = OUT
for (x, y), c in cells.items():
    if 0 <= x < N and 0 <= y < N:
        px[x, y] = c
img.save("public/emerald/inventory/linking_cord.png")
big = img.resize((240, 240), Image.NEAREST)
bg = Image.new("RGBA", (240, 240), (60, 70, 90, 255)); bg.alpha_composite(big); bg.save("/tmp/lc_big.png")
print("ok")
