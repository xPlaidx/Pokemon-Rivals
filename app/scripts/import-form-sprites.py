# Gen 4 alternate-form and female pictures from the pret/pokeplatinum decompilation (no licence file; keep the app private).
#   Forms: Rotom's appliances, Giratina Origin, Shaymin Sky, Arceus' 16 types, Burmy and Wormadam's Sandy and Trash cloaks,
#   Cherrim Sunshine and the East Sea Shellos and Gastrodon: res/pokemon/<species>/forms/<form>/{front,back}.png.
#   Female pictures: res/pokemon/<species>/female_{front,back}.png, for every species whose female picture differs from the
#   male one. They are filed as <id>female and used only in the Gen 4 art set (Emerald has one picture per species).
# Rendered like import-platinum-sprites.py (first 80 px frame centred on a 96 px canvas, the form's own palette).
# Writes public/sprites/gen4{,-back}{,-shiny}/<id>.png, public/sprites/manifest-forms.json and extends src/gen4-sprites.json
# (`ids` and `only` for the forms of Gen 4-only species, `female` for the species with a female picture).
# Run scripts/build-sprite-bounds.py afterwards.
# Usage: python3 scripts/import-form-sprites.py <pokeplatinum checkout>
import hashlib, json, os, re, subprocess, sys
from PIL import Image, ImageChops

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
source = sys.argv[1]
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=source, text=True).strip()
res = os.path.join(source, "res", "pokemon")

ARCEUS = ["bug", "dark", "dragon", "electric", "fighting", "fire", "flying", "ghost", "grass", "ground", "ice", "poison", "psychic", "rock", "steel", "water"]
# (species folder, form folder, picture id)
FORMS = [("rotom", f, "rotom" + f) for f in ("heat", "wash", "frost", "fan", "mow")] + [
    ("giratina", "origin", "giratinaorigin"), ("shaymin", "sky", "shayminsky"),
    ("burmy", "sandy", "burmysandy"), ("burmy", "trash", "burmytrash"),
    ("wormadam", "sandy", "wormadamsandy"), ("wormadam", "trash", "wormadamtrash"),
    ("cherrim", "sunny", "cherrimsunshine"), ("shellos", "east_sea", "shelloseast"), ("gastrodon", "east_sea", "gastrodoneast"),
] + [("arceus", f, "arceus" + f) for f in ARCEUS]

def palette(path):
    return [tuple(map(int, l.split())) for l in open(path).read().split("\n")[3:] if l.strip()]

def colours(*folders, kind):
    for folder in folders:
        path = os.path.join(folder, f"{kind}.pal")
        if os.path.exists(path):
            return palette(path)
    raise SystemExit(f"no {kind} palette in {folders}")

def render(png, pal):
    im = Image.open(png)
    if im.mode != "P":
        raise SystemExit(f"{png} is not indexed")
    frame = im.crop((0, 0, 80, 80))
    out = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
    data, put = frame.load(), out.load()
    for y in range(80):
        for x in range(80):
            i = data[x, y]
            if i:  # colour 0 is the transparent one
                put[x + 8, y + 8] = (*pal[i], 255)
    return out

variants = {"": ("front", "normal"), "-back": ("back", "normal"), "-shiny": ("front", "shiny"), "-back-shiny": ("back", "shiny")}
sprites = []

def save(img, suffix, sid, src, pal):
    rel = f"sprites/gen4{suffix}/{sid}.png"
    path = os.path.join(root, "public", rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    sprites.append({"path": rel, "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest(), "id": sid, "source": "pret/pokeplatinum " + src, "palette": pal})

for species, form, sid in FORMS:
    place, base = os.path.join(res, species, "forms", form), os.path.join(res, species)
    for suffix, (side, kind) in variants.items():
        src = os.path.relpath(os.path.join(place, f"{side}.png"), source)
        pal_dir = place if os.path.exists(os.path.join(place, f"{kind}.pal")) else base
        save(render(os.path.join(place, f"{side}.png"), colours(place, base, kind=kind)), suffix, sid, src, os.path.relpath(os.path.join(pal_dir, f"{kind}.pal"), source))

# Female pictures: only where they differ from the male one.
female = []
for folder in sorted(os.listdir(res)):
    base = os.path.join(res, folder)
    if folder == "none" or not os.path.exists(os.path.join(base, "female_front.png")) or not os.path.exists(os.path.join(base, "male_front.png")):
        continue
    sid = re.sub(r"[^a-z0-9]", "", folder)
    changed = False
    for suffix, (side, kind) in variants.items():
        m, f = render(os.path.join(base, f"male_{side}.png"), colours(base, kind=kind)), render(os.path.join(base, f"female_{side}.png"), colours(base, kind=kind))
        if ImageChops.difference(m, f).getbbox():
            changed = True
    if not changed:
        continue
    female.append(sid)
    for suffix, (side, kind) in variants.items():
        src = os.path.relpath(os.path.join(base, f"female_{side}.png"), source)
        save(render(os.path.join(base, f"female_{side}.png"), colours(base, kind=kind)), suffix, sid + "female", src, os.path.relpath(os.path.join(base, f"{kind}.pal"), source))

path = os.path.join(root, "src", "gen4-sprites.json")
gen4 = json.load(open(path))
form_ids = [sid for _, _, sid in FORMS]
female_ids = [s + "female" for s in female]
gen4["ids"] = [i for i in gen4["ids"] if i not in form_ids + female_ids] + form_ids + female_ids
# Every form here belongs to a Gen 4 species, which has no Gen 3 picture, so its forms are Gen 4 only as well.
gen4["only"] = [i for i in gen4["only"] if i not in form_ids] + form_ids
gen4["female"] = female
json.dump(gen4, open(path, "w"), separators=(",", ":"))
json.dump({
    "source": {"gen4": "pret/pokeplatinum", "gen4Commit": commit},
    "notice": "Original Platinum alternate-form and female pictures rendered with the original palettes. Third-party Pokémon IP; no licence is granted.",
    "sprites": sprites,
}, open(os.path.join(root, "public", "sprites", "manifest-forms.json"), "w"), indent=2)
print(len(sprites), "pictures:", len(form_ids), "forms,", len(female), "species with a female picture")
