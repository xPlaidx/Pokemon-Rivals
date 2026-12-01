# Sinnoh's places for Rivals, from pret/pokeplatinum (no licence file; keep the app private):
#   shared/data/sinnoh-areas.json     the places in journey order, with Platinum's wild tables
#   public/emerald/scenes/<id>.png    a 320 x 192 window of each place, drawn from its 3D map
#   the "sinnoh" entries of shared/data/area-progression.json and region-progress.json
# Usage: python3 scripts/build-sinnoh-areas.py [--no-scenes]
import importlib.util, json, os, sys
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..")
spec = importlib.util.spec_from_file_location("scenes", os.path.join(here, "render-platinum-scenes.py"))
scenes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scenes)
maps = os.path.join(scenes.field, "maps")
data = lambda name: os.path.join(root, "shared", "data", name)
names = {json.load(open(data(f)))["pokemon"][k]["name"].upper().replace("-", "").replace(" ", "").replace(".", "").replace("'", "").replace("’", ""): json.load(open(data(f)))["pokemon"][k]["name"]
         for f in () for k in []}
catalog = {}
for f in ("gen3.json", "gen3-enhancements.json", "gen3-johto.json", "gen3-hoenn.json", "gen4-species.json"):
    for key, record in json.load(open(data(f)))["pokemon"].items():
        catalog[key] = record["name"]


def species(constant):
    key = constant.replace("SPECIES_", "").lower().replace("_", "")
    key = {"nidoranf": "nidoranf", "nidoranm": "nidoranm"}.get(key, key)
    return catalog[key]


# ---- the journey ----------------------------------------------------------------------------------------------------
C, R, L = "City / town", "Route", "Landmark"
# (id, name, kind, badges needed, map folders for encounters, map folder to draw, art)
def place(i, name, kind, badges, folders=None, draw=None, art=None, champion=False):
    own = i.replace("-", "_")
    return {"id": f"sinnoh-{i}" if not i.endswith("-gym") else i, "name": name, "kind": kind, "badges": badges,
            "folders": folders if folders is not None else [own], "draw": draw or (folders[0] if folders else own),
            "art": art or ("city" if kind == C else "forest"), "champion": champion}


def gym(i, name, badges, folder):
    return place(f"{i}-gym", name, L, badges, [], folder, "city")


def floors(prefix):
    return sorted(d for d in os.listdir(maps) if d.startswith(prefix) and os.path.exists(os.path.join(maps, d, "encounters.json")))


