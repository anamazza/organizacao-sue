# -*- coding: utf-8 -*-
"""Gera a programação em PDF (A4, vetorial, uma página por dia) no visual do app, a partir de
data/dados.js, e imprime pelo Chrome em modo headless.

Uso: python tools/gerar_programacao_pdf.py
Saída: programacao/programacao.html (intermediário) e Programacao-1-Simposio-UE.pdf
"""
import os, re, json, html, subprocess, datetime, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = os.path.join(ROOT, "programacao")
os.makedirs(PASTA, exist_ok=True)
HTML = os.path.join(PASTA, "programacao.html")
PDF = os.path.join(ROOT, "Programacao-1-Simposio-UE.pdf")

s = open(os.path.join(ROOT, "data", "dados.js"), encoding="utf-8").read()
D = json.loads(s[s.index("{"):s.rindex(";")])

TIPO = {"mesa": "Mesa-redonda", "palestra": "Palestra", "oficina": "Oficina prática", "trabalhos": "Trabalhos", "atividade": ""}


def minutos(h):
    a, b = h.split(":")
    return int(a) * 60 + int(b)


def nome_dia(iso):
    d = datetime.date.fromisoformat(iso)
    dias = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"]
    meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"]
    return "%s, %d de %s de %d" % (dias[d.weekday()], d.day, meses[d.month - 1], d.year)


def e(t):
    return html.escape(str(t or ""))


def nome_curto(n):
    """Tira o complemento entre parênteses para a peça impressa ficar enxuta."""
    return re.sub(r"\s*\(.*?\)\s*$", "", n).strip()


programacao = D["programacao"]  # já inclui Credenciamento e Abertura (EXTRAS do importador)
dias = D["evento"]["dias"]

paginas = []
for i, dia in enumerate(dias):
    itens = sorted([a for a in programacao if a["dia"] == dia], key=lambda a: (minutos(a["hora"]), a["tipo"] != "atividade", a["local"]))
    linhas = []
    for a in itens:
        tag = ('<span class="tag %s">%s</span>' % (a["tipo"], TIPO[a["tipo"]])) if TIPO[a["tipo"]] else ""
        pal = [p for p in a["pessoas"] if p["papel"] == "palestrante"]
        med = [p for p in a["pessoas"] if p["papel"] == "mediador"]
        quem = ""
        titulo = a["titulo"]
        if a["tipo"] == "trabalhos":
            n = len(a["subtemas"])
            quem = '<span class="quem">%d %s · apresentação dos autores</span>' % (n, "trabalho" if n == 1 else "trabalhos")
        if pal:
            quem += '<span class="quem">' + " <i>·</i> ".join(e(nome_curto(p["nome"])) for p in pal) + "</span>"
        if med:
            quem += ' <span class="med">Mediação: ' + e(nome_curto(med[0]["nome"])) + "</span>"
        local = ('<span class="local">%s</span>' % e(a["local"])) if a["local"] else '<span class="local pend">local a confirmar</span>'
        linhas.append(
            '<div class="row %s"><div class="hora">%s</div><div class="corpo">'
            '<div class="cab">%s<span class="titulo">%s</span>%s</div>'
            '%s</div></div>' % (a["tipo"], e(a["hora"].replace(":00", "h").replace(":", "h")), tag, e(titulo), local,
                              ('<div class="pessoas">%s</div>' % quem) if quem else "")
        )
    paginas.append(
        '<section class="pagina">'
        '<header class="topo"><img class="logo" src="../assets/logo-branco.png" alt="">'
        '<div class="tit"><div class="eyebrow">Programação · %dº dia</div><h1>%s</h1><div class="sub">%s · %s</div></div></header>'
        '<div class="ecg"></div>'
        '<main>%s</main>'
        '<footer><div class="org">Secretaria Municipal de Saúde do Rio de Janeiro · Superintendência de Urgência e Emergência (SUBHUE)</div>'
        '<div class="site">%s</div></footer>'
        '</section>' % (i + 1, e(nome_dia(dia)), e(D["evento"]["nome"]), e(D["evento"]["local"]), "".join(linhas),
                        e(re.sub(r"^https?://", "", D["evento"]["site"]).rstrip("/")))
    )

