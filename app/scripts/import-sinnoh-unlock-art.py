# Art for the Sinnoh unlock: Lucas and Dawn (portrait and send-out frames), Professor Rowan, the region card and the
# Sinnoh Pokédex order, all from pret/pokeplatinum (no licence file; keep private).
import importlib.util, json, os
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
out = lambda *p: os.path.join(root, "public", *p)


def clear(im):
    # Colour 0 of an indexed picture is the transparent one.
    rgba, data = im.convert("RGBA"), im.load()
    put = rgba.load()
    for y in range(im.height):
        for x in range(im.width):
            if data[x, y] == 0:
                put[x, y] = (0, 0, 0, 0)
    return rgba


def fit(im, size):
    box = im.getbbox()
    art = im.crop(box)
    if max(art.size) > size:
        scale = size / max(art.size)
        art = art.resize((max(1, round(art.width * scale)), max(1, round(art.height * scale))), Image.NEAREST)
    frame = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    frame.alpha_composite(art, ((size - art.width) // 2, size - art.height))
    return frame


for name, cls in (("lucas", "player_male"), ("dawn", "player_female")):
    folder = os.path.join(source, "res", "trainers", "classes", cls)
    fit(clear(Image.open(os.path.join(folder, "front.png")).crop((0, 0, 80, 80))), 64).save(out("emerald", "avatars", f"{name}-portrait.png"), optimize=True)
    back = clear(Image.open(os.path.join(folder, "back.png")))
    sheet = Image.new("RGBA", (64, 256), (0, 0, 0, 0))
    for i in range(4):  # frames are 80 px with a 1 px line between them
        frame = back.crop((0, i * 81, 80, i * 81 + 80))
        sheet.alpha_composite(frame.crop((8, 16, 72, 80)), (0, i * 64))
    sheet.save(out("emerald", "avatars", f"{name}-sendout.png"), optimize=True)

rowan = Image.open(os.path.join(source, "res", "graphics", "field_sprites", "npc", "prof_rowan.png"))
fit(clear(rowan.crop((0, 128, 32, 160))).resize((64, 64), Image.NEAREST), 64).save(out("emerald", "professor-rowan.png"), optimize=True)

spec = importlib.util.spec_from_file_location("scenes", os.path.join(here, "render-platinum-scenes.py"))
scenes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scenes)
image, _buildings, _count = scenes.draw("snowpoint_city")
side = min(image.width, image.height, 480)
left, top = (image.width - side) // 2, (image.height - side) // 2
image.crop((left, top, left + side, top + side)).resize((480, 480), Image.NEAREST).save(out("regions", "sinnoh.png"), optimize=True)

names = json.load(open(os.path.join(source, "res", "pokemon", "sinnoh_pokedex.json")))
species = [n.replace("SPECIES_", "").lower().replace("_", "") for n in names if n != "SPECIES_ARCEUS"]
json.dump({"notice": "Platinum's Sinnoh Pokédex order.", "species": species}, open(os.path.join(root, "shared", "data", "sinnoh-dex.json"), "w"), indent=1)
print(len(species), "Dex entries")

# The Sinnoh crown on the Champion screen: the three partners, laid out like the other regions' circles.
crown = Image.new("RGBA", (96, 96), (0, 0, 0, 0))
for name, (cx, cy) in (("turtwig", (48, 27)), ("chimchar", (26, 65)), ("piplup", (70, 65))):
    sprite = Image.open(out("sprites", "gen4", f"{name}.png")).convert("RGBA")
    sprite = sprite.crop((0, 0, sprite.width, min(sprite.width, sprite.height)))
    art = sprite.crop(sprite.getbbox())
    if max(art.size) > 42:
        scale = 42 / max(art.size)
        art = art.resize((round(art.width * scale), round(art.height * scale)), Image.NEAREST)
    crown.alpha_composite(art, (cx - art.width // 2, cy - art.height // 2))
crown.save(out("emerald", "regions", "sinnoh-circle.png"), optimize=True)