PLACES = [
    place("twinleaf-town", "Twinleaf Town", C, 0),
    place("route-201", "Route 201", R, 0),
    place("lake-verity", "Lake Verity", L, 0, art="water"),
    place("sandgem-town", "Sandgem Town", C, 0),
    place("route-202", "Route 202", R, 0),
    place("jubilife-city", "Jubilife City", C, 0),
    place("route-203", "Route 203", R, 0),
    place("oreburgh-gate", "Oreburgh Gate", L, 0, floors("oreburgh_gate"), art="cave"),
    place("oreburgh-city", "Oreburgh City", C, 0),
    place("oreburgh-mine", "Oreburgh Mine", L, 0, floors("oreburgh_mine"), art="cave"),
    gym("oreburgh", "Oreburgh Gym", 0, "oreburgh_city_gym"),
    place("route-204", "Route 204", R, 1, floors("route_204")),
    place("ravaged-path", "Ravaged Path", L, 1, art="cave"),
    place("floaroma-town", "Floaroma Town", C, 1),
    place("valley-windworks", "Valley Windworks", L, 1, ["valley_windworks_outside"]),
    place("route-205", "Route 205", R, 1, floors("route_205")),
    place("eterna-forest", "Eterna Forest", L, 1),
    place("eterna-city", "Eterna City", C, 1),
    gym("eterna", "Eterna Gym", 1, "eterna_city_gym"),
    place("old-chateau", "Old Chateau", L, 2, floors("old_chateau"), art="cave"),
    place("route-206", "Route 206", R, 2),
    place("wayward-cave", "Wayward Cave", L, 2, floors("wayward_cave"), art="cave"),
    place("route-207", "Route 207", R, 2),
    # Only the floors on the way through are open early; the climb to the summit comes with the seventh badge.
    place("mt-coronet", "Mt. Coronet", L, 2, ["mt_coronet_1f_south", "mt_coronet_1f_north_room_1"], "mt_coronet_1f_south", "cave"),
    place("route-208", "Route 208", R, 2),
    place("hearthome-city", "Hearthome City", C, 2),
    gym("hearthome", "Hearthome Gym", 2, "hearthome_city_gym_entrance_room"),
    place("route-209", "Route 209", R, 3, floors("route_209"), "route_209"),
    place("solaceon-town", "Solaceon Town", C, 3),
    place("solaceon-ruins", "Solaceon Ruins", L, 3, floors("solaceon_ruins"), "solaceon_ruins_room_2", "cave"),
    # The north half is past the Psyducks that wait for Cynthia's medicine (after the Fen Badge).
    place("route-210", "Route 210", R, 3, ["route_210_south"], "route_210_south"),
    place("route-215", "Route 215", R, 3),
    place("veilstone-city", "Veilstone City", C, 3),
    gym("veilstone", "Veilstone Gym", 3, "veilstone_city_gym"),
    place("route-214", "Route 214", R, 4),
    place("maniac-tunnel", "Maniac Tunnel", L, 4, art="cave"),
    place("ruin-maniac-cave", "Ruin Maniac Cave", L, 4, floors("ruin_maniac_cave"), art="cave"),
    place("valor-lakefront", "Valor Lakefront", L, 4, art="water"),
    place("route-213", "Route 213", R, 4),
    place("pastoria-city", "Pastoria City", C, 4),
    place("great-marsh", "Great Marsh", L, 4, floors("great_marsh"), "great_marsh_1", "water"),
    gym("pastoria", "Pastoria Gym", 4, "pastoria_city_gym"),
    place("route-212", "Route 212", R, 5, floors("route_212"), "route_212_south"),
    place("trophy-garden", "Trophy Garden", L, 5),
    place("route-210-north", "Route 210 North", R, 5, ["route_210_north"], "route_210_north"),
    place("celestic-town", "Celestic Town", C, 5),
    place("route-211", "Route 211", R, 5, floors("route_211"), "route_211_east"),
    place("fuego-ironworks", "Fuego Ironworks", L, 5, ["fuego_ironworks_outside"]),
    place("route-218", "Route 218", R, 5, art="water"),
    place("canalave-city", "Canalave City", C, 5),
    place("iron-island", "Iron Island", L, 5, floors("iron_island"), "iron_island", "cave"),
    gym("canalave", "Canalave Gym", 5, "canalave_city_gym"),
    place("route-219", "Route 219", R, 5, art="water"),
    place("route-220", "Route 220", R, 5, art="water"),
    place("route-221", "Route 221", R, 5, art="water"),
    place("lake-valor", "Lake Valor", L, 6, art="water"),
    place("route-216", "Route 216", R, 6),
    place("route-217", "Route 217", R, 6),
    place("acuity-lakefront", "Acuity Lakefront", L, 6),
    place("snowpoint-city", "Snowpoint City", C, 6),
    gym("snowpoint", "Snowpoint Gym", 6, "snowpoint_city_gym"),
    place("lake-acuity", "Lake Acuity", L, 7, art="water"),
    place("coronet-summit", "Mt. Coronet Summit", L, 7, [d for d in floors("mt_coronet") if d not in ("mt_coronet_1f_south", "mt_coronet_1f_north_room_1")], "mt_coronet_outside_north", "cave"),
    place("spear-pillar", "Spear Pillar", L, 7, [], "spear_pillar", "cave"),
    place("route-222", "Route 222", R, 7),
    place("sunyshore-city", "Sunyshore City", C, 7),
    gym("sunyshore", "Sunyshore Gym", 7, "sunyshore_city_gym_room_3"),
    place("route-223", "Route 223", R, 8, art="water"),
    place("victory-road", "Victory Road", L, 8, floors("victory_road"), "victory_road_1f", "cave"),
    place("pokemon-league", "Pokémon League", L, 8),
    place("fight-area", "Fight Area", C, 8, champion=True),
    place("route-225", "Route 225", R, 8, champion=True),
    place("survival-area", "Survival Area", C, 8, champion=True),
    place("route-226", "Route 226", R, 8, champion=True),
    place("route-227", "Route 227", R, 8, champion=True),
    place("stark-mountain", "Stark Mountain", L, 8, floors("stark_mountain"), "stark_mountain_outside", "cave", champion=True),
    place("route-228", "Route 228", R, 8, champion=True),
    place("route-229", "Route 229", R, 8, champion=True),
    place("resort-area", "Resort Area", C, 8, champion=True),
    place("route-230", "Route 230", R, 8, champion=True, art="water"),
    place("sendoff-spring", "Sendoff Spring", L, 8, champion=True, art="water"),
    place("turnback-cave", "Turnback Cave", L, 8, floors("turnback_cave"), "turnback_cave_entrance", "cave", champion=True),
    place("snowpoint-temple", "Snowpoint Temple", L, 8, floors("snowpoint_temple"), "snowpoint_temple_1f", "cave", champion=True),
    place("route-224", "Route 224", R, 8, champion=True),
]

