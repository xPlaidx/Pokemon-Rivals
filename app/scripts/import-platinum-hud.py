# Platinum's health boxes for Sinnoh battles (no licence file; keep private): public/emerald/battle/hud/sinnoh/.
# The rest of the interface (HP and EXP tiles, status pills, dialogue, fonts) is shared with the Gen IV-style Johto set.
# Usage: python3 scripts/import-platinum-hud.py
import os, shutil
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
hud = os.path.join(root, "public", "emerald", "battle", "hud")
out = os.path.join(hud, "sinnoh")
os.makedirs(out, exist_ok=True)
for name in os.listdir(os.path.join(hud, "johto")):
    if name.endswith(".png"):
        shutil.copyfile(os.path.join(hud, "johto", name), os.path.join(out, name))


def box(source_name, height):
    im = Image.open(os.path.join(source, "res", "graphics", "battle", "healthbox", source_name))
    art = im.convert("RGBA")
    data, put = im.load(), art.load()
    for y in range(im.height):
        for x in range(im.width):
            if data[x, y] == 0:
                put[x, y] = (0, 0, 0, 0)
    return art.crop((0, 12, 128, 12 + height))


# The boxes keep Platinum's full 128 px; the app sits Sinnoh's against the screen edges, as the DS does.
box("enemy.png", 40).save(os.path.join(out, "opponent.png"), optimize=True)
box("player_doubles.png", 40).save(os.path.join(out, "player-doubles.png"), optimize=True)
player = box("player_singles.png", 48)
# The slash between current and full HP is drawn with the numbers instead.
inside, put = player.getpixel((30, 8)), player.load()
for y in range(27, 37):
    for x in range(80, 106):
        if put[x, y][3]:
            put[x, y] = inside
player.save(os.path.join(out, "player.png"), optimize=True)

# The boxes are dark, so their lettering is white with a dark shadow.
font = Image.open(os.path.join(hud, "johto", "small.png")).convert("RGBA")
px = font.load()
shades = sorted({px[x, y][:3] for y in range(font.height) for x in range(font.width) if px[x, y][3]}, key=sum)
for y in range(font.height):
    for x in range(font.width):
        r, g, b, a = px[x, y]
        if a:
            px[x, y] = (248, 248, 248, a) if (r, g, b) == shades[0] else (56, 56, 56, a)
font.save(os.path.join(out, "small.png"), optimize=True)
print("Sinnoh HUD written;", len(shades), "font shades")
