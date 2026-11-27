# Draws Sinnoh places from Platinum's own 3D map chunks and buildings (pret/pokeplatinum; no licence file).
# Usage: python3 scripts/render-platinum-scenes.py <out folder> <map folder name> [more maps...]
import json, os, struct, sys, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from nitro_render import Canvas, Textures, triangles, mul, scaling

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
field = os.path.join(source, "res", "field")
read = lambda *p: open(os.path.join(field, *p), "rb").read()
load = lambda *p: json.load(open(os.path.join(field, *p)))
matrices = load("maps", "groups.json")
prop_order = [l.strip() for l in open(os.path.join(field, "props", "models", "map_prop_models.order")) if l.strip()]
CELL = 512


def cells_of(name):
    header = load("maps", name, "header.json")
    constant = "MAP_HEADER_" + name.upper()
    group = next((g for g in matrices if g["id"] == header["mapGroup"] or g["name"] == header["mapGroup"]), None) or matrices[0]
    found = []
    for g in ([group] if group.get("headers") else [matrices[0]]):
        for y, row in enumerate(g["headers"]):
            for x, h in enumerate(row):
                if h == constant:
                    found.append((x, y, g["maps"][y][x]))
    if not found and not group.get("headers"):  # a single-map place
        found = [(x, y, m) for y, row in enumerate(group["maps"]) for x, m in enumerate(row) if m != "MAP_NONE"]
    return header, found


def draw(name):
    header, cells = cells_of(name)
    if not cells:
        raise SystemExit(f"{name}: not found in the map matrices")
    area = load("area_data", header["areaData"] + ".json")
    ground = Textures(read("mapmodels", "texture_sets", area["mapTextureSet"] + ".nsbtx"))
    number = area["mapPropSet"].rsplit("_", 1)[1]
    prop_path = os.path.join(field, "props", "texture_sets", f"prop_texture_set_{number}.nsbtx")
    prop_textures = Textures(open(prop_path, "rb").read()) if os.path.exists(prop_path) else None
    xs, ys = [c[0] for c in cells], [c[1] for c in cells]
    width, height = (max(xs) - min(xs) + 1) * CELL, (max(ys) - min(ys) + 1) * CELL
    centre_x, centre_z = (width - CELL) / 2, (height - CELL) / 2
    canvas = Canvas(width, int(height * 0.766) + 160, centre_x, centre_z)
    models = {}
    buildings = []
    for x, y, mapname in cells:
        data = read("mapmodels", "data", f"map_data_{int(mapname.split('_')[1]):03d}.bin")
        terrain, props, model, _ = struct.unpack_from("<4I", data, 0)
        place = ((1, 0, 0, (x - min(xs)) * CELL), (0, 1, 0, 0), (0, 0, 1, (y - min(ys)) * CELL))
        tris, _t = triangles(data[16 + terrain + props:16 + terrain + props + model], ground, place)
        for verts, material in tris:
            canvas.draw(verts, material, ground)
        for i in range(props // 48):
            record = struct.unpack_from("<I9i", data, 16 + terrain + i * 48)
            model_id, px, py, pz = record[0], *(v / 4096 for v in record[1:4])
            sx, sy, sz = (v / 4096 for v in record[7:10])
            if model_id >= len(prop_order):
                continue
            file = prop_order[model_id].replace("_nsbmd", ".nsbmd")
            if not file.endswith(".nsbmd"):
                file += ".nsbmd"
            raw = models.get(file) or models.setdefault(file, read("props", "models", file))
            textures = Textures(raw) if raw.find(b"TEX0") >= 0 else prop_textures
            at = ((sx or 1, 0, 0, place[0][3] + px), (0, sy or 1, 0, py), (0, 0, sz or 1, place[2][3] + pz))
            tris, _t = triangles(raw, textures, at)
            if tris:
                pts = [canvas.project(v[0]) for verts, _m in tris for v in verts]
                xs_, ys_ = [q[0] for q in pts], [q[1] for q in pts]
                buildings.append((min(xs_), min(ys_), max(xs_), max(ys_)))
            for verts, material in tris:
                canvas.draw(verts, material, textures)
    image = canvas.image()
    box = image.getbbox()
    moved = [(x0 - box[0], y0 - box[1], x1 - box[0], y1 - box[1]) for x0, y0, x1, y1 in buildings]
    return image.crop(box), moved, len(cells)


def render(name, out):
    image, _buildings, count = draw(name)
    image.save(os.path.join(out, f"{name}.png"))
    return image.size, count


if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:]:
        started = time.time()
        size, count = render(name, out)
        print(name, size, f"{count} chunks", f"{time.time() - started:.1f}s")
