"""Convert the Cycles PNG frames to cropped WebP for the site.
python3 render/export_frames.py   (from the MOTORMAX folder)

Each frame is cropped to its own car + shadow (alpha) box, so phones hold far less image data in memory.
Crop boxes are written to site/assets/frames/frames.json in full-frame (1600x1000) pixels;
the page places every crop back where it belongs.
lg = full resolution (desktop / retina), sm = 45% (phones)."""
import os, glob, json
from PIL import Image
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'frames')
import sys
DST = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(os.path.dirname(HERE), 'site', 'assets', 'frames')
FULL = (1600, 1000)
# sm is sized so 433 frames fit a phone's image memory (85% of this dropped frames in a throttled-phone test)
SETS = {'lg': (1.0, 80), 'sm': (0.45, 78)}
ALPHA_MIN = 40     # crop away shadow fringe below ~15% opacity: invisible on the site's near-black background
PAD = 16           # px of breathing room around each crop (full-frame pixels)
FEATHER = 16       # fade alpha to 0 over this many px at each crop edge, so no seam can show

# Densest complete set wins. Density d: original index k = Blender frame d*k+1; in-betweens are the other Blender frames
# rendered with --density d into frames_x{d}. d=3 → 433 frames, 0.83° apart.
def sequence(d):
    xd = os.path.join(HERE, f'frames_x{d}')
    if not os.path.isdir(xd): return None
    n = 144 * d + 1
    out = [os.path.join(SRC, f'{i // d + 1:04d}.png') if i % d == 0 else os.path.join(xd, f'{i + 1:04d}.png') for i in range(n)]
    missing = [f for f in out if not os.path.exists(f)]
    if missing:
        print(f'density {d}: {len(missing)} frames missing (e.g. {os.path.basename(missing[0])}), skipping')
        return None
    return out

files = sequence(3) or sequence(2) or sorted(f for f in glob.glob(os.path.join(SRC, '*.png')) if not os.path.basename(f).startswith('._'))
for name in SETS:
    os.makedirs(os.path.join(DST, name), exist_ok=True)

crops, total, px_full, px_crop = [], {k: 0 for k in SETS}, 0, 0
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    assert im.size == FULL, (f, im.size)
    mask = im.getchannel('A').point(lambda a: 255 if a >= ALPHA_MIN else 0)
    box = mask.getbbox() or (0, 0, 2, 2)
    x0, y0 = max(0, box[0] - PAD), max(0, box[1] - PAD)
    x1, y1 = min(FULL[0], box[2] + PAD), min(FULL[1], box[3] + PAD)
    # snap crop edges to multiples of 20 px so the 45% set scales to whole pixels
    x0, y0 = x0 - x0 % 20, y0 - y0 % 20
    x1, y1 = min(FULL[0], x1 + (-x1) % 20), min(FULL[1], y1 + (-y1) % 20)
    crop = im.crop((x0, y0, x1, y1))
    a = np.asarray(crop, dtype=np.float32).copy()
    hh, ww = a.shape[:2]
    rx = np.minimum(np.arange(ww), np.arange(ww)[::-1]) / FEATHER
    ry = np.minimum(np.arange(hh), np.arange(hh)[::-1]) / FEATHER
    ramp = np.clip(np.minimum.outer(ry, rx), 0, 1)
    a[..., 3] *= ramp
    crop = Image.fromarray(a.round().astype(np.uint8), 'RGBA')
    crops.append([x0, y0, x1 - x0, y1 - y0])
    px_full += FULL[0] * FULL[1]; px_crop += (x1 - x0) * (y1 - y0)
    for name, (scale, q) in SETS.items():
        out = os.path.join(DST, name, f'{i:04d}.webp')
        c = crop if scale == 1 else crop.resize((round(crop.width * scale), round(crop.height * scale)), Image.LANCZOS)
        c.save(out, 'WEBP', quality=q, method=6, alpha_quality=90)
        total[name] += os.path.getsize(out)

with open(os.path.join(DST, 'frames.json'), 'w') as fh:
    json.dump({'full': FULL, 'crops': crops}, fh, separators=(',', ':'))
print(len(files), 'frames', {k: f'{v / 1e6:.1f} MB' for k, v in total.items()},
      f'pixels kept {px_crop / px_full:.0%} of full frames')
