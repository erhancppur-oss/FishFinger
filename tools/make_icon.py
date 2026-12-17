"""Builds launcher icons from layers rendered by the game's own drawing code.

store/raw/icon_bg.png and store/raw/icon_fg.png (1024 px) come from the browser build
(fingertip, ripples and fish over a shark shadow).  python tools/make_icon.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'store', 'raw')
RES = os.path.join(ROOT, 'app', 'src', 'main', 'res')

bg = Image.open(os.path.join(RAW, 'icon_bg.png')).convert('RGBA')
fg = Image.open(os.path.join(RAW, 'icon_fg.png')).convert('RGBA')
S = bg.size[0]
full = Image.alpha_composite(bg, fg)
full.resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'store', 'icon-512.png'))

nd = os.path.join(RES, 'drawable-nodpi')
os.makedirs(nd, exist_ok=True)
bg.resize((432, 432), Image.LANCZOS).save(os.path.join(nd, 'ic_launcher_bg.png'))
# adaptive foreground: shrink into the 66% safe zone
small = fg.resize((int(S * 0.8), int(S * 0.8)), Image.LANCZOS)
fgc = Image.new('RGBA', (S, S))
fgc.paste(small, ((S - small.width) // 2, (S - small.height) // 2), small)
fgc.resize((432, 432), Image.LANCZOS).save(os.path.join(nd, 'ic_launcher_fg.png'))
# legacy square-ish icons with rounded corners
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
ic = Image.new('RGBA', (S, S)); ic.paste(full, (0, 0), mask)
for d, px in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    dd = os.path.join(RES, 'mipmap-' + d)
    os.makedirs(dd, exist_ok=True)
    ic.resize((px, px), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher.png'))
print('icons written')
