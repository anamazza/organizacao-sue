# -*- coding: utf-8 -*-
"""Gera o QR code do app: qr-org-sue.png (só o código) e qr-instalar.png (cartaz com logo e instruções).
Uso: python tools/gerar_qr.py
"""
import os
import qrcode
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = "https://anamazza.github.io/organizacao-sue/"
NAVY, TINTA, TEXTO, AZUL, VERM, FUNDO, LINHA = (27, 31, 42), (27, 31, 42), (94, 102, 117), (0, 120, 160), (136, 10, 18), (245, 247, 250), (216, 222, 230)


def fonte(negrito, tam):
    for nome in (["montserrat-bold.ttf", "Montserrat-Bold.ttf", "segoeuib.ttf", "arialbd.ttf"] if negrito else ["Montserrat-Regular.ttf", "segoeui.ttf", "arial.ttf"]):
        for pasta in (os.path.join(os.environ.get("WINDIR", "C:/Windows"), "Fonts"), os.path.expanduser("~/AppData/Local/Microsoft/Windows/Fonts")):
            p = os.path.join(pasta, nome)
            if os.path.isfile(p):
                return ImageFont.truetype(p, tam)
    return ImageFont.load_default()


# QR simples
q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, box_size=12, border=2)
q.add_data(URL)
q.make(fit=True)
qr = q.make_image(fill_color="#1B1F2A", back_color="white").convert("RGB")
qr.save(os.path.join(ROOT, "qr-org-sue.png"))

# Cartaz 1080 x 1700
W, H = 1080, 1700
img = Image.new("RGB", (W, H), FUNDO)
d = ImageDraw.Draw(img)

# topo escuro com fio em gradiente
d.rectangle((0, 0, W, 250), fill=NAVY)
for x in range(W):
    t = x / (W - 1)
    cor = tuple(int(VERM[i] * (1 - t) + AZUL[i] * t) for i in range(3))
    d.line((x, 0, x, 7), fill=cor)
logo = Image.open(os.path.join(ROOT, "assets", "logo-branco.png")).convert("RGBA")
lh = 150
logo = logo.resize((int(logo.width * lh / logo.height), lh), Image.LANCZOS)
img.paste(logo, (70, 50), logo)
f_t = fonte(True, 44)
d.text((70 + logo.width + 36, 82), "Guia da comissão", font=f_t, fill="white")
d.text((70 + logo.width + 36, 140), "3 e 4 de dezembro · UNIGRANRIO Barra", font=fonte(False, 28), fill=(230, 234, 240))

# cartão com o QR
cx, cy, cw = W // 2, 290, 620
d.rounded_rectangle((cx - cw // 2, cy, cx + cw // 2, cy + cw), radius=24, fill="white", outline=LINHA, width=2)
qr2 = qr.resize((cw - 80, cw - 80), Image.NEAREST)
img.paste(qr2, (cx - qr2.width // 2, cy + 40))

# anel do logo no centro do QR (correção H aguenta)
anel = Image.open(os.path.join(ROOT, "icons", "icon-maskable-512.png")).convert("RGBA").resize((130, 130), Image.LANCZOS)
d.rounded_rectangle((cx - 75, cy + cw // 2 - 75, cx + 75, cy + cw // 2 + 75), radius=28, fill="white")
img.paste(anel, (cx - 65, cy + cw // 2 - 65), anel)

y = cy + cw + 50
d.text((cx, y), "Aponte a câmera do celular para o código", font=fonte(True, 36), fill=TINTA, anchor="ma")
y += 56
d.text((cx, y), URL.replace("https://", ""), font=fonte(False, 30), fill=AZUL, anchor="ma")
y += 70

passos = [
    ("Android (Chrome)", "abra o endereço e toque em \"Instalar\", ou no menu (três pontinhos) em \"Adicionar à tela inicial\"."),
    ("iPhone (Safari)", "abra o endereço, toque em Compartilhar (quadrado com seta) e em \"Adicionar à Tela de Início\"."),
    ("Depois de instalado", "o guia abre como um app, com ícone na tela inicial, e funciona sem internet."),
]
f_b, f_r = fonte(True, 30), fonte(False, 28)
ALT = 150
for titulo, texto in passos:
    d.rounded_rectangle((90, y, W - 90, y + ALT), radius=16, fill="white", outline=LINHA, width=2)
    d.rectangle((90, y, 98, y + ALT), fill=VERM)
    d.text((124, y + 18), titulo, font=f_b, fill=TINTA)
    # quebra do texto em duas linhas
    palavras, linhas, atual = texto.split(" "), [], ""
    for p in palavras:
        teste = (atual + " " + p).strip()
        if d.textlength(teste, font=f_r) > W - 260:
            linhas.append(atual)
            atual = p
        else:
            atual = teste
    linhas.append(atual)
    for i, l in enumerate(linhas[:2]):
        d.text((124, y + 62 + i * 36), l, font=f_r, fill=TEXTO)
    y += ALT + 18

d.text((cx, H - 56), "1º Simpósio de Urgência e Emergência · SMS-Rio / SUBHUE", font=fonte(False, 24), fill=TEXTO, anchor="ma")
img.save(os.path.join(ROOT, "qr-instalar.png"))
print("qr-org-sue.png e qr-instalar.png gerados")
