# Platinum's battle backgrounds and platforms for Sinnoh battles (no licence file; keep private).
# Writes public/emerald/battle/sinnoh/<name>-<day|twilight|night>.png in the app's 256 x 512 backdrop layout, and
# records each Sinnoh place's background in shared/data/sinnoh-areas.json. A second viewport (y=112) has the raised
# opponent platform for the mobile doubles layout.
# Usage: python3 scripts/import-platinum-backgrounds.py [--backgrounds-only]
import json, os, sys
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, "lib"))
from nitro2d import narc, lz10, palette, draw

root = os.path.join(here, "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
members = [lz10(b) for b in narc(os.path.join(source, "res", "prebuilt", "battle", "graphic", "pl_batt_bg.narc"))]
# (name, background number in constants/battle/backgrounds.h, platform folder)
BACKGROUNDS = {"PLAIN": ("plain", 0, "grass"), "WATER": ("water", 1, "water"), "CITY": ("city", 2, "path"), "FOREST": ("forest", 3, "grass"),
               "MOUNTAIN": ("mountain", 4, "rocky"), "SNOW": ("snow", 5, "snow"), "INDOORS_1": ("indoors", 6, "indoors"), "INDOORS_2": ("indoors-2", 7, "indoors"),
               "INDOORS_3": ("indoors-3", 8, "indoors"), "CAVE_1": ("cave", 9, "cave"), "CAVE_2": ("cave-2", 10, "cave"), "CAVE_3": ("cave-3", 11, "cave"),
               "AARON": ("aaron", 12, "league_aaron"), "BERTHA": ("bertha", 13, "league_bertha"), "FLINT": ("flint", 14, "league_flint"),
               "LUCIAN": ("lucian", 15, "league_lucian"), "CYNTHIA": ("cynthia", 16, "league_cynthia"), "DISTORTION_WORLD": ("distortion", 17, "distortion_world")}
PHASES = {"day": ("day", 0), "twilight": ("evening", 1), "night": ("night", 2)}


def platform(folder, name, phase):
    base = os.path.join(source, "res", "graphics", "battle", "terrain", folder)
    im = Image.open(os.path.join(base, f"{name}.png"))
    path = os.path.join(base, f"{phase}.pal")
    if not os.path.exists(path):
        path = os.path.join(base, "all.pal")
    colours = [tuple(map(int, l.split())) for l in open(path).read().split("\n")[3:] if l.strip()]
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    px, put = im.load(), out.load()
    for y in range(im.height):
        for x in range(im.width):
            i = px[x, y]
            if i:
                put[x, y] = (*colours[i % len(colours)], 255)
    return out.crop(out.getbbox())


out_dir = os.path.join(root, "public", "emerald", "battle", "sinnoh")
os.makedirs(out_dir, exist_ok=True)
for name, number, folder in BACKGROUNDS.values():
    for phase, (pal_name, offset) in PHASES.items():
        sky = draw(members[2], members[3 + number], palette(members[172 + 3 * number + offset])).crop((0, 0, 256, 112))
        sheet = Image.new("RGBA", (256, 512), sky.getpixel((128, 111)))
        sheet.paste(sky, (0, 0))
        foe, near = platform(folder, "enemy", pal_name), platform(folder, "player", pal_name)
        doubles = sky.copy()
        doubles.alpha_composite(foe, (185 - foe.width // 2, 54 - foe.height // 2))
        doubles.alpha_composite(near, (max(0, 60 - near.width // 2), 112 - near.height))
        sheet.alpha_composite(foe, (176 - foe.width // 2, 68 - foe.height // 2))
        sheet.alpha_composite(near, (max(0, 60 - near.width // 2), 112 - near.height))
        sheet.paste(doubles, (0, 112))
        sheet.convert("RGB").save(os.path.join(out_dir, f"{name}-{phase}.png"), optimize=True)

if "--backgrounds-only" in sys.argv:
    print(len(BACKGROUNDS) * len(PHASES), "backgrounds")
    sys.exit(0)

# Which background each place's battles use: the one its map header names.
areas_path = os.path.join(root, "shared", "data", "sinnoh-areas.json")
data = json.load(open(areas_path))
maps = os.path.join(source, "res", "field", "maps")
for area in data["areas"]:
    own = area["id"].replace("sinnoh-", "").replace("-", "_")
    if area["id"].endswith("-gym"):
        own = area["id"][:-4] + "_city_gym"
    # The maps the wild Pokémon come from say it best; houses and gates on the same route are indoors.
    wild = [t["map"].replace("MAP_SINNOH_", "").lower() for t in area["tables"] if t["method"] == "land"]
    skip = () if area["id"].endswith("-gym") else ("house", "gate", "pokecenter", "mart", "cabin", "room")
    others = sorted(d for d in os.listdir(maps) if d.startswith(own + "_") and not any(w in d for w in skip))
    candidates = wild + [own] + others
    chosen = "PLAIN"
    for folder in candidates:
        header = os.path.join(maps, folder, "header.json")
        if os.path.exists(header):
            chosen = json.load(open(header)).get("battleBackground", "BACKGROUND_PLAIN").replace("BACKGROUND_", "")
            break
    area["battleBg"] = BACKGROUNDS.get(chosen, BACKGROUNDS["PLAIN"])[0]
with open(areas_path, "w") as f:
    json.dump(data, f, indent=1, ensure_ascii=False)
    f.write("\n")
print(len(BACKGROUNDS) * len(PHASES), "backgrounds")
