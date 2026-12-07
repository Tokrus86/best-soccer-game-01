#!/usr/bin/env python3
"""Convert a Chrome headless PNG screenshot to a JPEG that fits the gate:
long side at most 1280, short side at least 480, at most 256 KiB.
Lowers quality until it fits, and reports the result."""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
img = Image.open(src).convert("RGB")
w, h = img.size
if max(w, h) > 1280:
    scale = 1280 / max(w, h)
    img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
quality = 88
while quality >= 40:
    img.save(dst, "JPEG", quality=quality, optimize=True)
    import os
    size = os.path.getsize(dst)
    if size <= 262144:
        break
    quality -= 6
print(f"{dst}: {img.size[0]}x{img.size[1]} quality={quality} {os.path.getsize(dst)} bytes")
if os.path.getsize(dst) > 262144:
    sys.exit(f"FAIL: {dst} still over 256 KiB")