CSS = """
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: "Source Sans 3", "Segoe UI", Arial, sans-serif; color: #2B3140; background: #fff; font-size: 9.3pt; line-height: 1.28; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pagina { width: 210mm; height: 297mm; padding: 0 0 0 0; page-break-after: always; display: flex; flex-direction: column; background: #F5F7FA; overflow: hidden; }
.pagina:last-child { page-break-after: auto; }
.topo { background: #1B1F2A; color: #fff; display: flex; align-items: center; gap: 9mm; padding: 5mm 12mm 4.5mm; border-top: 1.2mm solid; border-image: linear-gradient(90deg,#880A12 0%,#602838 35%,#404058 55%,#285878 75%,#0078A0 100%) 1; }
.topo .logo { height: 19mm; width: auto; }
.topo .eyebrow { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-size: 8.5pt; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #3DB4DB; }
.topo h1 { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-size: 18pt; font-weight: 800; margin: 1mm 0 1mm; letter-spacing: -.01em; }
.topo .sub { font-size: 9.5pt; color: rgba(255,255,255,.75); font-weight: 600; }
.ecg { height: 5mm; background: url("../assets/linha-batimentos.png") center / auto 100% no-repeat; margin: 1.5mm 0 .5mm; opacity: .9; }
main { flex: 1; padding: 0 10mm; display: flex; flex-direction: column; gap: .9mm; }
.row { display: grid; grid-template-columns: 14mm 1fr; background: #fff; border: 1px solid #D8DEE6; border-radius: 1.6mm; overflow: hidden; break-inside: avoid; }
.row .hora { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-weight: 800; font-size: 10.5pt; color: #1B1F2A; background: #EDF1F5; display: flex; align-items: center; justify-content: center; border-right: 1px solid #D8DEE6; }
.row.mesa .hora { background: #E2F0F6; color: #005C7B; }
.row.oficina .hora { background: #F8E7E8; color: #880A12; }
.row .corpo { padding: .8mm 2.6mm .9mm; }
.cab { display: flex; align-items: baseline; gap: 2mm; flex-wrap: wrap; }
.tag { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-size: 6.4pt; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; padding: .5mm 1.4mm; border-radius: 1mm; background: #E9E9F0; color: #404058; white-space: nowrap; }
.tag.mesa { background: #E2F0F6; color: #005C7B; }
.tag.oficina { background: #F8E7E8; color: #880A12; }
.titulo { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-weight: 700; font-size: 9pt; color: #1B1F2A; flex: 1; min-width: 60%; }
.local { font-size: 7.6pt; font-weight: 700; color: #005C7B; background: #E2F0F6; border-radius: 99px; padding: .3mm 2mm; white-space: nowrap; margin-left: auto; }
.local.pend { color: #A3660F; background: #FBF0D9; font-weight: 600; font-style: italic; }
.tag.trabalhos { background: #FBF0D9; color: #A3660F; }
.row.trabalhos .hora { background: #FBF0D9; color: #A3660F; }
.pessoas { margin-top: .2mm; font-size: 8.4pt; color: #5E6675; }
.pessoas i { font-style: normal; opacity: .55; margin: 0 .3mm; }
.pessoas .med { color: #A3660F; font-weight: 600; margin-left: 1.5mm; }
footer { display: flex; align-items: center; justify-content: space-between; gap: 6mm; padding: 1.5mm 10mm 3.5mm; font-size: 7.3pt; color: #5E6675; }
footer .org { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 6.6pt; max-width: 110mm; }
footer .site { font-family: "Montserrat", "Segoe UI", Arial, sans-serif; font-weight: 700; font-size: 7pt; color: #005C7B; white-space: nowrap; }
"""

doc = ('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Programação · %s</title>'
       '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
       '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@700;800&family=Source+Sans+3:wght@400;600;700&display=swap">'
       '<style>%s</style></head><body>%s</body></html>') % (e(D["evento"]["nome"]), CSS, "".join(paginas))
open(HTML, "w", encoding="utf-8").write(doc)
print("HTML:", HTML)

CHROME = [p for p in ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
                      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"] if os.path.isfile(p)]
if not CHROME:
    raise SystemExit("Chrome/Edge não encontrado para imprimir o PDF; abra programacao/programacao.html e imprima em PDF.")
perfil = os.path.join(os.environ.get("TEMP", PASTA), "chrome-pdf-perfil")
cmd = [CHROME[0], "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
       "--user-data-dir=" + perfil, "--no-pdf-header-footer", "--virtual-time-budget=15000",
       "--print-to-pdf=" + PDF, "file:///" + HTML.replace("\\", "/")]
r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
if not os.path.isfile(PDF):
    print(r.stdout, r.stderr)
    raise SystemExit("o PDF não foi gerado")
shutil.rmtree(perfil, ignore_errors=True)
print("PDF:", PDF, os.path.getsize(PDF), "bytes")
