# -*- coding: utf-8 -*-
"""Gera os ícones do app (icons/) a partir do anel do logo do simpósio: azul -> vermelho.
Uso: python tools/gerar_icones.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
os.makedirs(OUT, exist_ok=True)
AZUL, VERM, NAVY = (0, 120, 160), (136, 10, 18), (27, 31, 42)


def gradiente(size):
    g = Image.new("RGB", (size, 1))
    for x in range(size):
        t = x / (size - 1)
        g.putpixel((x, 0), tuple(int(AZUL[i] * (1 - t) + VERM[i] * t) for i in range(3)))
    return g.resize((size, size))


def anel(size, fundo=None, margem=0.0):
    """Anel externo com gradiente, faixa branca e disco interno com gradiente (como o favicon do site)."""
    S = size * 4  # desenha grande e reduz, para suavizar as bordas
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if fundo:
        ImageDraw.Draw(img).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=fundo + (255,))
    grad = gradiente(S).convert("RGBA")
    c = S / 2
    R = S / 2 * (1 - margem)

    def disco(raio):
        m = Image.new("L", (S, S), 0)
        ImageDraw.Draw(m).ellipse((c - raio, c - raio, c + raio, c + raio), fill=255)
        return m

    m_ext = disco(R)
    m_ext.paste(0, (0, 0), disco(R * 0.80))
    img.paste(grad, (0, 0), m_ext)
    m_br = disco(R * 0.80)
    m_br.paste(0, (0, 0), disco(R * 0.66))
    img.paste((255, 255, 255, 255), (0, 0), m_br)
    img.paste(grad, (0, 0), disco(R * 0.66))
    return img.resize((size, size), Image.LANCZOS)


anel(192).save(os.path.join(OUT, "icon-192.png"))
anel(512).save(os.path.join(OUT, "icon-512.png"))
anel(512, fundo=NAVY, margem=0.30).save(os.path.join(OUT, "icon-maskable-512.png"))
anel(180, fundo=NAVY, margem=0.22).save(os.path.join(OUT, "apple-touch-icon.png"))
print("ícones gerados em", OUT)
