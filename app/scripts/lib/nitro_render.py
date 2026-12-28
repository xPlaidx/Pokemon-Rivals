# A small renderer for Nintendo DS (Nitro) models: enough of NSBMD models and NSBTX textures to draw Pokémon
# Platinum's map chunks and their buildings from above with the game's tilted view. Pure Python + Pillow.
import math, struct
from PIL import Image


def u8(d, o): return d[o]
def u16(d, o): return struct.unpack_from("<H", d, o)[0]
def u32(d, o): return struct.unpack_from("<I", d, o)[0]
def s16(d, o): return struct.unpack_from("<h", d, o)[0]
def s32(d, o): return struct.unpack_from("<i", d, o)[0]
def name16(d, o): return d[o:o + 16].split(b"\0")[0].decode("latin1")


def dictionary(d, o):
    """Nitro's resource dictionary: returns [(name, element offset, element size)]."""
    count = u8(d, o + 1)
    p = o + 4 + 8 + 4 * count
    size = u16(d, p)
    data = p + 4
    names = data + size * count
    return [(name16(d, names + 16 * i), data + size * i, size) for i in range(count)]


def rgb15(v):
    return ((v & 31) * 255 // 31, ((v >> 5) & 31) * 255 // 31, ((v >> 10) & 31) * 255 // 31)


# ---- textures -------------------------------------------------------------------------------------------------------
class Textures:
    def __init__(self, data):
        self.textures, self.palettes, self.cache = {}, {}, {}
        base = data.find(b"TEX0")
        if base < 0:
            return
        d = self.d = data
        tex_dict = base + u16(d, base + 0x0E)
        self.tex_data = base + u32(d, base + 0x14)
        self.comp_data = base + u32(d, base + 0x24)
        self.comp_info = base + u32(d, base + 0x28)
        pal_dict = base + u32(d, base + 0x34)
        self.pal_data = base + u32(d, base + 0x38)
        for name, o, _ in dictionary(d, tex_dict):
            self.textures[name] = u32(d, o)
        for name, o, _ in dictionary(d, pal_dict):
            self.palettes[name] = u16(d, o) << 3

    def image(self, tex, pal):
        key = (tex, pal)
        if key in self.cache:
            return self.cache[key]
        if tex not in self.textures:
            return None
        d, p = self.d, self.textures[tex]
        off, w, h, fmt, clear0 = (p & 0xFFFF) << 3, 8 << ((p >> 20) & 7), 8 << ((p >> 23) & 7), (p >> 26) & 7, (p >> 29) & 1
        pal_off = self.pal_data + self.palettes.get(pal, 0)
        colour = lambda i: rgb15(u16(d, pal_off + 2 * i))
        px = [(0, 0, 0, 0)] * (w * h)
        start = self.tex_data + off
        if fmt == 1 or fmt == 6:
            for i in range(w * h):
                b = d[start + i]
                index, alpha = (b & 31, (b >> 5) * 255 // 7) if fmt == 1 else (b & 7, (b >> 3) * 255 // 31)
                px[i] = (*colour(index), alpha)
        elif fmt in (2, 3, 4):
            bits = {2: 2, 3: 4, 4: 8}[fmt]
            mask, per = (1 << bits) - 1, 8 // bits
            for i in range(w * h):
                index = (d[start + i // per] >> (bits * (i % per))) & mask
                px[i] = (*colour(index), 0 if clear0 and index == 0 else 255)
        elif fmt == 7:
            for i in range(w * h):
                v = u16(d, start + 2 * i)
                px[i] = (*rgb15(v), 255 if v & 0x8000 else 0)
        elif fmt == 5:
            blocks = self.comp_data + off
            info = self.comp_info + off // 2
            for n in range((w // 4) * (h // 4)):
                bits = u32(d, blocks + 4 * n)
                extra = u16(d, info + 2 * n)
                mode, at = extra >> 14, pal_off + (extra & 0x3FFF) * 4
                c = [rgb15(u16(d, at + 2 * i)) if at + 2 * i + 1 < len(d) else (0, 0, 0) for i in range(4)]
                mix = lambda a, b, wa, wb: tuple((x * wa + y * wb) // (wa + wb) for x, y in zip(a, b))
                if mode == 0:
                    table = [(*c[0], 255), (*c[1], 255), (*c[2], 255), (0, 0, 0, 0)]
                elif mode == 1:
                    table = [(*c[0], 255), (*c[1], 255), (*mix(c[0], c[1], 1, 1), 255), (0, 0, 0, 0)]
                elif mode == 2:
                    table = [(*c[i], 255) for i in range(4)]
                else:
                    table = [(*c[0], 255), (*c[1], 255), (*mix(c[0], c[1], 5, 3), 255), (*mix(c[0], c[1], 3, 5), 255)]
                bx, by = (n % (w // 4)) * 4, (n // (w // 4)) * 4
                for i in range(16):
                    px[(by + i // 4) * w + bx + i % 4] = table[(bits >> (2 * i)) & 3]
        self.cache[key] = (w, h, px)
        return self.cache[key]


# ---- matrices (4x3, row vectors) -------------------------------------------------------------------------------------
IDENTITY = ((1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 1, 0))


def mul(a, b):
    """a after b: the point goes through b, then a (column form)."""
    return tuple(
        tuple(sum(a[r][k] * b[k][c] for k in range(3)) + (a[r][3] if c == 3 else 0) for c in range(4))
        for r in range(3))


def apply(m, v):
    return (m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2] + m[0][3],
            m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2] + m[1][3],
            m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2] + m[2][3])


def scaling(x, y, z):
    return ((x, 0, 0, 0), (0, y, 0, 0), (0, 0, z, 0))


# ---- models ---------------------------------------------------------------------------------------------------------
PARAMS = {0x00: 0, 0x10: 1, 0x11: 0, 0x12: 1, 0x13: 1, 0x14: 1, 0x15: 0, 0x16: 16, 0x17: 12, 0x18: 16, 0x19: 12, 0x1A: 9,
          0x1B: 3, 0x1C: 3, 0x20: 1, 0x21: 1, 0x22: 1, 0x23: 2, 0x24: 1, 0x25: 1, 0x26: 1, 0x27: 1, 0x28: 1, 0x29: 1,
          0x2A: 1, 0x2B: 1, 0x30: 1, 0x31: 1, 0x32: 1, 0x33: 1, 0x34: 32, 0x40: 1, 0x41: 0}


def signed(v, bits):
    return v - (1 << bits) if v & (1 << (bits - 1)) else v


def node_matrix(d, o):
    flag = u16(d, o)
    m00 = s16(d, o + 2) / 4096
    p = o + 4
    t = (0, 0, 0)
    if not flag & 1:
        t = tuple(s32(d, p + 4 * i) / 4096 for i in range(3))
        p += 12
    r = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    if not flag & 2:
        if flag & 8:  # pivot rotation: one axis plus a 2x2
            a, b = s16(d, p) / 4096, s16(d, p + 2) / 4096
            p += 4
            idx, neg_pivot, neg_c, neg_d = (flag >> 4) & 15, flag & 0x100, flag & 0x200, flag & 0x400
            row, col = idx // 3, idx % 3
            r = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
            r[row][col] = -1 if neg_pivot else 1
            rows, cols = [i for i in range(3) if i != row], [i for i in range(3) if i != col]
            r[rows[0]][cols[0]], r[rows[0]][cols[1]] = a, b
            r[rows[1]][cols[0]], r[rows[1]][cols[1]] = (-b if neg_c else b), (-a if neg_d else a)
            r = [list(x) for x in zip(*r)]
        else:
            vals = [m00] + [s16(d, p + 2 * i) / 4096 for i in range(8)]
            p += 16
            r = [[vals[0], vals[3], vals[6]], [vals[1], vals[4], vals[7]], [vals[2], vals[5], vals[8]]]
    s = (1, 1, 1)
    if not flag & 4:
        s = tuple(s32(d, p + 4 * i) / 4096 for i in range(3))
    return tuple((r[i][0] * s[0], r[i][1] * s[1], r[i][2] * s[2], t[i]) for i in range(3))


def triangles(data, textures=None, place=IDENTITY):
    """Yields (vertices, material) for the first model in an NSBMD: vertices are ((x, y, z), (u, v), (r, g, b))."""
    bmd = data.find(b"BMD0")
    d = data[bmd:]
    textures = textures or Textures(d)
    mdl = u32(d, 16)
    name, o, _ = dictionary(d, mdl + 8)[0]
    model = mdl + u32(d, o)
    sbc, mat_set, shp_set = model + u32(d, model + 4), model + u32(d, model + 8), model + u32(d, model + 12)
    pos_scale, inv_scale = s32(d, model + 28) / 4096, s32(d, model + 32) / 4096
    node_set = model + 0x40
    nodes = [node_matrix(d, node_set + u32(d, off)) for _, off, _ in dictionary(d, node_set)]
    # materials
    materials = []
    for _, off, _ in dictionary(d, mat_set + 4):
        m = mat_set + u32(d, off)
        materials.append({"diffamb": u32(d, m + 4), "attr": u32(d, m + 12), "param": u32(d, m + 20), "tex": None, "pal": None})
    for field, table in (("tex", mat_set + u16(d, mat_set)), ("pal", mat_set + u16(d, mat_set + 2))):
        for tname, off, _ in dictionary(d, table):
            start, count = mat_set + u16(d, off), u8(d, off + 2)
            for i in range(count):
                materials[d[start + i]][field] = tname
    shapes = []
    for _, off, _ in dictionary(d, shp_set):
        s = shp_set + u32(d, off)
        shapes.append((s + u32(d, s + 8), u32(d, s + 12)))
    stack = {i: place for i in range(32)}
    current, material = place, 0
    out = []

    def run(shape):
        start, size = shapes[shape]
        p, end = start, start + size
        matrix = current
        vertex = [0.0, 0.0, 0.0]
        uv, colour, kind, verts, count = (0.0, 0.0), None, 0, [], 0
        mat = materials[material]

        def emit():
            nonlocal count
            world = apply(matrix, vertex)
            verts.append((world, uv, colour))
            count += 1
            if kind == 0 and len(verts) == 3:
                out.append((list(verts), mat)); verts.clear()
            elif kind == 1 and len(verts) == 4:
                out.append(([verts[0], verts[1], verts[2]], mat)); out.append(([verts[0], verts[2], verts[3]], mat)); verts.clear()
            elif kind == 2 and len(verts) >= 3:
                out.append((verts[-3:], mat))
            elif kind == 3 and len(verts) >= 4 and len(verts) % 2 == 0:
                a, b, c, e = verts[-4:]
                out.append(([a, b, e], mat)); out.append(([a, e, c], mat))

        while p < end:
            commands = d[p:p + 4]
            p += 4
            for c in commands:
                n = PARAMS.get(c, 0)
                args = [u32(d, p + 4 * i) for i in range(n)]
                p += 4 * n
                if c == 0x14:
                    matrix = stack[args[0] & 31]
                elif c == 0x20:
                    colour = rgb15(args[0])
                elif c == 0x21:
                    nx, ny, nz = (signed((args[0] >> s) & 0x3FF, 10) / 512 for s in (0, 10, 20))
                    light = 0.78 + 0.22 * max(0.0, (ny * 0.85 + nz * 0.5))
                    shade = min(255, int(255 * light))
                    colour = (shade, shade, shade)
                elif c == 0x22:
                    uv = (signed(args[0] & 0xFFFF, 16) / 16, signed(args[0] >> 16, 16) / 16)
                elif c == 0x23:
                    vertex = [signed(args[0] & 0xFFFF, 16) / 4096, signed(args[0] >> 16, 16) / 4096, signed(args[1] & 0xFFFF, 16) / 4096]; emit()
                elif c == 0x24:
                    vertex = [signed((args[0] >> s) & 0x3FF, 10) / 64 for s in (0, 10, 20)]; emit()
                elif c in (0x25, 0x26, 0x27):
                    a, b = signed(args[0] & 0xFFFF, 16) / 4096, signed(args[0] >> 16, 16) / 4096
                    vertex = [a, b, vertex[2]] if c == 0x25 else [a, vertex[1], b] if c == 0x26 else [vertex[0], a, b]; emit()
                elif c == 0x28:
                    vertex = [vertex[i] + signed((args[0] >> s) & 0x3FF, 10) / 4096 for i, s in enumerate((0, 10, 20))]; emit()
                elif c == 0x40:
                    kind, verts, count = args[0] & 3, [], 0
                elif c == 0x41:
                    verts = []

    p = sbc
    while True:
        op, option = d[p] & 0x1F, d[p] >> 5
        p += 1
        if op == 0x01:
            break
        if op in (0x00,):
            continue
        if op == 0x02:
            p += 2
        elif op == 0x03:
            current = stack[d[p] & 31]; p += 1
        elif op == 0x04:
            material = d[p]; p += 1
        elif op == 0x05:
            run(d[p]); p += 1
        elif op == 0x06:
            node, parent = d[p], d[p + 1]
            p += 3
            store = load = None
            if option & 1:
                store = d[p]; p += 1
            if option & 2:
                load = d[p]; p += 1
            if load is not None:
                current = stack[load & 31]
            elif node == parent:
                current = place
            current = mul(current, nodes[node])
            if store is not None:
                stack[store & 31] = current
        elif op in (0x07, 0x08):
            p += 1 + (option & 1) + ((option >> 1) & 1)
        elif op == 0x09:
            p += 2 + 3 * d[p + 1]
        elif op == 0x0B:
            f = inv_scale if option & 1 else pos_scale
            current = mul(current, scaling(f, f, f))
        elif op in (0x0C, 0x0D):
            p += 2
        else:
            break
    return out, textures


# ---- drawing ---------------------------------------------------------------------------------------------------------
class Canvas:
    """Orthographic view tilted like the field camera: +x right, +z towards the viewer, +y up."""

    def __init__(self, width, height, centre_x=0.0, centre_z=0.0, pitch=50.0, scale=1.0, background=(0, 0, 0, 0)):
        self.w, self.h, self.scale = width, height, scale
        self.sin, self.cos = math.sin(math.radians(pitch)), math.cos(math.radians(pitch))
        self.cx, self.cz = centre_x, centre_z
        self.colour = [background] * (width * height)
        self.depth = [-1e18] * (width * height)

    def project(self, v):
        x, y, z = v[0] - self.cx, v[1], v[2] - self.cz
        return (self.w / 2 + x * self.scale, self.h / 2 + (z * self.sin - y * self.cos) * self.scale, y * self.sin + z * self.cos)

    def draw(self, verts, material, textures):
        pts = [self.project(v[0]) for v in verts]
        (x0, y0, z0), (x1, y1, z1), (x2, y2, z2) = pts
        area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(area) < 1e-9:
            return
        lo_x, hi_x = max(0, int(min(x0, x1, x2))), min(self.w - 1, int(math.ceil(max(x0, x1, x2))))
        lo_y, hi_y = max(0, int(min(y0, y1, y2))), min(self.h - 1, int(math.ceil(max(y0, y1, y2))))
        if lo_x > hi_x or lo_y > hi_y:
            return
        image = textures.image(material["tex"], material["pal"]) if material["tex"] else None
        param = material["param"]
        repeat_s, repeat_t, flip_s, flip_t = (param >> 16) & 1, (param >> 17) & 1, (param >> 18) & 1, (param >> 19) & 1
        alpha_poly = ((material["attr"] >> 16) & 31) / 31
        if alpha_poly == 0:
            return
        plain = rgb15(material["diffamb"] & 0x7FFF)
        cols = [v[2] if v[2] is not None else (255, 255, 255) for v in verts]
        uvs = [v[1] for v in verts]

        def wrap(c, size, repeat, flip):
            i = math.floor(c)
            if repeat:
                if flip and (i // size) & 1:
                    return size - 1 - (i % size)
                return i % size
            return min(size - 1, max(0, i))

        for py in range(lo_y, hi_y + 1):
            sy = py + 0.5
            for px in range(lo_x, hi_x + 1):
                sx = px + 0.5
                a = ((x1 - sx) * (y2 - sy) - (x2 - sx) * (y1 - sy)) / area
                b = ((x2 - sx) * (y0 - sy) - (x0 - sx) * (y2 - sy)) / area
                c = 1 - a - b
                if a < -1e-6 or b < -1e-6 or c < -1e-6:
                    continue
                z = a * z0 + b * z1 + c * z2
                at = py * self.w + px
                if z < self.depth[at]:
                    continue
                if image:
                    w, h, texels = image
                    u = a * uvs[0][0] + b * uvs[1][0] + c * uvs[2][0]
                    v = a * uvs[0][1] + b * uvs[1][1] + c * uvs[2][1]
                    r, g, bl, alpha = texels[wrap(v, h, repeat_t, flip_t) * w + wrap(u, w, repeat_s, flip_s)]
                else:
                    (r, g, bl), alpha = (plain if plain != (0, 0, 0) else (200, 200, 200)), 255
                if alpha == 0:
                    continue
                r = r * int(a * cols[0][0] + b * cols[1][0] + c * cols[2][0]) // 255
                g = g * int(a * cols[0][1] + b * cols[1][1] + c * cols[2][1]) // 255
                bl = bl * int(a * cols[0][2] + b * cols[1][2] + c * cols[2][2]) // 255
                f = alpha / 255 * alpha_poly
                if f >= 0.99:
                    self.colour[at] = (r, g, bl, 255)
                    self.depth[at] = z
                else:
                    br, bg, bb, ba = self.colour[at]
                    self.colour[at] = (int(r * f + br * (1 - f)), int(g * f + bg * (1 - f)), int(bl * f + bb * (1 - f)), max(ba, int(255 * f)))

    def image(self):
        im = Image.new("RGBA", (self.w, self.h))
        im.putdata(self.colour)
        return im
