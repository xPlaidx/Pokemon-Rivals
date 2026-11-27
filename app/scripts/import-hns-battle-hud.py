#!/usr/bin/env python3
"""
Pokémon Heart & Soul's Gen IV-style battle interface (graphics/battle_interface, the non-"gen3" files) as the HUD for
battles in Johto places: public/emerald/battle/hud/johto/*.png, in the same layout as the Emerald files in ../hud/ so
CartridgeBattleArt.jsx can swap sets. HnS stores each health box as a 64-wide sheet with the left sprite stacked over the
right one; they are placed side by side here (checked against Emerald by doing the same with its "gen3" sheets).
Text colours follow the box palette: HnS prints health-box text in palette colours 1 and 4.
Third-party Pokémon IP (HnS has no licence file): internal use only.
Usage: python3 scripts/import-hns-battle-hud.py
"""
import os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.environ.get("HNS_ASSETS", os.path.join(here, "../../../development/outputs/hns-assets")), "src/graphics/battle_interface/")
OUT = os.path.join(here, "../public/emerald/battle/hud/johto/")
EMERALD = os.path.join(here, "../public/emerald/battle/hud/")
os.makedirs(OUT, exist_ok=True)
def black_clear(im):
    im = im.convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if r == 0 and g == 0 and b == 0: px[x, y] = (0, 0, 0, 0)
    return im
def side_by_side(name):
    a = Image.open(SRC + name + ".png").convert("RGBA")
    h = a.height // 2
    out = Image.new("RGBA", (a.width * 2, h))
    out.paste(a.crop((0, 0, a.width, h)), (0, 0)); out.paste(a.crop((0, h, a.width, a.height)), (a.width, 0))
    return out
black_clear(side_by_side("healthbox_singles_player")).save(OUT + "player.png")
black_clear(side_by_side("healthbox_singles_opponent")).save(OUT + "opponent.png")
# Double battles have their own, shorter boxes.
black_clear(side_by_side("healthbox_doubles_player")).save(OUT + "player-doubles.png")
black_clear(side_by_side("healthbox_doubles_opponent")).save(OUT + "opponent-doubles.png")
for src, name in (("hpbar", "hp"), ("hpbar_anim", "hp-colors"), ("expbar", "exp"), ("status", "status")):
    black_clear(Image.open(SRC + src + ".png")).save(OUT + name + ".png")
# Dialogue: the text box tiles laid out by the map, rows 14-19 (as for Emerald).
tiles = Image.open(SRC + "textbox.png").convert("RGBA")
m = open(SRC + "textbox_map.bin", "rb").read()
dlg = Image.new("RGBA", (240, 48))
for y in range(6):
    for x in range(30):
        t = m[((y + 14) * 32 + x) * 2] | (m[((y + 14) * 32 + x) * 2 + 1] << 8)
        t &= 0x3FF
        dlg.paste(tiles.crop(((t % 16) * 8, (t // 16) * 8, (t % 16) * 8 + 8, (t // 16) * 8 + 8)), (x * 8, y * 8))
black_clear(dlg).save(OUT + "dialogue.png")
# Small font (names, levels, HP numbers): Emerald's glyphs recoloured to the Gen IV box palette (text 65,65,65 on 154,154,154).
small = Image.open(EMERALD + "small.png").convert("RGBA"); px = small.load()
for y in range(small.height):
    for x in range(small.width):
        r, g, b, a = px[x, y]
        if a and (r, g, b) == (222, 213, 180): px[x, y] = (154, 154, 154, 255)
small.save(OUT + "small.png")
Image.open(EMERALD + "normal.png").save(OUT + "normal.png")
print("wrote", sorted(os.listdir(OUT)))