# ---- wild tables ----------------------------------------------------------------------------------------------------
LAND = [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1]  # Platinum's twelve grass slots
WATER = {"surf": [60, 30, 5, 4, 1], "old_rod": [60, 30, 5, 4, 1], "good_rod": [40, 40, 15, 4, 1], "super_rod": [40, 40, 15, 4, 1]}


def tables_for(folder):
    path = os.path.join(maps, folder, "encounters.json")
    if not os.path.exists(path):
        return []
    e = json.load(open(path))
    out = []
    mapname = "MAP_SINNOH_" + folder.upper()
    if e.get("land_rate"):
        base = [(s["species"], s["level"]) for s in e["land_encounters"]]
        variants = {"morning": [], "day": e.get("day", []), "night": e.get("night", [])}
        built = {}
        for time, swap in variants.items():
            slots = list(base)
            # Day and night each replace the third and fourth slots.
            for i, name in enumerate(swap[:2]):
                if name != "SPECIES_NONE":
                    slots[2 + i] = (name, slots[2 + i][1])
            built[time] = tuple(slots)
        groups = {}
        for time, slots in built.items():
            groups.setdefault(slots, []).append(time)
        for slots, times in groups.items():
            out.append({"version": "platinum", "map": mapname, "method": "land", "encounterRate": e["land_rate"],
                        **({} if len(times) == 3 else {"time": "+".join(times)}),
                        "slots": [{"species": species(n), "minLevel": lv, "maxLevel": lv, "weight": w} for (n, lv), w in zip(slots, LAND)]})
    for key, weights in WATER.items():
        if e.get(f"{key}_rate"):
            out.append({"version": "platinum", "map": mapname, "method": key.replace("_", "-"), "encounterRate": e[f"{key}_rate"],
                        "slots": [{"species": species(s["species"]), "minLevel": s["level_min"], "maxLevel": s["level_max"], "weight": w}
                                  for s, w in zip(e[f"{key}_encounters"], weights) if s["species"] != "SPECIES_NONE"]})
    return out


