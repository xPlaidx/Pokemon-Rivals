"""Johto badges: slice the top row of Heart & Soul's trainer-card badge sheet (eight grey 16x16 badges: Zephyr, Hive, Plain,
Fog, Storm, Mineral, Glacier, Rising) into tinted per-badge PNGs, the way import-badges.py did for Kanto's.

Writes public/emerald/badges/<id>.png (earned) and <id>-locked.png. The tints are Rivals' own choices (the sheet is grey).
Run from the app folder; HnS is staged at ../hns-assets/src. Third-party Pokémon IP.
"""
import hashlib, json, os, subprocess
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
src = os.path.join(root, "..", "hns-assets", "src")
out = os.path.join(root, "public/emerald/badges")
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=src, text=True).strip()
sheet = Image.open(os.path.join(src, "graphics/trainer_card/badges.png")).convert("RGBA")
BG = sheet.getpixel((0, 0))[:3]
badges = [
    ("zephyr", (140, 176, 224)), ("hive", (226, 198, 60)), ("plain", (240, 150, 178)), ("fog", (156, 124, 204)),
    ("storm", (190, 196, 210)), ("mineral", (150, 160, 174)), ("glacier", (112, 198, 238)), ("rising", (232, 98, 72)),
]
files = []
for i, (name, tint) in enumerate(badges):
    tile = sheet.crop((i * 16, 0, i * 16 + 16, 16))
    earned, locked = Image.new("RGBA", tile.size), Image.new("RGBA", tile.size)
    for y in range(16):
        for x in range(16):
            r, g, b, a = tile.getpixel((x, y))
            if a == 0 or (r, g, b) == BG:
                continue
            grey = (r + g + b) / 3
            if grey < 50:
                earned.putpixel((x, y), (36, 36, 48, 255))
            else:
                k = 0.45 + 0.55 * grey / 255
                earned.putpixel((x, y), tuple(min(255, int(c * k)) for c in tint) + (255,))
            locked.putpixel((x, y), (54, 58, 70, 255) if grey < 50 else (92, 98, 114, 255))
    for suffix, image in (("", earned), ("-locked", locked)):
        path = os.path.join(out, f"{name}{suffix}.png")
        image.save(path)
        files.append({"file": f"{name}{suffix}.png", "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()})
json.dump({"source": "https://github.com/PokemonHnS-Development/pokemonHnS", "commit": commit, "sheet": "graphics/trainer_card/badges.png (top row)", "files": files}, open(os.path.join(out, "johto-provenance.json"), "w"), indent=1)
print(len(files), "badge images written")
