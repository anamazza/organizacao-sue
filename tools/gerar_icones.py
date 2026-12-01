# -*- coding: utf-8 -*-
"""Gera os ícones do app (icons/): o logo compacto branco do simpósio sobre o azul da marca.

- icon-192.png, icon-512.png: ícone normal (logo ocupando quase toda a largura)
- icon-maskable-512.png: versão para Android com área segura (logo menor, fundo até a borda)
- apple-touch-icon.png: iPhone (180 px, cantos arredondados pelo próprio iOS)
- favicon.png: anel do logo, para a aba do navegador (tamanho pequeno)

Uso: python tools/gerar_icones.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
os.makedirs(OUT, exist_ok=True)
AZUL_MARCA = (28, 58, 92)      # azul do "logo compacto branco fundo azul" da equipe de design
AZUL, VERM = (0, 120, 160), (136, 10, 18)
LOGO = os.path.join(ROOT, "assets", "logo-branco.png")


def icone(size, largura_logo, fundo=AZUL_MARCA):
    img = Image.new("RGBA", (size, size), fundo + (255,))
    logo = Image.open(LOGO).convert("RGBA")
    logo = logo.crop(logo.getbbox())
    w = int(size * largura_logo)
    h = int(logo.height * w / logo.width)
    logo = logo.resize((w, h), Image.LANCZOS)
    img.paste(logo, ((size - w) // 2, (size - h) // 2), logo)
    return img


def gradiente(size):
    g = Image.new("RGB", (size, 1))
    for x in range(size):
        t = x / (size - 1)
        g.putpixel((x, 0), tuple(int(AZUL[i] * (1 - t) + VERM[i] * t) for i in range(3)))
    return g.resize((size, size))


def anel(size):
    """Anel do logo (o "O" de Simpósio): usado só como favicon."""
    S = size * 4
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    grad = gradiente(S).convert("RGBA")
    c, R = S / 2, S / 2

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


icone(512, 0.88).save(os.path.join(OUT, "icon-512.png"))
icone(192, 0.88).save(os.path.join(OUT, "icon-192.png"))
icone(512, 0.70).save(os.path.join(OUT, "icon-maskable-512.png"))
icone(180, 0.88).save(os.path.join(OUT, "apple-touch-icon.png"))
anel(128).save(os.path.join(OUT, "favicon.png"))
print("ícones gerados em", OUT)
