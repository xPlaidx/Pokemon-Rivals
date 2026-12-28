#!/usr/bin/env python3
"""
Platinum's battle text box and message font for battles in Sinnoh places (public/emerald/battle/hud/sinnoh/dialogue.png,
dialogue-font.png and src/platinum-battle-font.json), from the pokeplatinum decomp.
Box: window frame 0 (the default option frame) laid out as battle_main.c does (2 tiles left, 3 right, window 4 tiles tall,
black outside the frame), 256x48 for the DS viewport. Font: res/fonts/font_message.png (glyph id = charmap code - 1).
Usage: POKEPLATINUM=/path/to/pokeplatinum python3 scripts/import-platinum-dialogue.py
"""
import json, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get("POKEPLATINUM", os.path.join(here, "../../../development/work/pokeplatinum"))
OUT = os.path.join(here, "../public/emerald/battle/hud/sinnoh/")
emerald = json.load(open(os.path.join(here, "../src/emerald-battle-font.json")))

# Box: tile sheet is 6x3 tiles; indices as in render_window.c DrawMessageBoxFrame. Transparent pixels become palette colour 10 (black).
sheet = Image.open(SRC + "/res/graphics/windows/message_box_00.png")
pal = sheet.getpalette()
rgb = lambda i: tuple(pal[i * 3:i * 3 + 3]) + (255,)
frame = Image.new("RGBA", (48, 24))
for y in range(24):
    for x in range(48):
        i = sheet.getpixel((x, y))
        frame.putpixel((x, y), rgb(10 if i == 0 else i))
tile = lambda n: frame.crop(((n % 6) * 8, (n // 6) * 8, (n % 6) * 8 + 8, (n // 6) * 8 + 8))
W, H = 32, 6
box = Image.new("RGBA", (W * 8, H * 8), rgb(15))  # interior: white
def put(n, cx, cy): box.paste(tile(n), (cx * 8, cy * 8))
inner = W - 5
for row, base in ((0, 0), (H - 1, 12)):
    put(base, 0, row); put(base + 1, 1, row)
    for c in range(inner): put(base + 2, 2 + c, row)
    for k in range(3): put(base + 3 + k, 2 + inner + k, row)
for row in range(1, H - 1):
    put(6, 0, row); put(7, 1, row)
    for k in range(3): put(9 + k, 2 + inner + k, row)
box.save(OUT + "dialogue.png")

# Font: ink (palette 1) dark, shadow (2) light grey, everything else clear.
fp = Image.open(SRC + "/res/fonts/font_message.png")
font = Image.new("RGBA", fp.size)
for y in range(fp.height):
    for x in range(fp.width):
        i = fp.getpixel((x, y))
        if i == 1: font.putpixel((x, y), (56, 56, 56, 255))
        elif i == 2: font.putpixel((x, y), (216, 216, 216, 255))
font.save(OUT + "dialogue-font.png")
widths = json.load(open(SRC + "/res/fonts/font_message.json"))["glyphWidths"]
widths += [0] * (512 - len(widths))

# Charmap: chars the game uses -> Platinum glyph. The first code listed for a char wins.
codes = {}
for line in open(SRC + "/tools/msgenc/charmap.txt", encoding="utf-8"):
    line = line.rstrip("\n")
    if "=" not in line or line.lstrip().startswith("//"): continue
    code, ch = line.strip().split("=", 1)
    if len(ch) != 1 or int(code, 16) > 0x1E9 or int(code, 16) == 0: continue
    codes.setdefault(ch, int(code, 16) - 1)
charmap = {" ": 0x1DE - 1}
alias = {"'": "’", '"': "”", "…": "…", "·": "·"}
for ch in emerald["charmap"]:
    if ch == "㏒": continue
    src = alias.get(ch, ch)
    if ch == " ": continue
    if src in codes: charmap[ch] = codes[src]
    elif ch.isascii() and ch.isprintable(): print("missing", repr(ch))
charmap["?"] = codes["?"]
system_widths = json.load(open(SRC + "/res/fonts/font_system.json"))["glyphWidths"]
system_widths += [0] * (512 - len(system_widths))
json.dump({"charmap": charmap, "widths": {"normal": widths, "system": system_widths}}, open(os.path.join(here, "../src/platinum-battle-font.json"), "w"), ensure_ascii=False)
print("ok", len(charmap), widths[charmap["A"]], widths[charmap[" "]])
