# Unown's 27 other forms (B-Z, ! and ?) as their own pictures, so every Unown shows its letter in both art sets.
# Gen 1-3 style: pret/pokeemerald (pinned 731ad5b, graphics/pokemon/unown/<form>/{front,back,anim_front}.png with the shared
# unown normal/shiny palettes), rendered exactly like import-emerald-species.mjs (64 px picture centred on a 96 px canvas).
# Gen 4 style: pret/pokeplatinum res/pokemon/unown/forms/<form>/{front,back}.png, rendered like import-platinum-sprites.py
# (first 80 px frame centred on a 96 px canvas). Form A keeps the pictures it already had.
# Writes public/sprites/{gen3,gen4}{,-back}{,-shiny}/unown<form>.png, public/sprites/pet{,-shiny}/unown<form>.png,
# public/sprites/manifest-unown-forms.json, and the per-sprite tables (gen4 ids, entry frames, battle coordinates).
# Usage: python3 scripts/import-unown-forms.py <pokeemerald checkout> <pokeplatinum checkout>
import hashlib, json, os, subprocess, sys
from PIL import Image

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
emerald, platinum = sys.argv[1], sys.argv[2]
EMERALD_COMMIT = "731ad5bfd6e6f265508d0efcca0ba42f9dcf5881"
head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=emerald, text=True).strip()
if head != EMERALD_COMMIT:
    raise SystemExit("Unexpected Emerald revision " + head)
platinum_head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=platinum, text=True).strip()

# (sprite id suffix, Emerald folder, Platinum folder)
FORMS = [(c, c, c) for c in "bcdefghijklmnopqrstuvwxyz"] + [("exclamation", "exclamation_mark", "exc"), ("question", "question_mark", "que")]

def palette(path):
    return [tuple(map(int, l.split())) for l in open(path).read().split("\n")[3:] if l.strip()]

def sha(path):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()

def draw(im, pal, box, offset, size=96):
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    data, put = im.crop(box).load(), out.load()
    for y in range(box[3] - box[1]):
        for x in range(box[2] - box[0]):
            i = data[x, y]
            if i:  # colour 0 is transparent
                put[x + offset, y + offset] = (*pal[i], 255)
    return out

e_pal = {k: palette(os.path.join(emerald, "graphics/pokemon/unown", f"{k}.pal")) for k in ("normal", "shiny")}
p_pal = {k: palette(os.path.join(platinum, "res/pokemon/unown", f"{k}.pal")) for k in ("normal", "shiny")}
sprites = []

def save(img, folder, sid, source, palette_source):
    rel = f"sprites/{folder}/unown{sid}.png"
    path = os.path.join(root, "public", rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    sprites.append({"path": rel, "sha256": sha(path), "id": f"unown{sid}", "variant": folder, "source": source, "palette": palette_source})

for sid, ef, pf in FORMS:
    for back in (False, True):
        for shiny in (False, True):
            kind = "shiny" if shiny else "normal"
            side = "back" if back else "front"
            suffix = ("-back" if back else "") + ("-shiny" if shiny else "")
            # Gen 3: 64 px picture on a 96 px canvas.
            src = f"graphics/pokemon/unown/{ef}/{side}.png"
            im = Image.open(os.path.join(emerald, src))
            if im.mode != "P" or im.size != (64, 64):
                raise SystemExit("Unexpected Emerald picture " + src)
            save(draw(im, e_pal[kind], (0, 0, 64, 64), 16), "gen3" + suffix, sid, "pret/pokeemerald " + src, f"graphics/pokemon/unown/{kind}.pal")
            # Gen 4: first 80 px frame on a 96 px canvas.
            src = f"res/pokemon/unown/forms/{pf}/{side}.png"
            im = Image.open(os.path.join(platinum, src))
            if im.mode != "P":
                raise SystemExit("Unexpected Platinum picture " + src)
            save(draw(im, p_pal[kind], (0, 0, 80, 80), 8), "gen4" + suffix, sid, "pret/pokeplatinum " + src, f"res/pokemon/unown/{kind}.pal")
    # Idle/entry animation sheet (64 px frames stacked), as the other species.
    for shiny in (False, True):
        kind = "shiny" if shiny else "normal"
        src = f"graphics/pokemon/unown/{ef}/anim_front.png"
        im = Image.open(os.path.join(emerald, src))
        if im.size[0] != 64 or im.size[1] % 64:
            raise SystemExit("Unexpected animation sheet " + src)
        sheet = Image.new("RGBA", im.size, (0, 0, 0, 0))
        data, put = im.load(), sheet.load()
        for y in range(im.size[1]):
            for x in range(im.size[0]):
                if data[x, y]:
                    put[x, y] = (*e_pal[kind][data[x, y]], 255)
        save(sheet, "pet" + ("-shiny" if shiny else ""), sid, "pret/pokeemerald " + src, f"graphics/pokemon/unown/{kind}.pal")

ids = [f"unown{sid}" for sid, _, _ in FORMS]

# Which sprite ids have Gen 4 art, and how Emerald stands/animates Unown (identical for every letter).
path = os.path.join(root, "src", "gen4-sprites.json")
gen4 = json.load(open(path))
gen4["ids"] = [i for i in gen4["ids"] if i not in ids] + ids
json.dump(gen4, open(path, "w"), separators=(",", ":"))
for name, keys in (("emerald-entry-frames.json", None), ("emerald-battle-coordinates.json", ("front", "back", "elevation"))):
    path = os.path.join(root, "src", name)
    table = json.load(open(path))
    if keys is None:
        for i in ids:
            table[i] = table["unown"]
    else:
        for k in keys:
            if "unown" in table[k]:
                for i in ids:
                    table[k][i] = table[k]["unown"]
    json.dump(table, open(path, "w"), separators=(",", ":"))

json.dump({
    "source": {"gen3": "pret/pokeemerald", "gen3Commit": EMERALD_COMMIT, "gen4": "pret/pokeplatinum", "gen4Commit": platinum_head},
    "notice": "Original Emerald and Platinum Unown pixels (B-Z, ! and ?) rendered with the original palettes. Third-party Pokémon IP; no licence is granted. Form A uses the pictures imported earlier.",
    "sprites": sprites,
}, open(os.path.join(root, "public", "sprites", "manifest-unown-forms.json"), "w"), indent=2)
print(len(sprites), "pictures for", len(ids), "forms")
