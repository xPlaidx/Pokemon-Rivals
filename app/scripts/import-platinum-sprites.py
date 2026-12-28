# Gen 4 Pokémon art and cries from the pret/pokeplatinum decompilation (no licence file; keep the app private).
# Writes public/sprites/gen4{,-back,-shiny,-back-shiny}/<id>.png (96 px, like the Gen 3 set, with the 80 px
# Platinum frame centred), the cries of the new species, and src/gen4-sprites.json.
# Usage: python3 scripts/import-platinum-sprites.py [path to pokeplatinum] [--base-forms]
import json, os, re, shutil, sys
from pathlib import Path
from PIL import Image
from platinum_sprite_sources import PLATINUM_BASE_FORMS, base_picture, sprite_palette

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
base_only = "--base-forms" in sys.argv
args = [arg for arg in sys.argv[1:] if arg != "--base-forms"]
source = args[0] if args else os.path.join(root, "..", "..", "development", "work", "pokeplatinum")

def palette(path):
    lines = open(path).read().split("\n")[3:]
    return [tuple(map(int, l.split())) for l in lines if l.strip()]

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
species = [(None, name) for name in PLATINUM_BASE_FORMS] if base_only else list(enumerate(
    [l.split("=")[0].strip()[len("SPECIES_"):].lower() for l in open(os.path.join(source, "generated", "species.txt"))][1:494], 1
))
for number, constant in species:
    sid = re.sub(r"[^a-z0-9]", "", constant)
    folder = Path(source) / "res" / "pokemon" / constant
    for suffix, (side, kind) in folders.items():
        png = base_picture(folder, side)
        render(png, palette(sprite_palette(png, folder, kind))).save(os.path.join(root, "public", "sprites", f"gen4{suffix}", f"{sid}.png"), optimize=True)
    ids.append(sid)
    if number is not None and number > 386:
        shutil.copyfile(folder / "cry.wav", os.path.join(root, "public", "emerald", "audio", "cries", f"{sid}.wav"))
        cries += 1
if base_only:
    print(len(ids), "base-form species refreshed")
    sys.exit(0)
# Unown's letter pictures come from import-unown-forms.py: keep their ids when this runs again.
sheet = os.path.join(root, "src", "gen4-sprites.json")
letters = [i for i in json.load(open(sheet))["ids"] if re.match(r"unown.", i)] if os.path.exists(sheet) else []
json.dump({"ids": ids + letters, "only": ids[386:]}, open(sheet, "w"), separators=(",", ":"))
print(len(ids), "species,", cries, "new cries")
