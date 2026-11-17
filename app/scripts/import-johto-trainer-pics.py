"""Silver, Skier and Boarder pictures from pret/pokecrystal (the rest come from Heart & Soul: import-hns-trainer-pics.py). Originally: Johto trainer pictures from pret/pokecrystal (the only complete source: the HeartGold decomp does not carry trainer art).

Each Crystal picture is a 56x56 four-colour image whose own palette is the class's colours (index 0, white, is the
background). It is placed bottom-centre on a 64x64 canvas like the FireRed pictures and saved to
public/emerald/trainers/<pic>.png. Third-party Pokémon IP. Run from the app folder with the staged repo at
../pokecrystal-assets/src (see ../pokecrystal-assets/README.txt).
"""
import hashlib, json, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
src = os.path.join(root, "..", "pokecrystal-assets", "src", "gfx", "trainers")
out = os.path.join(root, "public", "emerald", "trainers")
PICS = {  # app picture name -> Crystal file
    "leader_falkner": "falkner", "leader_bugsy": "bugsy", "leader_whitney": "whitney", "leader_morty": "morty",
    "leader_chuck": "chuck", "leader_jasmine": "jasmine", "leader_pryce": "pryce", "leader_clair": "clair",
    "elite_four_will": "will", "elite_four_koga": "koga", "elite_four_karen": "karen",
    "rival_johto": "rival1", "medium": "medium", "skier": "skier", "boarder": "boarder", "twins": "twins",
}
prov = []
for name, file in PICS.items():
    im = Image.open(os.path.join(src, file + ".png"))
    pal = im.getpalette()
    px = [(0, 0, 0, 0) if i == 0 else (*pal[i * 3:i * 3 + 3], 255) for i in im.convert("P").getdata()] if im.mode == "P" else None
    sprite = Image.new("RGBA", im.size); sprite.putdata(px)
    canvas = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    canvas.alpha_composite(sprite, ((64 - im.width) // 2, 64 - im.height))
    path = os.path.join(out, name + ".png"); canvas.save(path)
    prov.append({"pic": name, "from": f"pret/pokecrystal gfx/trainers/{file}.png", "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()})
json.dump({"commit": "9ce4c4e5068ffdf56e23ca3d8dc9178b2465d482", "notice": "Pokémon Crystal trainer pictures. Third-party Pokémon IP.", "pics": prov}, open(os.path.join(out, "johto-provenance.json"), "w"), indent=2)
print(len(prov), "pictures")
