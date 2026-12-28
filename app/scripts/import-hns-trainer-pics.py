"""Johto trainer pictures from Pokémon Heart & Soul (GBA, Emerald engine, so the same 64x64 style as Kanto's FireRed ones).

Each HnS front picture is a 64x64 indexed PNG with its own palette (index 0 is the background). Saved to
public/emerald/trainers/<pic>.png with a provenance file. Silver, Skier and Boarder have no HnS picture and stay
as the Crystal ones from import-johto-trainer-pics.py. Third-party Pokémon IP.
Run from the app folder; HnS is staged at ../hns-assets/src (see ../hns-assets/README.txt).
"""
import hashlib, json, os, subprocess
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
src = os.path.join(root, "..", "hns-assets", "src")
front = os.path.join(src, "graphics", "trainers", "front_pics")
out = os.path.join(root, "public", "emerald", "trainers")
commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=src, text=True).strip()
# app picture name -> HnS file
PICS = {
    "leader_falkner": "leader_falkner", "leader_bugsy": "leader_bugsy", "leader_whitney": "leader_whitney", "leader_morty": "leader_morty",
    "leader_chuck": "leader_chuck", "leader_jasmine": "leader_jasmine", "leader_pryce": "leader_pryce", "leader_clair": "leader_clair",
    "elite_four_will": "elite_four_will", "elite_four_koga": "elite_four_koga", "elite_four_karen": "elite_four_karen",
    "champion_lance": "champion_lance", "twins": "twins", "medium": "psychic_f", "kimono_girl": "kimono_girl", "sage": "sage", "eusine": "eusine",
}
prov = []
for name, file in PICS.items():
    im = Image.open(os.path.join(front, file + ".png"))
    pal = im.getpalette()
    idx = im.convert("P") if im.mode != "P" else im
    rgba = Image.new("RGBA", im.size)
    rgba.putdata([(0, 0, 0, 0) if i == 0 else (*pal[i * 3:i * 3 + 3], 255) for i in idx.getdata()])
    path = os.path.join(out, name + ".png"); rgba.save(path)
    prov.append({"pic": name, "from": f"graphics/trainers/front_pics/{file}.png", "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()})
json.dump({"source": "https://github.com/PokemonHnS-Development/pokemonHnS", "commit": commit, "notice": "Pokémon Heart & Soul trainer pictures. Third-party Pokémon IP; no licence file in the repository, see its README credits.", "pics": prov}, open(os.path.join(out, "johto-provenance.json"), "w"), indent=2)
print(len(prov), "pictures")
