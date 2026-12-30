#!/usr/bin/env python3
"""Write simple PNG app icons without Pillow."""

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, size: int) -> None:
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            # Deep pitch green with a lighter diamond mark.
            nx = (x + 0.5) / size
            ny = (y + 0.5) / size
            diamond = abs(nx - 0.5) + abs(ny - 0.48)
            if diamond < 0.18:
                row.extend((232, 245, 233))
            elif 0.18 <= diamond < 0.24:
                row.extend((196, 168, 74))
            else:
                row.extend((31, 77, 56))
        rows.append(bytes(row))
    raw = b"".join(rows)
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    path.write_bytes(png)


write_png(ROOT / "icon-192.png", 192)
write_png(ROOT / "icon-512.png", 512)
write_png(ROOT / "apple-touch-icon.png", 180)
print("wrote icons")
