#!/usr/bin/env python3
"""Generate the PWA icon set with no image libraries.

Tagline's mark is four triage bands — red, yellow, green, black — on the app's
dark background. Drawn as plain rectangles and encoded as PNG by hand so the
repo needs no binary tooling to rebuild them.
"""
import os
import struct
import zlib

BG = (11, 15, 20, 255)
BANDS = [
    (220, 38, 38, 255),   # RED
    (234, 179, 8, 255),   # YELLOW
    (22, 163, 74, 255),   # GREEN
    (71, 85, 105, 255),   # BLACK
]


def rounded(x, y, w, h, r):
    """True when (x, y) is inside a w x h rounded rectangle at the origin."""
    if x < 0 or y < 0 or x >= w or y >= h:
        return False
    cx = min(max(x, r), w - 1 - r)
    cy = min(max(y, r), h - 1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


def render(size, padding_ratio):
    pad = int(size * padding_ratio)
    inner = size - 2 * pad
    gap = max(2, inner // 18)
    band_h = (inner - gap * (len(BANDS) - 1)) // len(BANDS)
    radius = max(2, band_h // 3)

    rows = []
    for y in range(size):
        row = []
        for x in range(size):
            px = BG
            for index, colour in enumerate(BANDS):
                top = pad + index * (band_h + gap)
                if rounded(x - pad, y - top, inner, band_h, radius):
                    px = colour
                    break
            row.append(px)
        rows.append(row)
    return rows


def write_png(path, rows):
    size = len(rows)
    raw = b"".join(b"\x00" + b"".join(bytes(px) for px in row) for row in rows)

    def chunk(tag, data):
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as handle:
        handle.write(png)


def main():
    out = os.path.join(os.path.dirname(__file__), "..", "public")
    os.makedirs(out, exist_ok=True)
    targets = [
        ("icon-192.png", 192, 0.14),
        ("icon-512.png", 512, 0.14),
        ("icon-maskable-512.png", 512, 0.24),
        ("apple-touch-icon.png", 180, 0.14),
    ]
    for name, size, padding in targets:
        write_png(os.path.join(out, name), render(size, padding))
        print("wrote", name)


if __name__ == "__main__":
    main()