# ---- species Platinum hands out some other way ----------------------------------------------------------------------
# Rivals adaptations: Platinum gets these from honey trees, a Friday visitor, an event, a
# gift or a trade with Diamond and Pearl. Here each is a land encounter where Platinum (or D/P) puts it, with its weight
# in percent; a third value limits it to one time of day. (The Great Marsh's dailies are not here: shared/safari.js
# swaps them in each day from shared/data/great-marsh-daily.json.)
SPECIALS = {
    "sinnoh-route-205": [("Combee", 8), ("Cherubi", 6), ("Burmy", 6)],  # honey trees
    "sinnoh-eterna-forest": [("Burmy", 8), ("Combee", 4), ("Cherubi", 4), ("Munchlax", 1)],  # honey trees
    "sinnoh-valley-windworks": [("Drifloon", 8), ("Combee", 5)],  # Drifloon: Fridays in Platinum
    "sinnoh-route-209": [("Spiritomb", 1)],  # the Hallowed Tower
    "sinnoh-iron-island": [("Riolu", 2)],  # Riley's egg
    "sinnoh-old-chateau": [("Rotom", 3, "night")],  # the television
    "sinnoh-route-214": [("Stunky", 8)],  # Diamond
    "sinnoh-route-222": [("Glameow", 8)],  # Pearl
}
TIMES = ["morning", "day", "night"]


def add_specials(area, tables):
    extra = SPECIALS.get(area)
    if not extra:
        return tables
    if not any(t["method"] == "land" for t in tables):
        raise SystemExit(f"{area} has no land table for its special species")
    out = []
    for t in tables:
        if t["method"] != "land":
            out.append(t)
            continue
        own = t["time"].split("+") if "time" in t else TIMES
        groups = {}
        for time in own:
            groups.setdefault(tuple(e for e in extra if len(e) < 3 or e[2] == time), []).append(time)
        for added, times in groups.items():
            slots = [dict(s) for s in t["slots"]]
            level = slots[0]["minLevel"]
            owed = sum(e[1] for e in added)
            for s in slots:  # the commonest slots make room
                take = min(owed, s["weight"] - 1)
                s["weight"] -= take
                owed -= take
            slots += [{"species": e[0], "minLevel": level, "maxLevel": level, "weight": e[1]} for e in added]
            table = {k: v for k, v in t.items() if k not in ("slots", "time")}
            if len(times) < 3:
                table["time"] = "+".join(times)
            out.append({**table, "slots": slots})
    return out


# ---- the picture ----------------------------------------------------------------------------------------------------
W, H = 320, 192


