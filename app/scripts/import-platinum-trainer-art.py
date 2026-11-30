# Platinum's trainer pictures (the ones Sinnoh's trainers use) and its eight badges (no licence file; keep private).
# Writes public/emerald/trainers/sinnoh_<class>.png and public/emerald/badges/<badge>{,-locked}.png.
# Usage: python3 scripts/import-platinum-trainer-art.py
import glob, json, os
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
trainers = json.load(open(os.path.join(root, "shared", "data", "sinnoh-trainers.json")))
wanted = {"dp_player_male": None, "player_male": None, "player_female": None}


def pictures(value):
    if isinstance(value, dict):
        if str(value.get("pic", "")).startswith("sinnoh_"):
            wanted[value["pic"][len("sinnoh_"):]] = None
        for v in value.values():
            pictures(v)
    elif isinstance(value, list):
        for v in value:
            pictures(v)


pictures(trainers)
pictures(json.load(open(os.path.join(root, "shared", "data", "sinnoh-route-trainers.json"))))
pictures(json.load(open(os.path.join(root, "shared", "data", "sinnoh-galactic-trainers.json"))))
missing = []
for name in sorted(wanted):
    path = os.path.join(source, "res", "trainers", "classes", name, "front.png")
    if not os.path.exists(path):
        missing.append(name)
        continue
    im = Image.open(path)
    frame = im.crop((0, 0, 80, 80))
    out = frame.convert("RGBA")
    data, put = frame.load(), out.load()
    for y in range(80):
        for x in range(80):
            if data[x, y] == 0:
                put[x, y] = (0, 0, 0, 0)
    out.save(os.path.join(root, "public", "emerald", "trainers", f"sinnoh_{name}.png"), optimize=True)

# The badge sheet is one column of 64 px wide cells, each with its own background colour and 16-colour palette.
case = os.path.join(source, "res", "graphics", "trainer_case")
sheet = Image.open(os.path.join(case, "badge_case_sprites.png"))
px = sheet.load()
bands, start = [], 0
for y in range(1, sheet.height + 1):
    if y == sheet.height or px[63, y] != px[63, start]:
        if y - start > 30:
            bands.append((start, y))
        start = y
badges = ["coal", "forest", "relic", "cobble", "fen", "mine", "icicle", "beacon"]
for name, (top, bottom) in zip(badges, bands[:8]):
    lines = open(os.path.join(case, f"{name}_badge.pal")).read().split("\n")[3:]
    pal = [tuple(map(int, l.split())) for l in lines if l.strip()]
    background = px[63, top]
    art = Image.new("RGBA", (64, bottom - top), (0, 0, 0, 0))
    put = art.load()
    for y in range(top, bottom):
        for x in range(64):
            i = px[x, y]
            if i != background:
                put[x, y - top] = (*pal[i % 16], 255)
    art = art.crop(art.getbbox())
    side = max(art.size) + 2
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.alpha_composite(art, ((side - art.width) // 2, (side - art.height) // 2))
    square.save(os.path.join(root, "public", "emerald", "badges", f"{name}.png"), optimize=True)
    grey = square.convert("LA")
    locked = Image.merge("RGBA", [grey.getchannel("L").point(lambda v: v // 3)] * 3 + [grey.getchannel("A").point(lambda a: a * 3 // 4)])
    locked.save(os.path.join(root, "public", "emerald", "badges", f"{name}-locked.png"), optimize=True)
print(len(wanted) - len(missing), "pictures,", len(bands[:8]), "badges", "missing: " + ", ".join(missing) if missing else "")
