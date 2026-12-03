# -*- coding: utf-8 -*-
"""Genera los recursos gráficos que el HTML referencia (og, icono, logotipo)."""
import os
from PIL import Image, ImageDraw, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(BASE), 'site')
os.makedirs(OUT, exist_ok=True)

PURPLE = (104, 72, 216)
DEEP = (76, 47, 168)
INK = (32, 33, 58)
MUTED = (91, 95, 118)
WASH = (247, 246, 251)
WHITE = (255, 255, 255)
SOFT = (241, 236, 253)
LINE = (216, 205, 248)

FONT_DIR = r'C:\Windows\Fonts'
def font(name, size):
    for f in name:
        p = os.path.join(FONT_DIR, f)
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    raise SystemExit('fuente no encontrada: %r' % (name,))
BOLD = lambda s: font(['segoeuib.ttf', 'arialbd.ttf'], s)
REG = lambda s: font(['segoeui.ttf', 'arial.ttf'], s)


def mark(d, x, y, size, tile=PURPLE, glyph=WHITE):
    """Marca: cuadrado redondeado + chevron + guion, proporcional a size."""
    r = int(size * 0.29)
    d.rounded_rectangle([x, y, x + size, y + size], radius=r, fill=tile)
    w = max(2, int(size * 0.085))
    cx = x + size * 0.265
    cy = y + size * 0.5
    h = size * 0.225
    d.line([(cx, cy - h), (cx + size * 0.19, cy), (cx, cy + h)], fill=glyph, width=w, joint='curve')
    d.line([(x + size * 0.60, y + size * 0.705), (x + size * 0.755, y + size * 0.705)], fill=glyph, width=w)


def save(img, name, colors=96):
    img = img.convert('RGB').convert('P', palette=Image.ADAPTIVE, colors=colors)
    path = os.path.join(OUT, name)
    img.save(path, 'PNG', optimize=True)
    print('  %-22s %6d bytes' % (name, os.path.getsize(path)))


# ---------- og.png 1200x630 ----------
img = Image.new('RGB', (1200, 630), WASH)
d = ImageDraw.Draw(img)
d.ellipse([-160, -210, 300, 250], fill=(238, 232, 252))
d.ellipse([980, 470, 1330, 820], fill=(232, 224, 249))
d.rounded_rectangle([64, 60, 1136, 570], radius=44, outline=(231, 228, 240), width=2, fill=WHITE)

# píldora superior
label = 'GENERADOR DE PROMPTS EN ESPAÑOL'
fl = BOLD(19)
tw = d.textlength(label, font=fl)
d.rounded_rectangle([112, 116, 112 + tw + 48, 116 + 46], radius=23, fill=SOFT, outline=LINE)
d.text((112 + 24, 116 + 13), label, font=fl, fill=DEEP)

# marca + nombre
mark(d, 112, 196, 96)
d.text((232, 202), 'Prompta', font=BOLD(74), fill=INK)

# titular
d.text((112, 330), 'Tu solicitud, en un prompt', font=BOLD(46), fill=INK)
d.text((112, 386), 'editable de seis bloques', font=BOLD(46), fill=INK)

# seis bloques
names = ['Rol', 'Tarea', 'Contexto', 'Tono', 'Formato', 'Límites']
x = 112
fy = 462
for i, n in enumerate(names):
    fn = BOLD(20)
    w = d.textlength(n, font=fn) + 28
    d.rounded_rectangle([x, fy, x + w, fy + 46], radius=12, fill=(253, 252, 255), outline=LINE)
    d.text((x + 14, fy + 12), n, font=fn, fill=DEEP)
    x += w + 10

d.text((112, 526), 'Sin registro · Se arma en tu navegador', font=REG(22), fill=MUTED)

# panel derecho decorativo
d.rounded_rectangle([790, 150, 1090, 500], radius=30, fill=(251, 250, 255), outline=(231, 228, 240), width=2)
for i in range(6):
    yy = 178 + i * 52
    d.rounded_rectangle([812, yy, 1068, yy + 38], radius=10, fill=WHITE if i % 2 else (251, 250, 255), outline=(238, 234, 244))
    d.rounded_rectangle([824, yy + 9, 844, yy + 29], radius=6, fill=SOFT)
    d.line([(852, yy + 14), (852 + 120 - i * 8, yy + 14)], fill=(81, 74, 105), width=5)
    d.line([(852, yy + 25), (852 + 180 - i * 12, yy + 25)], fill=(214, 211, 223), width=4)
save(img, 'og.png', colors=24)

# ---------- logo-512.png ----------
img = Image.new('RGB', (512, 512), WHITE)
mark(ImageDraw.Draw(img), 0, 0, 512, PURPLE, WHITE)
save(img, 'logo-512.png', colors=32)

# ---------- apple-touch-icon.png ----------
img = Image.new('RGB', (180, 180), PURPLE)
mark(ImageDraw.Draw(img), 0, 0, 180, PURPLE, WHITE)
save(img, 'apple-touch-icon.png', colors=32)

print('Listo.')

