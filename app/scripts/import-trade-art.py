# Renders the Gen III trade scene art from pret/pokefirered (graphics/trade) into public/emerald/trade:
# the GBA with its link cable, the cable close-up, the light under the Pokémon, the trade Poké Ball frames
# and the glowing orb that travels the cable. Usage: python3 scripts/import-trade-art.py ../../work/pokefirered
import os, struct, sys
from PIL import Image

src = os.path.join(sys.argv[1], "graphics/trade")
out = os.path.join(os.path.dirname(__file__), "..", "public/emerald/trade")
os.makedirs(out, exist_ok=True)

def jasc(path):
    lines = open(path).read().split("\n")[3:]
    return [tuple(int(v) for v in l.split()) for l in lines if l.strip()]

def tilemap(tiles_png, pal, map_file, w_tiles, bank_base):
    img = Image.open(tiles_png); px = img.load(); tw = img.width // 8
    tiles = [[[px[tx * 8 + x, ty * 8 + y] & 15 for x in range(8)] for y in range(8)] for ty in range(img.height // 8) for tx in range(tw)]
    cols = jasc(pal); data = open(map_file, "rb").read(); n = len(data) // 2
    im = Image.new("RGBA", (w_tiles * 8, (n // w_tiles) * 8), (0, 0, 0, 0)); o = im.load()
    for i in range(n):
        e = struct.unpack_from("<H", data, i * 2)[0]
        t, hf, vf, pb = e & 0x3FF, (e >> 10) & 1, (e >> 11) & 1, (e >> 12) & 15
        if t >= len(tiles): continue
        for y in range(8):
            for x in range(8):
                c = tiles[t][7 - y if vf else y][7 - x if hf else x]
                idx = (pb - bank_base) * 16 + c
                if c and 0 <= idx < len(cols): o[(i % w_tiles) * 8 + x, (i // w_tiles) * 8 + y] = cols[idx] + (255,)
    return im

def sprite(png, pal=None):
    img = Image.open(png); px = img.load()
    cols = jasc(pal) if pal else [tuple(img.getpalette()[i * 3:i * 3 + 3]) for i in range(16)]
    im = Image.new("RGBA", img.size, (0, 0, 0, 0)); o = im.load()
    for y in range(img.height):
        for x in range(img.width):
            c = px[x, y] & 15
            if c: o[x, y] = cols[c] + (255,)
    return im

def crop(im): return im.crop(im.getbbox())

g = lambda f: os.path.join(src, f)
crop(tilemap(g("gba.png"), g("gba_pal2.pal"), g("gba_map_cable.bin"), 32, 1)).save(os.path.join(out, "gba-cable.png"))
crop(tilemap(g("gba.png"), g("gba_pal2.pal"), g("cable_closeup_map.bin"), 32, 1)).save(os.path.join(out, "cable.png"))
crop(tilemap(g("gba.png"), g("gba_pal2.pal"), g("shadow_map.bin"), 32, 1)).save(os.path.join(out, "light.png"))
sprite(g("pokeball.png")).save(os.path.join(out, "pokeball.png"))  # 12 frames of 16x16, top to bottom
sprite(g("link_mon_glow.png"), g("link_mon.pal")).save(os.path.join(out, "glow.png"))
for f in sorted(os.listdir(out)): print(f, Image.open(os.path.join(out, f)).size)
