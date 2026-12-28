"""Import Emerald's May portrait/send-out sheet and eight original Hoenn badges.

Usage: python3 scripts/import-hoenn-progression-art.py /path/to/pokeemerald
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]).resolve()
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
assert commit == "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881", "Unexpected Emerald revision"
inputs, outputs = {}, []
def record(path):
    raw = (source / path).read_bytes()
    inputs[path] = {"path": path, "sha256": hashlib.sha256(raw).hexdigest(), "url": f"https://github.com/pret/pokeemerald/blob/{commit}/{path}"}
def save(path, image):
    target = root / "public" / path
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target)
    outputs.append({"path": path, "width": image.width, "height": image.height, "sha256": hashlib.sha256(target.read_bytes()).hexdigest()})

pal_path = "graphics/trainers/palettes/may.pal"
record(pal_path)
colors = [tuple(map(int, line.split())) for line in (source / pal_path).read_text().splitlines()[3:] if line.strip()]
for kind, suffix in [("front_pics", "portrait"), ("back_pics", "sendout")]:
    path = f"graphics/trainers/{kind}/may.png"
    record(path)
    indexed = Image.open(source / path)
    assert indexed.mode == "P"
    image = Image.new("RGBA", indexed.size)
    image.putdata([(*colors[i], 255) if i else (0, 0, 0, 0) for i in indexed.getdata()])
    assert image.size == ((64, 64) if suffix == "portrait" else (64, 256))
    save(f"emerald/avatars/may-{suffix}.png", image)

path = "graphics/trainer_card/badges.png"
record(path)
sheet = Image.open(source / path)
assert sheet.mode == "P" and sheet.size == (128, 16)
palette = sheet.getpalette()
for i, badge in enumerate(["stone", "knuckle", "dynamo", "heat", "balance", "feather", "mind", "rain"]):
    tile = sheet.crop((i * 16, 0, (i + 1) * 16, 16))
    earned, locked = Image.new("RGBA", (16, 16)), Image.new("RGBA", (16, 16))
    earned.putdata([(*palette[n * 3:n * 3 + 3], 255) if n else (0, 0, 0, 0) for n in tile.getdata()])
    # Locked state keeps the original badge silhouette, as on the existing region badge cases.
    locked.putdata([(78, 88, 104, 255) if n else (0, 0, 0, 0) for n in tile.getdata()])
    save(f"emerald/badges/{badge}.png", earned)
    save(f"emerald/badges/{badge}-locked.png", locked)

manifest = {"repository": "https://github.com/pret/pokeemerald", "commit": commit,
            "notice": "Original Emerald sprite indices and palettes. Locked badges use the original silhouettes. Third-party Pokémon IP.",
            "inputs": list(inputs.values()), "outputs": outputs}
(root / "public/emerald/hoenn-progression-art.json").write_text(json.dumps(manifest, indent=2) + "\n")
print(f"Imported {len(outputs)} Hoenn progression images")
