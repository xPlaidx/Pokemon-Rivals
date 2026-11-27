# Checks each Sinnoh place's badge gate against Platinum's own maps: the fewest badges whose field moves let you walk
# there from Twinleaf Town (collision and tile behaviours, Rock Smash rocks, Cut trees, Strength boulders, the
# Psyducks, ledges and warps). It is a lower bound: story blocks can only make a place open later.
# Usage: python3 scripts/check-sinnoh-gates.py
import heapq, importlib.util, json, os, re, struct
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..")
source = os.environ.get("POKEPLATINUM", os.path.join(root, "..", "..", "development", "work", "pokeplatinum"))
field = os.path.join(source, "res", "field")
load = lambda *p: json.load(open(os.path.join(field, *p)))
groups = load("maps", "groups.json")

text = open(os.path.join(source, "include", "constants", "field", "map_tile_behaviors.h")).read()
body = text[text.index("{", text.index("enum")) + 1:text.index("}", text.index("enum"))]
B, n = {}, 0
for item in re.sub(r"//.*|/\*.*?\*/", "", body, flags=re.S).split(","):
    item = item.strip()
    if not item:
        continue
    if "=" in item:
        item, value = (x.strip() for x in item.split("="))
        n = int(value, 0)
    B[n] = item.replace("TILE_BEHAVIOR_", "")
    n += 1

# badges needed for each field move (field_move_tasks.c) or story step
SMASH, CUT, BIKE, SURF, DUCKS, STRENGTH, CLIMB, FALL = 1, 2, 2, 5, 5, 6, 7, 8
OBSTACLES = {"OBJ_EVENT_GFX_ROCK_SMASH": SMASH, "OBJ_EVENT_GFX_CUT_TREE": CUT, "OBJ_EVENT_GFX_STRENGTH_BOULDER": STRENGTH, "OBJ_EVENT_GFX_PSYDUCK": DUCKS}

names = sorted(d for d in os.listdir(os.path.join(field, "maps")) if os.path.exists(os.path.join(field, "maps", d, "header.json")))
constant = {n: "MAP_HEADER_" + n.upper() for n in names}
folder_of = {v: k for k, v in constant.items()}
land = {}


def terrain(mapname):
    if mapname not in land:
        data = open(os.path.join(field, "mapmodels", "data", f"map_data_{int(mapname.split('_')[1]):03d}.bin"), "rb").read()
        land[mapname] = struct.unpack_from("<1024H", data, 16)
    return land[mapname]


# every map's tiles: (space, x, z) -> value, and which map each tile belongs to
tiles, owner, space_of = {}, {}, {}
for name in names:
    header = load("maps", name, "header.json")
    group = next((g for g in groups if g["id"] == header["mapGroup"] or g["name"] == header["mapGroup"]), None)
    if not group:
        continue
    cells = []
    if group.get("headers"):
        for y, row in enumerate(group["headers"]):
            for x, h in enumerate(row):
                if h == constant[name]:
                    cells.append((x, y, group["maps"][y][x]))
    space = group["name"] if cells else f"{group['name']}:{name}"
    if not cells:
        cells = [(x, y, m) for y, row in enumerate(group["maps"]) for x, m in enumerate(row) if m != "MAP_NONE"]
    space_of[name] = space
    for cx, cy, m in cells:
        if m == "MAP_NONE":
            continue
        for i, v in enumerate(terrain(m)):
            key = (space, cx * 32 + i % 32, cy * 32 + i // 32)
            tiles[key] = v
            owner[key] = name

blocks, warps, warp_at = {}, {}, {}
for name in names:
    path = os.path.join(field, "maps", name, "events.json")
    if name not in space_of or not os.path.exists(path):
        continue
    events = json.load(open(path))
    for o in events.get("object_events", []):
        need = OBSTACLES.get(o.get("graphics_id"))
        if need:
            blocks[(space_of[name], o["x"], o["z"])] = need
    for w in events.get("warp_events", []):
        key = (space_of[name], w["x"], w["z"])
        warps[(constant[name], w.get("id"))] = key
        warp_at[key] = (w.get("dest_header_id"), w.get("dest_warp_id"))

STEP = {(1, 0): "EAST", (-1, 0): "WEST", (0, 1): "SOUTH", (0, -1): "NORTH"}


def cost(key, direction):
    """Badges needed to step onto this tile, or None if it cannot be walked onto that way."""
    v = tiles.get(key)
    if v is None:
        return None
    behaviour = B.get(v & 0xFF, "")
    if key in blocks:
        return blocks[key]
    if behaviour.startswith("JUMP_"):
        return 0 if behaviour.split("_")[1] == direction else None
    if behaviour == "WATERFALL":
        return FALL
    if behaviour.startswith("ROCK_CLIMB"):
        return CLIMB
    if behaviour in ("WATER_RIVER", "WATER_SEA"):
        return SURF
    if key in warp_at or behaviour.startswith("WARP") or behaviour in ("DOOR", "ESCALATOR"):
        return 0
    if v & 0x8000:
        return None
    if behaviour.startswith("BIKE") or behaviour.startswith("MUD_DEEP"):
        return BIKE
    return 0


def reach():
    start_map = "twinleaf_town"
    start = next(k for k, v in sorted(tiles.items()) if owner[k] == start_map and not v & 0x8000)
    best, queue = {start: 0}, [(0, start)]
    while queue:
        level, key = heapq.heappop(queue)
        if level > best[key]:
            continue
        space, x, z = key
        nexts = [((space, x + dx, z + dz), d) for (dx, dz), d in STEP.items()]
        if key in warp_at:
            dest = warps.get(warp_at[key])
            if dest:
                nexts.append((dest, None))
        for nxt, direction in nexts:
            c = 0 if direction is None and nxt in tiles else cost(nxt, direction)
            if c is None:
                continue
            value = max(level, c)
            if value < best.get(nxt, 99):
                best[nxt] = value
                heapq.heappush(queue, (value, nxt))
    per_map = {}
    for key, value in best.items():
        per_map[owner[key]] = min(per_map.get(owner[key], 99), value)
    return per_map


if __name__ == "__main__":
    per_map = reach()
    src = open(os.path.join(here, "build-sinnoh-areas.py")).read()
    src = src[:src.index("def main():")]
    g = {"__file__": os.path.join(here, "build-sinnoh-areas.py"), "__name__": "areas"}
    exec(compile(src, "areas", "exec"), g)
    rows = []
    for p in g["PLACES"]:
        folders = p["folders"] or [p["draw"]]
        found = [per_map[f] for f in folders if f in per_map]
        low = min(found) if found else None
        rows.append((p["id"], p["badges"], low, p["champion"]))
    early = [r for r in rows if r[2] is not None and not r[3] and r[1] < r[2]]
    print("places:", len(rows), "| reached on the maps:", sum(r[2] is not None for r in rows))
    print("OPEN TOO EARLY (app badges < what the maps need):")
    for r in early:
        print(f"  {r[0]}: app {r[1]}, maps need {r[2]}")
    print("not reached on the maps:", ", ".join(r[0] for r in rows if r[2] is None))
    print("app later than the maps need by 2+ (story blocks, or too late):")
    for r in rows:
        if r[2] is not None and not r[3] and r[1] - r[2] >= 2:
            print(f"  {r[0]}: app {r[1]}, maps need {r[2]}")
