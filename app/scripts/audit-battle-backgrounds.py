"""Independent pixel reference using original PNG palette indices, not RGB lookup.
Run from the app root. Writes JSON only; does not change images.
"""
import hashlib
import json
from pathlib import Path
from PIL import Image

OUT = Path("work/battle-background-audit")
OUT.mkdir(parents=True, exist_ok=True)
rows = []
sources = {}

def read(path):
    data = path.read_bytes()
    sources[str(path)] = hashlib.sha256(data).hexdigest()
    return data

def audit(name, folder, palette_name="palette.pal", sky=None):
    read(folder / "tiles.png")
    atlas = Image.open(folder / "tiles.png")
    assert atlas.mode == "P"
    pal = [tuple(map(int, line.split())) for line in read(folder / palette_name).decode().strip().splitlines()[3:]]
    tilemap = read(folder / "map.bin")
    target = Path("public/emerald/battle") / (name + ".png")
    image = Image.open(target).convert("RGBA")
    assert image.size == (256, 512), name
    differences = opaque_black = transparency = 0
    for y in range(112):
        for x in range(240):
            at = ((y // 8) * 32 + x // 8) * 2
            word = int.from_bytes(tilemap[at:at + 2], "little")
            tile = word & 1023
            sx = (tile % (atlas.width // 8)) * 8 + (7 - x % 8 if word & 1024 else x % 8)
            sy = (tile // (atlas.width // 8)) * 8 + (7 - y % 8 if word & 2048 else y % 8)
            index = atlas.getpixel((sx, sy))
            if index == 0 and sky:
                t = min(1, (y % 256) / 112)
                color = tuple(int(a + (b - a) * t + 0.5) for a, b in zip(*sky))
            else:
                color = pal[((word >> 12) - 2) * 16 + index]
            actual = image.getpixel((x, y))
            differences += actual != color + (255,)
            opaque_black += sum(actual[:3]) < 30
            transparency += actual[3] != 255
    rows.append(dict(name=name, checkedPixels=240 * 112, differences=differences,
                     nearBlackPixels=opaque_black, transparentPixels=transparency,
                     sha256=hashlib.sha256(target.read_bytes()).hexdigest()))

emerald = Path("../../work/pokeemerald/graphics/battle_environment")
for name in ["tall_grass", "water", "sand", "rock", "cave", "building", "underwater"]:
    audit(name.replace("_", "-"), emerald / name)

johto = Path("../hns-assets/src/graphics/battle_terrain")
def rgb(s):
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
skies = {"day": ("6fb4ea", "e4f4ff"), "twilight": ("e58a66", "fde0b4"), "night": ("0a1230", "22386a")}
for biome in ["tall-grass", "water", "sand", "rock", "cave", "building"]:
    folder = johto / (biome.replace("-", "_") + "_2")
    for phase in ["day", "twilight", "night"]:
        palette = "palette.pal" if biome in ["cave", "building"] or phase == "day" else "palette_morning.pal" if phase == "twilight" else "palette_night.pal"
        sky = ("3b2c1e", "6b5239") if biome == "cave" else ("cfd6e0", "eef1f6") if biome == "building" else skies[phase]
        audit(f"johto/{biome}-{phase}", folder, palette, tuple(map(rgb, sky)))

report = {"viewport": [240, 112], "backgrounds": rows, "sourceHashes": sources}
(OUT / "pixel-reference.json").write_text(json.dumps(report, indent=2) + "\n")
assert not any(r["differences"] or r["nearBlackPixels"] or r["transparentPixels"] for r in rows), rows
print(f"Verified {len(rows)} backgrounds, {sum(r['checkedPixels'] for r in rows):,} pixels; zero differences, black artifacts or transparency holes.")
