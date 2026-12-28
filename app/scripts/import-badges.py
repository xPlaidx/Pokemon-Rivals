"""Slice the FireRed badge sheet (8 grey 16x16 badges) into coloured per-badge PNGs.

Writes public/emerald/badges/<id>.png (earned) and <id>-locked.png (dark silhouette).
"""
import hashlib, io, json, os, urllib.request
from PIL import Image

REV = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982"
URL = f"https://raw.githubusercontent.com/pret/pokefirered/{REV}/graphics/trainer_card/badges.png"
root = os.path.join(os.path.dirname(__file__), "..")
out = os.path.join(root, "public/emerald/badges")
os.makedirs(out, exist_ok=True)
raw = urllib.request.urlopen(URL).read()
sheet = Image.open(io.BytesIO(raw)).convert("RGBA")
BG = sheet.getpixel((0, 0))[:3]  # palette index 0: the sheet's background colour
# Sheet order matches the story: Boulder, Cascade, Thunder, Rainbow, Soul, Marsh, Volcano, Earth.
badges = [
    ("boulder", (176, 140, 96)),
    ("cascade", (84, 150, 232)),
    ("thunder", (250, 212, 64)),
    ("rainbow", (96, 200, 104)),
    ("soul", (236, 108, 164)),
    ("marsh", (172, 112, 224)),
    ("volcano", (244, 96, 64)),
    ("earth", (132, 176, 72)),
]
files = []
for i, (name, tint) in enumerate(badges):
    tile = sheet.crop((i * 16, 0, i * 16 + 16, 16))
    earned = Image.new("RGBA", tile.size)
    locked = Image.new("RGBA", tile.size)
    for y in range(16):
        for x in range(16):
            r, g, b, a = tile.getpixel((x, y))
            if a == 0 or (r, g, b) == BG:
                continue
            grey = (r + g + b) / 3
            # the sheet's background colour is palette index 0 (transparent in the PNG)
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
json.dump({"revision": REV, "source": "graphics/trainer_card/badges.png", "files": files}, open(os.path.join(out, "provenance.json"), "w"), indent=1)
print(len(files), "badge images written")
