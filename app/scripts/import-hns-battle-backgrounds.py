#!/usr/bin/env python3
"""
Renders Pokémon Heart & Soul's battle backgrounds (graphics/battle_terrain) with their own palettes into
public/emerald/battle/johto/<biome>-<day|twilight|night>.png, 256x512 like the Emerald ones (the battle shows the top
256x112 above the text box). The game loads each palette at BG palette bank 2, so a tile's
palette number minus 2 picks the 16-colour row (the text-box rows use bank 0 and are not shown). Phases follow HnS: 7-17 day, 5-7 and 17-19 twilight
(its "morning" palette), 19-5 night. Third-party Pokémon IP (HnS has no licence file): internal use only.
Usage: python3 scripts/import-hns-battle-backgrounds.py [out-dir]
"""
import sys, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(here, "../../hns-assets/src/graphics/battle_terrain")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "../public/emerald/battle/johto")
def palette(path):
    lines = open(path).read().split("\n")[3:]
    return [tuple(int(v) for v in l.split()) for l in lines if l.strip()]
def render(name, pal_file):
    d = os.path.join(SRC, name)
    atlas = Image.open(os.path.join(d, "tiles.png"))
    assert atlas.mode == "P", name
    aw = atlas.width
    px = atlas.load()
    pal = palette(os.path.join(d, pal_file))
    m = open(os.path.join(d, "map.bin"), "rb").read()
    words = [m[i] | (m[i + 1] << 8) for i in range(0, len(m) - 1, 2)]
    out = Image.new("RGB", (256, 512))
    o = out.load()
    for i, w in enumerate(words):
        tile = w & 1023; tx = (tile % (aw // 8)) * 8; ty = (tile // (aw // 8)) * 8; bank = max(0, (w >> 12) - 2)
        for y in range(8):
            for x in range(8):
                idx = px[tx + (7 - x if w & 1024 else x), ty + (7 - y if w & 2048 else y)]
                X = (i % 32) * 8 + x; Y = (i // 32) * 8 + y
                if Y >= 512: continue
                n = bank * 16 + idx
                o[X, Y] = pal[n] if n < len(pal) else (0, 0, 0)
    return out
STD = {"day": "palette.pal", "twilight": "palette_morning.pal", "night": "palette_night.pal"}
ONE = {"day": "palette.pal", "twilight": "palette.pal", "night": "palette.pal"}
BIOMES = {"tall-grass": ("tall_grass_2", STD), "water": ("water_2", STD), "rock": ("rock_2", STD), "sand": ("sand_2", STD),
          "cave": ("cave_2", ONE), "building": ("building_2", ONE)}
os.makedirs(OUT, exist_ok=True)
for biome, (terrain, pals) in BIOMES.items():
    for phase in ("day", "twilight", "night"):
        render(terrain, pals[phase]).save(os.path.join(OUT, f"{biome}-{phase}.png"))
print(len(BIOMES) * 3, "backgrounds ->", OUT)
