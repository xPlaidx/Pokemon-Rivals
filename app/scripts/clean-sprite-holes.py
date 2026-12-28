"""Make background-coloured fill that the original art left inside a sprite's
loops see-through. The original Emerald sprites paint these areas with a solid
light grey instead of the transparent palette index, which shows as a white
spot. Run after import-emerald.mjs; it is safe to run repeatedly.

Audit notes: every sprite and item already has hard, one-pixel alpha edges, no
stray pixels and no semi-transparent fringes; only the fills listed below were
wrong.
"""
from collections import deque
from pathlib import Path
from PIL import Image

PUBLIC = Path(__file__).resolve().parent.parent / "public" / "sprites"
# species -> (colour of the stray fill, minimum connected size in pixels)
FILLS = {"mankey": ((222, 222, 222), 30)}
FOLDERS = ["gen3", "gen3-shiny", "pet", "pet-shiny"]


def components(image, colour):
    width, height = image.size
    pixels = image.load()
    seen = set()
    for y in range(height):
        for x in range(width):
            if (x, y) in seen or pixels[x, y][3] == 0 or pixels[x, y][:3] != colour:
                continue
            queue, cells = deque([(x, y)]), [(x, y)]
            seen.add((x, y))
            while queue:
                cx, cy = queue.popleft()
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if (
                        0 <= nx < width
                        and 0 <= ny < height
                        and (nx, ny) not in seen
                        and pixels[nx, ny][3]
                        and pixels[nx, ny][:3] == colour
                    ):
                        seen.add((nx, ny))
                        queue.append((nx, ny))
                        cells.append((nx, ny))
            yield cells


for species, (colour, minimum) in FILLS.items():
    for folder in FOLDERS:
        path = PUBLIC / folder / f"{species}.png"
        image = Image.open(path).convert("RGBA")
        pixels = image.load()
        cleared = 0
        for cells in components(image, colour):
            if len(cells) >= minimum:
                for x, y in cells:
                    pixels[x, y] = (0, 0, 0, 0)
                cleared += len(cells)
        if cleared:
            image.save(path)
            print(f"{folder}/{species}: cleared {cleared} px")

# Keep the manifests' pinned hashes in step with the edited files.
import hashlib, json

for manifest, key, prefix in [
    (PUBLIC / "manifest.json", "sprites", ""),
    (PUBLIC / "pet-manifest.json", "pets", "sprites/"),
]:
    data = json.loads(manifest.read_text())
    changed = False
    for entry in data[key]:
        path = PUBLIC / entry["path"][len(prefix):]
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != entry["sha256"]:
            entry["sha256"] = digest
            changed = True
    if changed:
        manifest.write_text(json.dumps(data, indent=2) + "\n")
        print("updated", manifest.name)
