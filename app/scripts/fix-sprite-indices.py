#!/usr/bin/env python3
"""
Re-renders every Pokémon sprite from the pinned pokeemerald art using the PNG's real palette indices.
The first importers recovered each pixel's palette index from its colour; several Emerald palettes repeat a colour
(entry 0, the transparent one, is often the same grey as entry 14 or another), so transparent pixels that were not
reachable from the picture's edge came out as opaque grey patches (Charizard's head and mouth). Index 0 is now always
transparent and every other index keeps its own colour.
Covers gen3, gen3-shiny, gen3-back, gen3-back-shiny (96x96: the 64x64 frame at 16,16) and pet / pet-shiny (anim sheets).
Usage: python3 scripts/fix-sprite-indices.py [--dry-run]
"""
import json, os, sys, re, hashlib
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
PUB = os.path.join(here, "../public/")
SRC = "/Users/jaredarmstrong/Documents/Codex/2026-11-02/referenced-chatgpt-conversation-this-is-an/work/pokeemerald/"
dry = "--dry-run" in sys.argv
local = lambda ref: SRC + re.sub(r"^https://github.com/pret/pokeemerald/blob/[0-9a-f]+/", "", ref)
def palette(path):
    return [tuple(int(v) for v in l.split()) for l in open(path).read().split("\n")[3:] if l.strip()]
def render(src, pal, canvas=None):
    im = Image.open(src)
    assert im.mode == "P", src
    px = im.load(); W, H = im.size
    out = Image.new("RGBA", canvas or (W, H), (0, 0, 0, 0)); o = out.load()
    ox = oy = 0
    if canvas: ox, oy = 16, 16
    for y in range(min(H, 64) if canvas else H):
        for x in range(min(W, 64) if canvas else W):
            i = px[x, y]
            if i and i < len(pal): o[x + ox, y + oy] = pal[i] + (255,)
    return out
def changed(path, new):
    try: old = Image.open(path).convert("RGBA")
    except Exception: return -1
    if old.size != new.size: return -2
    a, b = old.load(), new.load(); n = 0
    for y in range(new.height):
        for x in range(new.width):
            pa, pb = a[x, y], b[x, y]
            if (pa[3] == 0) != (pb[3] == 0) or (pb[3] and pa[:3] != pb[:3]): n += 1
    return n
jobs = []
for name in ("manifest.json", "manifest-later-regions.json"):
    m = json.load(open(PUB + "sprites/" + name))
    for s in m["sprites"]: jobs.append((PUB + "sprites/" + s["path"], local(s["source"]) if s["source"].startswith("http") else SRC + s["source"], local(s["palette"]) if s["palette"].startswith("http") else SRC + s["palette"], (96, 96)))
    for s in m.get("pets", []):
        jobs.append((PUB + s["path"], SRC + s["source"], None, None))
pm = json.load(open(PUB + "sprites/pet-manifest.json"))
for s in pm["pets"]: jobs.append((PUB + s["path"], SRC + s["source"], SRC + s["palette"], None))
seen = set(); total = fixed = 0; fixed_files = []
for out, src, pal, canvas in jobs:
    if out in seen or not os.path.exists(src): continue
    seen.add(out)
    if pal is None:  # later-region pets: normal/shiny palette beside the picture
        pal = os.path.join(os.path.dirname(src), "shiny.pal" if "pet-shiny" in out else "normal.pal")
    if not os.path.exists(pal): continue
    new = render(src, palette(pal), canvas)
    n = changed(out, new)
    total += 1
    if n != 0:
        fixed += 1; fixed_files.append((os.path.relpath(out, PUB), n))
        if not dry: new.save(out)
print(f"{total} sprites checked, {fixed} {'would change' if dry else 'rewritten'}")
for f, n in sorted(fixed_files, key=lambda t: -t[1])[:25]: print(" ", f, n)

# Keep the provenance manifests' hashes in step with the rewritten files.
if not dry:
    def sha(path): return hashlib.sha256(open(path, "rb").read()).hexdigest()
    for name in ("manifest.json", "manifest-later-regions.json", "pet-manifest.json"):
        mp = PUB + "sprites/" + name; m = json.load(open(mp))
        for key in ("sprites", "pets"):
            for e in m.get(key, []):
                f = PUB + ("sprites/" + e["path"] if not e["path"].startswith("sprites/") else e["path"])
                if os.path.exists(f) and e.get("sha256") != sha(f): e["sha256"] = sha(f)
        json.dump(m, open(mp, "w"), indent=2); open(mp, "a").write("\n")
