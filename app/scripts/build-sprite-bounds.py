# Writes src/sprite-bounds.json: the box around each sprite's visible pixels (x0, y0, x1, y1) in its 96 px picture,
# so small tiles can fit any Pokémon inside with an even margin.
import json, glob, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
out = {}
for folder, tag in (("gen3", "n"), ("gen3-shiny", "s"), ("gen4", "4n"), ("gen4-shiny", "4s"), ("gen4-back", "4b")):
    for f in sorted(glob.glob(os.path.join(root, "public", "sprites", folder, "*.png"))):
        name = os.path.splitext(os.path.basename(f))[0]
        bb = Image.open(f).convert("RGBA").split()[3].getbbox()
        if bb:
            out[f"{tag}:{name}"] = list(bb)
json.dump(out, open(os.path.join(root, "src", "sprite-bounds.json"), "w"), separators=(",", ":"))
print(len(out), "sprites")
