"""Download the FireRed/LeafGreen trainer front pictures used by shared/data/trainers.json.

Each 64x64 indexed PNG is recoloured with its own palette file (index 0 transparent)
and saved to public/emerald/trainers/<pic>.png; hashes go in provenance.json.
"""
import hashlib, io, json, os, urllib.request
from PIL import Image

REV = "ce6406d8c2eaf46d543c8a2606de0c3cb1951982"
RAW = f"https://raw.githubusercontent.com/pret/pokefirered/{REV}/"
root = os.path.join(os.path.dirname(__file__), "..")
data = json.load(open(os.path.join(root, "shared/data/trainers.json")))
pics = sorted(
    {t["pic"] for l in data["areas"].values() for t in l}
    | {r["pic"] for r in data["rival"]}
    | {g["pic"] for g in data["gyms"]}
    | {t["pic"] for l in data.get("gymTrainers", {}).values() for t in l}
)
out_dir = os.path.join(root, "public/emerald/trainers")
os.makedirs(out_dir, exist_ok=True)

def get(path):
    with urllib.request.urlopen(RAW + path) as r:
        return r.read()

# A few pictures are filed under a different name than their TRAINER_PIC constant.
FILE = {"cooltrainer_f": "cool_trainer_f", "cooltrainer_m": "cool_trainer_m"}
provenance = []
for pic in pics:
    name = FILE.get(pic, pic)
    png = get(f"graphics/trainers/front_pics/{name}_front_pic.png")
    pal = get(f"graphics/trainers/palettes/{name}.pal").decode().split()
    count = int(pal[2])
    colors = [tuple(int(x) for x in pal[3 + i * 3 : 6 + i * 3]) for i in range(count)]
    im = Image.open(io.BytesIO(png))
    idx = im.convert("P") if im.mode != "P" else im
    px = list(idx.getdata())
    rgba = Image.new("RGBA", im.size)
    rgba.putdata([(0, 0, 0, 0) if i == 0 else (*colors[i], 255) for i in px])
    rgba.save(os.path.join(out_dir, f"{pic}.png"))
    provenance.append(
        {
            "pic": pic,
            "source": f"graphics/trainers/front_pics/{name}_front_pic.png",
            "palette": f"graphics/trainers/palettes/{name}.pal",
            "sourceSha256": hashlib.sha256(png).hexdigest(),
            "sha256": hashlib.sha256(open(os.path.join(out_dir, f"{pic}.png"), "rb").read()).hexdigest(),
        }
    )
json.dump(
    {"revision": REV, "pics": provenance},
    open(os.path.join(out_dir, "provenance.json"), "w"),
    indent=1,
)
print(len(pics), "trainer pictures written")
