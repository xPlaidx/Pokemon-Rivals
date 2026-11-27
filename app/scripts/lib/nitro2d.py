# Just enough of Nintendo DS 2D formats: NARC archives, LZ10, NCLR palettes, NCGR tiles and NSCR screen maps.
import struct
from PIL import Image


def narc(path):
    d = open(path, "rb").read()
    off = 16
    size, count = struct.unpack_from("<IH", d, off + 4)
    entries = [struct.unpack_from("<II", d, off + 12 + 8 * i) for i in range(count)]
    off += size
    off += struct.unpack_from("<I", d, off + 4)[0]
    base = off + 8
    return [d[base + s:base + e] for s, e in entries]


def lz10(b):
    if not b or b[0] != 0x10:
        return b
    size = b[1] | b[2] << 8 | b[3] << 16
    out, i = bytearray(), 4
    while len(out) < size:
        flags = b[i]; i += 1
        for bit in range(7, -1, -1):
            if len(out) >= size:
                break
            if flags & (1 << bit):
                v = b[i] << 8 | b[i + 1]; i += 2
                length, back = (v >> 12) + 3, (v & 0xFFF) + 1
                for _ in range(length):
                    out.append(out[-back])
            else:
                out.append(b[i]); i += 1
    return bytes(out)


def block(b, magic):
    off = 16
    while off + 8 <= len(b):
        if b[off:off + 4] == magic:
            return off
        off += struct.unpack_from("<I", b, off + 4)[0] or len(b)
    return -1


def palette(b):
    o = block(b, b"TTLP")
    start = o + 8 + struct.unpack_from("<I", b, o + 20)[0]
    return [((v & 31) * 255 // 31, ((v >> 5) & 31) * 255 // 31, ((v >> 10) & 31) * 255 // 31)
            for (v,) in struct.iter_unpack("<H", b[start:start + 512])]


def tiles(b):
    o = block(b, b"RAHC")
    depth = struct.unpack_from("<I", b, o + 12)[0]
    size = struct.unpack_from("<I", b, o + 24)[0]
    start = o + 8 + struct.unpack_from("<I", b, o + 28)[0]
    data = b[start:start + size]
    out = []
    if depth == 3:  # 4 bits per pixel
        for t in range(len(data) // 32):
            out.append([n for byte in data[t * 32:t * 32 + 32] for n in (byte & 15, byte >> 4)])
        return out, 4
    for t in range(len(data) // 64):
        out.append(list(data[t * 64:t * 64 + 64]))
    return out, 8


def screen(b):
    o = block(b, b"NRCS")
    width, height = struct.unpack_from("<HH", b, o + 8)
    size = struct.unpack_from("<I", b, o + 16)[0]
    entries = [v for (v,) in struct.iter_unpack("<H", b[o + 20:o + 20 + size])]
    return width, height, entries


def draw(screen_bytes, tile_bytes, pal):
    width, height, entries = screen(screen_bytes)
    art, depth = tiles(tile_bytes)
    im = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    put = im.load()
    cols = width // 8
    # Screens wider than 256 px are stored as 32x32 blocks.
    for n, e in enumerate(entries):
        if width > 256:
            block_n, i = divmod(n, 1024)
            tx, ty = (block_n % (width // 256)) * 32 + i % 32, (block_n // (width // 256)) * 32 + i // 32
        else:
            tx, ty = n % cols, n // cols
        tile, fx, fy, bank = e & 0x3FF, e & 0x400, e & 0x800, e >> 12
        if tile >= len(art) or ty * 8 >= height or tx * 8 >= width:
            continue
        for y in range(8):
            for x in range(8):
                c = art[tile][(7 - y if fy else y) * 8 + (7 - x if fx else x)]
                if c:
                    index = bank * 16 + c if depth == 4 else c
                    put[tx * 8 + x, ty * 8 + y] = (*pal[index % len(pal)], 255)
    return im
