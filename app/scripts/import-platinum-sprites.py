# Gen 4 Pokémon art and cries from the pret/pokeplatinum decompilation (no licence file; keep the app private).
# Writes public/sprites/gen4{,-back,-shiny,-back-shiny}/<id>.png (96 px, like the Gen 3 set, with the 80 px
# Platinum frame centred), the cries of the new species, and src/gen4-sprites.json.
# Usage: python3 scripts/import-platinum-sprites.py [path to pokeplatinum]
import json, os, re, shutil, sys
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
source = sys.argv[1] if len(sys.argv) > 1 else os.path.join(root, "..", "..", "development", "work", "pokeplatinum")
names = [l.split("=")[0].strip()[len("SPECIES_"):].lower() for l in open(os.path.join(source, "generated", "species.txt"))]

def palette(path):
    lines = open(path).read().split("\n")[3:]
    return [tuple(map(int, l.split())) for l in lines if l.strip()]

def find(folder, name):
    # The male picture first, then the female one, then the first form that has it (Unown, Burmy...).
    places = [folder]
    forms = os.path.join(folder, "forms")
    if os.path.isdir(forms):
        order = sorted(os.listdir(forms), key=lambda f: (f not in ("base", "a", "normal", "plant", "west"), f))
        places += [os.path.join(forms, f) for f in order]
    for place in places:
        for who in (f"male_{name}.png", f"female_{name}.png", f"{name}.png"):
            if os.path.exists(os.path.join(place, who)):
                return os.path.join(place, who), place
    return None, None

def colours(place, folder, kind):
    for p in (place, folder):
        f = os.path.join(p, f"{kind}.pal")
        if os.path.exists(f):
            return palette(f)
    raise SystemExit(f"no {kind} palette for {folder}")

def render(png, pal):
    im = Image.open(png)
    if im.mode != "P":
        raise SystemExit(f"{png} is not indexed")
    frame = im.crop((0, 0, 80, 80))
    out = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    data = frame.load()
    put = out.load()
    for y in range(80):
        for x in range(80):
            i = data[x, y]
            if i:  # colour 0 is the transparent one
                put[x + 8, y + 8] = (*pal[i], 255)
    return out

ids, cries = [], 0
folders = {"": ("front", "normal"), "-back": ("back", "normal"), "-shiny": ("front", "shiny"), "-back-shiny": ("back", "shiny")}
for suffix in folders:
    os.makedirs(os.path.join(root, "public", "sprites", f"gen4{suffix}"), exist_ok=True)
for number in range(1, 494):
    constant = names[number]
    sid = re.sub(r"[^a-z0-9]", "", constant)
    folder = os.path.join(source, "res", "pokemon", constant)
    for suffix, (side, kind) in folders.items():
        png, place = find(folder, side)
        if not png:
            raise SystemExit(f"{sid}: no {side} sprite")
        render(png, colours(place, folder, kind)).save(os.path.join(root, "public", "sprites", f"gen4{suffix}", f"{sid}.png"), optimize=True)
    ids.append(sid)
    if number > 386:
        shutil.copyfile(os.path.join(folder, "cry.wav"), os.path.join(root, "public", "emerald", "audio", "cries", f"{sid}.wav"))
        cries += 1
# Unown's letter pictures come from import-unown-forms.py: keep their ids when this runs again.
sheet = os.path.join(root, "src", "gen4-sprites.json")
letters = [i for i in json.load(open(sheet))["ids"] if re.match(r"unown.", i)] if os.path.exists(sheet) else []
json.dump({"ids": ids + letters, "only": ids[386:]}, open(sheet, "w"), separators=(",", ":"))
print(len(ids), "species,", cries, "new cries")