def best_window(image, buildings, kind):
    # Score windows by the buildings they show whole and by how much is going on; never mostly empty.
    if image.width < W or image.height < H:
        canvas = Image.new("RGBA", (max(W, image.width), max(H, image.height)), (16, 18, 24, 255))
        canvas.alpha_composite(image, ((canvas.width - image.width) // 2, (canvas.height - image.height) // 2))
        image = canvas
        buildings = []
    small = image.convert("RGBA").resize((image.width // 8, image.height // 8))
    px = small.load()
    best, found = None, (0, 0)
    for y in range(0, image.height - H + 1, 16):
        for x in range(0, image.width - W + 1, 16):
            cells = [px[i, j] for j in range(y // 8, (y + H) // 8, 2) for i in range(x // 8, (x + W) // 8, 2) if i < small.width and j < small.height]
            empty = sum(1 for c in cells if c[3] < 200 or c[0] + c[1] + c[2] < 24) / max(1, len(cells))  # see-through or black void
            variety = len({(c[0] >> 5, c[1] >> 5, c[2] >> 5) for c in cells})
            shown = 0.0
            for x0, y0, x1, y1 in buildings:
                if x0 >= x and y0 >= y and x1 <= x + W and y1 <= y + H:
                    shown += min(3.0, ((x1 - x0) * (y1 - y0)) / 3000)
            centre = abs(x + W / 2 - image.width / 2) / image.width + abs(y + H / 2 - image.height / 2) / image.height
            score = variety + shown * (14 if kind != R else 6) - empty * 200 - centre * 4
            if best is None or score > best:
                best, found = score, (x, y)
    return image.crop((found[0], found[1], found[0] + W, found[1] + H))


def main():
    areas, gates, problems = [], {}, []
    out = os.path.join(root, "public", "emerald", "scenes")
    for order, p in enumerate(PLACES, 1):
        tables = add_specials(p["id"], [t for folder in p["folders"] for t in tables_for(folder)])
        methods = sorted({t["method"] for t in tables}, key=["land", "surf", "old-rod", "good-rod", "super-rod"].index)
        levels = [v for t in tables for s in t["slots"] for v in (s["minLevel"], s["maxLevel"])]
        areas.append({"id": p["id"], "name": p["name"], "kind": p["kind"], "region": "sinnoh", "order": order, "badges": p["badges"], "art": p["art"],
                      "tables": tables, "methods": methods, "defaultMethod": methods[0] if methods else None,
                      "minLevel": min(levels) if levels else None, "maxLevel": max(levels) if levels else None,
                      "requiredBadges": [], "requiresChampion": p["champion"]})
        gates[p["id"]] = {"badges": p["badges"], **({"requiresChampion": True} if p["champion"] else {}),
                          "note": "Platinum's journey order; story events are a Rivals abstraction."}
        if "--no-scenes" in sys.argv:
            continue
        try:
            image, buildings, _count = scenes.draw(p["draw"])
            best_window(image, buildings, p["kind"]).convert("RGB").save(os.path.join(out, f"{p['id']}.png"), optimize=True)
        except (Exception, SystemExit) as error:
            problems.append(f"{p['id']} ({p['draw']}): {error}")
        print(order, p["id"], flush=True)

    def write(name, value, indent=1, ascii_only=False):
        with open(data(name), "w") as f:
            json.dump(value, f, indent=indent, ensure_ascii=ascii_only)
            f.write("\n")

    # Run scripts/import-platinum-backgrounds.py afterwards: it adds each place's battle background.
    write("sinnoh-areas.json", {"notice": "Generated by scripts/build-sinnoh-areas.py from pret/pokeplatinum.", "areas": areas})
    progression = json.load(open(data("area-progression.json")))
    progression["regions"]["sinnoh"] = gates
    write("area-progression.json", progression, 2, True)
    progress = json.load(open(data("region-progress.json")))
    aces = lambda t: max(m["level"] for m in json.load(open(os.path.join(scenes.source, "res", "trainers", "data", t + ".json")))["party"])
    badges = [("coal", "Coal Badge", "oreburgh-gym", "Roark", "leader_roark"), ("forest", "Forest Badge", "eterna-gym", "Gardenia", "leader_gardenia"),
              ("relic", "Relic Badge", "hearthome-gym", "Fantina", "leader_fantina"), ("cobble", "Cobble Badge", "veilstone-gym", "Maylene", "leader_maylene"),
              ("fen", "Fen Badge", "pastoria-gym", "Crasher Wake", "leader_wake"), ("mine", "Mine Badge", "canalave-gym", "Byron", "leader_byron"),
              ("icicle", "Icicle Badge", "snowpoint-gym", "Candice", "leader_candice"), ("beacon", "Beacon Badge", "sunyshore-gym", "Volkner", "leader_volkner")]
    # Platinum's Gym order puts Fantina third; the places above count badges the same way.
    order = ["coal", "forest", "relic", "cobble", "fen", "mine", "icicle", "beacon"]
    progress["sinnoh"] = {**progress.get("sinnoh", {}), "badges": [{"id": i, "name": n, "gym": g, "leader": l, "number": order.index(i) + 1, "ace": aces(t)} for i, n, g, l, t in badges],
                          "championCap": aces("champion_cynthia")}
    write("region-progress.json", progress, 2, True)
    print(f"{len(areas)} places, {sum(1 for a in areas if a['tables'])} with wild Pokémon")
    for line in problems:
        print("PROBLEM", line)


main()
