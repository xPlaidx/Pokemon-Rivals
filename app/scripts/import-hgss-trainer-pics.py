"""Ethan and Lyra (HeartGold/SoulSilver) as player pictures: the front picture and the back picture's throw frames.

Reads the staged trainer archives (../hgss-assets/src/files/a/0/5/8 front, a/0/0/6 back): each trainer class is five files in a NARC
(NCGR 4bpp tiles, NCLR palette, NCER cells, NANR, NCBR). A picture is its cell's OAM entries drawn at their positions (the tile index counts in
pairs of tiles). Saved at the size of the FireRed avatars: public/emerald/avatars/<name>-portrait.png (64x64) and <name>-sendout.png (64x256: four frames).
Third-party Pokémon IP. Run from the app folder.
"""
import hashlib, json, os, struct
from PIL import Image
root = os.path.join(os.path.dirname(__file__), "..")
src = os.path.join(root, "..", "hgss-assets", "src", "files", "a", "0")
out = os.path.join(root, "public", "emerald", "avatars")
SIZES = {0: [(8, 8), (16, 16), (32, 32), (64, 64)], 1: [(16, 8), (32, 8), (32, 16), (64, 32)], 2: [(8, 16), (8, 32), (16, 32), (32, 64)]}
def s(v, bits): return v - (1 << bits) if v & (1 << (bits - 1)) else v
def narc(path):
    b = open(path, "rb").read()
    off = 16; size, count = struct.unpack_from("<II", b, off + 4)
    ents = [struct.unpack_from("<II", b, off + 12 + 8 * i) for i in range(count)]
    off += size; off += struct.unpack_from("<I", b, off + 4)[0]; data = off + 8
    return lambda i: b[data + ents[i][0]:data + ents[i][1]]
def frames(file, cls, W=80):
    g, p, ec = file(cls * 5), file(cls * 5 + 1), file(cls * 5 + 2)
    tiles = g[0x30:]
    cols = [struct.unpack_from("<H", p[0x28:0x48], 2 * k)[0] for k in range(16)]
    rgb = [(((c & 31) * 255) // 31, (((c >> 5) & 31) * 255) // 31, (((c >> 10) & 31) * 255) // 31) for c in cols]
    count, attr = struct.unpack_from("<HH", ec, 0x18)
    base = 0x18 + struct.unpack_from("<I", ec, 0x1c)[0]
    table, pos = [], base
    for _ in range(count):
        n, = struct.unpack_from("<H", ec, pos); o, = struct.unpack_from("<I", ec, pos + 4); pos += 8 + (8 if attr & 1 else 0); table.append((n, o))
    result = []
    for n, o in table:
        im = Image.new("RGBA", (W, W)); px = im.load()
        for k in range(n):
            a0, a1, a2 = struct.unpack_from("<HHH", ec, pos + o + 6 * k)
            y = s(a0 & 0xff, 8); x = s(a1 & 0x1ff, 9); w, h = SIZES[(a0 >> 14) & 3][(a1 >> 14) & 3]; tile = (a2 & 0x3ff) * 2
            for ty in range(h // 8):
                for tx in range(w // 8):
                    t = tile + ty * (w // 8) + tx
                    if t * 32 + 32 > len(tiles): continue
                    for yy in range(8):
                        for xx in range(8):
                            byte = tiles[t * 32 + yy * 4 + xx // 2]; v = (byte >> 4) if xx & 1 else (byte & 15)
                            X, Y = x + tx * 8 + xx + W // 2, y + ty * 8 + yy + W // 2
                            if v and 0 <= X < W and 0 <= Y < W: px[X, Y] = rgb[v] + (255,)
        result.append(im)
    return result
def fit(im, size=64):
    """Crop to the picture and centre it at the bottom of a size x size canvas, scaled down only if it does not fit."""
    box = im.getbbox() or (0, 0, 1, 1); crop = im.crop(box)
    scale = min(1.0, size / crop.width, size / crop.height)
    if scale < 1: crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(crop, ((size - crop.width) // 2, size - crop.height))
    return canvas
front, back = narc(os.path.join(src, "5", "8")), narc(os.path.join(src, "0", "6"))
prov = []
for cls, name in ((0, "ethan"), (1, "lyra")):
    portrait = fit(frames(front, cls)[0]); path = os.path.join(out, f"{name}-portrait.png"); portrait.save(path)
    prov.append({"file": f"{name}-portrait.png", "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()})
    b = frames(back, cls)
    # Four frames of the throw: the first, two in the middle and the last, all placed on the same baseline.
    chosen = [b[0], b[2], b[5], b[7]]
    box = [im.getbbox() for im in b]
    bottom = max(bx[3] for bx in box); left = min(bx[0] for bx in box); right = max(bx[2] for bx in box); top = min(bx[1] for bx in box)
    sheet = Image.new("RGBA", (64, 256), (0, 0, 0, 0))
    for i, im in enumerate(chosen):
        crop = im.crop((left, top, right, bottom))
        scale = min(1.0, 64 / crop.width, 64 / crop.height)
        if scale < 1: crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.LANCZOS)
        cell = Image.new("RGBA", (64, 64), (0, 0, 0, 0)); cell.alpha_composite(crop, ((64 - crop.width) // 2, 64 - crop.height)); sheet.alpha_composite(cell, (0, i * 64))
    path = os.path.join(out, f"{name}-sendout.png"); sheet.save(path)
    prov.append({"file": f"{name}-sendout.png", "sha256": hashlib.sha256(open(path, "rb").read()).hexdigest()})
json.dump({"source": "https://github.com/ctrl-cheeb-del/pokeheartgold", "commit": "6d2947303134256e90144b6aaedc5c3cf6a593d2", "notice": "HeartGold/SoulSilver trainer pictures (Ethan, Lyra). Third-party Pokémon IP.", "files": prov}, open(os.path.join(out, "johto-provenance.json"), "w"), indent=1)
print(len(prov), "files")
