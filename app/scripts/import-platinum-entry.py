"""Pack Platinum's second battle pose and sprite-frame scripts from the pinned decompilation.

Usage: python3 scripts/import-platinum-entry.py /path/to/pokeplatinum
Existing shipped Gen IV PNGs remain the first pose. Each small page holds 64
alternate poses and is loaded only when needed in a battle.
"""
import json
import re
import subprocess
import sys
from pathlib import Path
from PIL import Image

app = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1]).resolve()
public = app / "public"
out = public / "platinum" / "entry"
out.mkdir(parents=True, exist_ok=True)
names = [
    line.split("=")[0].strip().removeprefix("SPECIES_").lower()
    for line in (source / "generated/species.txt").read_text().splitlines()
]
forms = {}
for file in ["manifest-forms.json", "manifest-unown-forms.json"]:
    for item in json.loads((public / "sprites" / file).read_text())["sprites"]:
        if item["path"].startswith("sprites/gen4"):
            forms[item["path"]] = (item["source"].removeprefix("pret/pokeplatinum "), item["palette"])


def base_picture(folder, face):
    places = [folder]
    if (folder / "forms").is_dir():
        places += sorted((folder / "forms").iterdir(), key=lambda f: (f.name not in ("base", "a", "normal", "plant", "west"), f.name))
    return next(place / f"{gender}{face}.png" for place in places for gender in ("male_", "female_", "") if (place / f"{gender}{face}.png").is_file())


def poses(script):
    # PokemonSprite's negative entries repeat earlier commands; -1 ends.
    rows, cursor, repeats = [], 0, {}
    for _ in range(100):
        if cursor >= len(script["frames"]):
            break
        row = script["frames"][cursor]
        frame, delay = row["sprite_frame"], row["frame_delay"]
        if frame == -1:
            break
        if frame < -1:
            repeats[cursor] = repeats.get(cursor, 0) + 1
            if not delay or repeats[cursor] == delay:
                repeats[cursor] = 0
                cursor += 1
            else:
                cursor = -frame - 2
        else:
            if frame not in (0, 1):
                raise ValueError(f"Unexpected sprite frame {frame}")
            # Cartridge ticks hold a frame until its counter reaches zero.
            rows.append([frame, delay + 1, row["x_shift"]])
            cursor += 1
    else:
        raise ValueError("Unbounded Platinum entry script")
    return [script["start_delay"], rows]


def render_frame(image, colours, x):
    frame = Image.new("RGBA", (80, 80))
    frame.putdata([(*colours[i], 255) if i else (0, 0, 0, 0) for i in image.crop((x, 0, x + 80, 80)).getdata()])
    return frame


rows, frames = {}, {}
for suffix, face, kind in [("", "front", "normal"), ("-back", "back", "normal"), ("-shiny", "front", "shiny"), ("-back-shiny", "back", "shiny")]:
    variant = "gen4" + suffix
    choices = {}
    for name in names[1:494]:
        species = re.sub("[^a-z0-9]", "", name)
        folder = source / "res/pokemon" / name
        image = base_picture(folder, face)
        palette = next(p for p in [image.parent / f"{kind}.pal", folder / f"{kind}.pal"] if p.is_file())
        choices[species] = (image, palette)
    for path, (image, palette) in forms.items():
        if path.startswith(f"sprites/{variant}/"):
            choices[Path(path).stem] = (source / image, source / palette)

    tiles = []
    for species, (png, palette) in sorted(choices.items()):
        parts = png.relative_to(source / "res/pokemon").parts
        script = png.parent / "sprite_data.json"
        if not script.is_file():
            script = source / "res/pokemon" / parts[0] / "sprite_data.json"
        if not script.is_file():
            continue
        pose_id = f"{'/'.join(script.relative_to(source / 'res/pokemon').parts[:-1])}/{face}"
        if pose_id not in rows:
            rows[pose_id] = poses(json.loads(script.read_text())[face])
        if not any(frame == 1 for frame, _, _ in rows[pose_id][1]):
            continue
        shipped = public / "sprites" / variant / f"{species}.png"
        with Image.open(png) as image, Image.open(shipped) as original:
            colours = [tuple(map(int, line.split())) for line in palette.read_text().splitlines()[3:] if line.strip()]
            first = render_frame(image, colours, 0)
            # Never crossfade to a different geometry, color, or form if art sourcing drifts.
            if first.tobytes() != original.convert("RGBA").crop((8, 8, 88, 88)).tobytes():
                continue
            frame = render_frame(image, colours, 80)
            if frame.tobytes() == first.tobytes() or not frame.getbbox():
                continue
        index = len(tiles)
        tiles.append(frame)
        frames[f"{variant}/{species}"] = [f"{variant}-{index // 64}", index % 64, pose_id]
    for offset in range(0, len(tiles), 64):
        subset = tiles[offset:offset + 64]
        atlas = Image.new("RGBA", (640, ((len(subset) + 7) // 8) * 80))
        for i, tile in enumerate(subset):
            atlas.paste(tile, ((i % 8) * 80, (i // 8) * 80))
        atlas.save(out / f"{variant}-{offset // 64}.png", optimize=True)

commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
(app / "src" / "platinum-entry.json").write_text(json.dumps({
    "source": {"repository": "https://github.com/pret/pokeplatinum", "commit": commit},
    "frames": frames,
    "scripts": {key: rows[key] for key in sorted({ref[2] for ref in frames.values()})},
}, separators=(",", ":")) + "\n")
print(f"Packed {len(frames)} alternate poses in {len({ref[0] for ref in frames.values()})} on-demand pages")
