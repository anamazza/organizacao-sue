# -*- coding: utf-8 -*-
"""Lê a planilha "plano de ação.xlsx" da organização (e, se existir, o Word "Programação
simposio.docx") e gera data/dados.js para o guia do evento.

Uso (na pasta do projeto):
    python -I -X utf8 tools/importar_planilha.py                # usa planilha/plano de acao.xlsx
    python -I -X utf8 tools/importar_planilha.py caminho.xlsx   # outro arquivo

Fontes:
- programação: o Word planilha/programacao.docx (tabela Palestras / Palestrante / LOCAL), se
  existir; senão a aba Cronograma da planilha (com os locais da aba Página5);
- falas de cada mesa-redonda: aba "Tema e palestrante" (seção Mesa Redonda / Auditório);
- escala e trabalhos aprovados: abas "Escala" e "Trabalhos Relato de caso aprov".

Só entram no app as informações de orientação durante o evento. Controles internos da
organização (convites, e-mails, bios, cobrança de pôster, plano de ação) ficam só na planilha.
"""
import sys, os, re, json, datetime, unicodedata, zipfile
from xml.etree import ElementTree as ET
import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
ARQ = args[0] if args else os.path.join(ROOT, "planilha", "plano de acao.xlsx")
DOCX = os.path.join(os.path.dirname(ARQ), "programacao.docx")
APRES = os.path.join(os.path.dirname(ARQ), "apresentacoes.xlsx")  # "Cronograma de apresentações – Simpósio.xlsx"
SAIDA = os.path.join(ROOT, "data", "dados.js")

wb = openpyxl.load_workbook(ARQ, data_only=True)


def aba(nome):
    for ws in wb.worksheets:
        if ws.title.strip().lower() == nome.strip().lower():
            return ws
    raise SystemExit("Aba não encontrada: " + nome)


def txt(v):
    if v is None:
        return ""
    if isinstance(v, (datetime.datetime, datetime.date)):
        return v.strftime("%d/%m/%Y")
    return re.sub(r"[ \t]+", " ", str(v)).strip()


def linhas(v):
    """Quebra uma célula com várias linhas em itens limpos. "X. 4 Y" na mesma linha vira dois itens."""
    t = re.sub(r"\.\s+(\d)\s+(?=[A-ZÁ-Ú])", r"\n\1- ", txt(v))
    return [l.strip() for l in t.split("\n") if l.strip()]


RE_NUM = re.compile(r"^\s*(\d+)\s*[-–.)]\s*(.*)$")
# "Mediador (a): X", "mediadora: ok", "Mediador:ok", "M: ok". Não pega nomes como "Mariana".
RE_MED = re.compile(r"^\s*(?:Mediador(?:a|\s*\(a\))?\s*:?|M\s*:)\s*(.*)$", re.I)


def itens_numerados(v):
    """"1- X // 2- Y // Mediador (a): Z" -> {"1": "X", "2": "Y", "mediador": "Z"}.
    Linhas sem numeração recebem a numeração seguinte (uma pessoa por linha)."""
    out, seq = {}, 0
    for l in linhas(v):
        m = RE_NUM.match(l)
        if m:
            out[m.group(1)] = m.group(2).strip()
            seq = max(seq, int(m.group(1)))
            continue
        m = RE_MED.match(l)
        if m:
            out["mediador"] = m.group(1).strip()
            continue
        seq += 1
        out[str(seq)] = l
    return out


def sem_acento(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn").lower()


def palavras(n):
    return {sem_acento(w).strip("(),.:") for w in re.split(r"[\s\-–/]+", n) if len(w.strip("(),.:")) > 3}


def mesmas_pessoas(a, b):
    """Duas listas de nomes falam das mesmas pessoas? (mesma quantidade e cada nome de A tem uma palavra em comum com algum de B)"""
    if len(a) != len(b):
        return False
    return all(any(palavras(x) & palavras(y) for y in b) for x in a)


ESPECIALIDADES = ("cirurgiao geral", "neurocirurgiao", "ortopedista", "buco", "medico sala vermelha",
                  "enfermeira", "enfermeiro", "fisioterapeuta", "psicologa", "psicologo", "psiquiatra", "medico", "medica")


def nome_limpo(s):
    """Tira "Dr./Dra." e põe a especialidade depois do nome: "Cirurgião Geral - Rodrigo Vaz" -> "Rodrigo Vaz (Cirurgião Geral)"."""
    s = re.sub(r"^\s*(Dr\.?a?|Dra\.?)\s+", "", txt(s), flags=re.I).strip(" -–.")
    m = re.match(r"^(.+?)\s+-\s+(.+)$", s)
    if m and sem_acento(m.group(1).strip()) in ESPECIALIDADES:
        esp, resto = m.group(1).strip(), m.group(2).strip()
        mm = re.match(r"^(.*?)\s*\((.*)\)$", resto)
        s = (mm.group(1) + " (" + esp + " · " + mm.group(2) + ")") if mm else resto + " (" + esp + ")"
    return re.sub(r"\(\s+", "(", s)


def dia_do(n):
    """1º dia = 03/12/2026, 2º dia = 04/12/2026."""
    return "2026-12-%02d" % (2 + int(n))


# ------------------------------------------------------------------ Mesas (falas de cada mesa-redonda)
ws = aba("Tema e palestrante")
mesas = []
secao, dia_mesa = "eixos", None
for r in range(5, ws.max_row + 1):
    a = txt(ws.cell(r, 1).value)
    if re.match(r"^Mesa Redonda", a, re.I):
        secao = "mesas"
        continue
    m = re.match(r"^(\d)º\s*DIA", a, re.I)
    if m:
        dia_mesa = dia_do(m.group(1))
        continue
    if secao != "mesas" or not a:
        continue
    nomes = itens_numerados(ws.cell(r, 4).value)
    mesas.append({
        "dia": dia_mesa,
        "titulo": a,
        "subtemas": linhas(ws.cell(r, 2).value),
        "mediador": nome_limpo(nomes.get("mediador", "") or txt(ws.cell(r, 9).value)),
    })

# ------------------------------------------------------------------ Cronograma (+ locais da Página5)
ws = aba("Cronograma")
try:
    ws5 = aba("Página5")
except SystemExit:
    ws5 = None

RE_HORA = re.compile(r"^\s*(\d{1,2})\s*[:h]\s*(\d{2})?\s*h?\s*[-–:]?\s*(.*)$", re.S)


def tipo_de(t):
    b = t.lower()
    if "mesa" in b:
        return "mesa"
    if "oficina" in b:
        return "oficina"
    if "palestra" in b:
        return "palestra"
    return "atividade"


def titulo_limpo(t):
    t = re.sub(r"^\s*(Mesa[- ]redonda\s*\d*|Oficina\s+(Oficina\s+)?Pr[áa]tica|Oficina|Palestra)\s*[:–-]?\s*", "", t, flags=re.I)
    t = t.strip(" -–:\"”“.")
    # "SITUAÇÕES DIFÍCEIS..." em caixa alta vira Título normal
    if len(t) > 12 and t == t.upper():
        t = t.capitalize()
    return t


ORDEM_LOCAIS = ["Recepção", "Auditório", "Sala 1", "Sala 2", "Sala 3", "Sala de Simulação (sala 2)"]

# Itens que não estão no Word nem na planilha, mas estão na peça de divulgação do 1º dia.
# "fim" é a hora em que a atividade termina (para o "agora" do app).
EXTRAS = [
    {"id": "x01", "dia": "2026-12-03", "hora": "09:00", "fim": "12:30", "tipo": "atividade", "titulo": "Credenciamento",
     "local": "Recepção", "pessoas": [], "subtemas": [], "nota": ""},
    {"id": "x02", "dia": "2026-12-03", "hora": "09:30", "fim": "10:00", "tipo": "atividade", "titulo": "Abertura oficial do evento",
     "local": "Auditório", "subtemas": [], "nota": "",
     "pessoas": [{"nome": "Secretário Rodrigo Prado", "papel": "palestrante"},
                 {"nome": "Deputado Federal Daniel Soranz", "papel": "palestrante"},
                 {"nome": "Superintendente de Urgência e Emergência Paulo Silveira", "papel": "palestrante"}]},
]


def local_limpo(local):
    local = re.sub(r"\s+", " ", local).strip()
    b = sem_acento(local)
    if b in ("auditorio",):
        return "Auditório"
    if b == "sala":
        return "Sala"
    if b.startswith("sala de simula"):
        return "Sala de Simulação (sala 2)"
    m = re.match(r"^sala (\d)$", b)
    if m:
        return "Sala " + m.group(1)
    return local


def pessoas_de(celula):
    nomes = itens_numerados(celula)
    pessoas = []
    for k in sorted([k for k in nomes if k != "mediador"], key=int):
        nome = nome_limpo(nomes[k])
        if nome:
            pessoas.append({"nome": nome, "papel": "palestrante"})
    if nomes.get("mediador"):
        pessoas.append({"nome": nome_limpo(nomes["mediador"]), "papel": "mediador"})
    return pessoas


def linha_programa(ordem, dia, texto_a, celula_nomes, local):
    """Monta uma atividade a partir do texto "10:00 - Mesa-redonda 1 – Título", da célula de nomes e do local."""
    m = RE_HORA.match(texto_a)
    if not m:
        return None
    hora = "%02d:%s" % (int(m.group(1)), m.group(2) or "00")
    partes = linhas(m.group(3))
    # célula com duas linhas ("Situações difíceis na sala de trauma" / "TRAUMA: decisões críticas..."): vale a última, que é o título completo
    resto = partes[-1] if len(partes) > 1 and len(partes[-1].split()) >= 4 else " ".join(partes)
    return {
        "id": "a%02d" % ordem,
        "dia": dia,
        "hora": hora,
        "tipo": tipo_de(" ".join(partes)),
        "titulo": titulo_limpo(resto),
        "local": local_limpo(local),
        "pessoas": pessoas_de(celula_nomes),
        "subtemas": [],
        "nota": "",
    }


# Programação da planilha (aba Cronograma, locais da Página5)
programacao_xlsx, dia = [], None
for r in range(2, ws.max_row + 1):
    a = txt(ws.cell(r, 1).value)
    if not a:
        continue
    m = re.search(r"(\d)º\s*DIA", a, re.I)
    if m and not RE_HORA.match(a):
        dia = dia_do(m.group(1))
        continue
    if dia is None:
        continue
    local = txt(ws.cell(r, 6).value)
    local5 = txt(ws5.cell(r, 3).value) if ws5 else ""
    if local5 and (not local or sem_acento(local) in ("sala", "auditorio")):
        local = local5
    item = linha_programa(r, dia, a, ws.cell(r, 2).value, local)
    if not item:
        continue
    if ws5:
        alt = [nome_limpo(v) for k, v in itens_numerados(ws5.cell(r, 2).value).items() if k != "mediador" and nome_limpo(v)]
        cur = [p["nome"] for p in item["pessoas"] if p["papel"] == "palestrante"]
        if alt and not mesmas_pessoas(alt, cur):
            item["nota"] = "Outra versão da planilha lista: " + ", ".join(alt) + "."
    programacao_xlsx.append(item)


# Programação do Word (tabela Palestras / Palestrante / LOCAL), quando existe
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def texto_docx(el):
    """Texto de um parágrafo/célula do Word, com quebras de linha (w:br) e parágrafos como "\\n"."""
    partes = []
    for p in el.iter(W + "p"):
        s = ""
        for n in p.iter():
            if n.tag == W + "t":
                s += n.text or ""
            elif n.tag in (W + "br", W + "cr"):
                s += "\n"
            elif n.tag == W + "tab":
                s += " "
        partes.append(s)
    return "\n".join(partes)


def ler_programacao_docx(caminho):
    root = ET.fromstring(zipfile.ZipFile(caminho).read("word/document.xml"))
    itens, dia, ordem = [], None, 0
    for tr in root.iter(W + "tr"):
        cels = [texto_docx(tc) for tc in tr.findall(W + "tc")]
        if not cels:
            continue
        a = " ".join(linhas(cels[0]))
        m = re.search(r"(\d)º\s*DIA", a, re.I)
        if m and not RE_HORA.match(a):
            dia = dia_do(m.group(1))
            continue
        if dia is None:
            continue
        ordem += 1
        item = linha_programa(ordem, dia, cels[0], cels[1] if len(cels) > 1 else "", cels[2] if len(cels) > 2 else "")
        if item:
            itens.append(item)
    return itens


def complemento(nome_doc, candidatos):
    """Acrescenta ao nome do Word a especialidade/instituição que a planilha traz:
    "Ernesto Novaes" + "Ernesto (CER Leblon)" -> "Ernesto Novaes (CER Leblon)"."""
    if "(" in nome_doc:
        return nome_doc
    for c in candidatos:
        if not (palavras(nome_doc) & palavras(c)):
            continue
        mm = re.search(r"\((.+)\)\s*$", c)
        if mm:
            return nome_doc + " (" + mm.group(1).strip() + ")"
        mm = re.match(r"^(.+?)\s+-\s+(.+)$", c)
        if mm and len(mm.group(2).strip()) <= 20:
            return nome_doc + " (" + mm.group(2).strip() + ")"
        return nome_doc
    return nome_doc


fonte_programacao = "planilha (aba Cronograma)"
if os.path.isfile(DOCX):
    programacao = ler_programacao_docx(DOCX)
    fonte_programacao = os.path.basename(DOCX)
    # complementa os nomes com o que a planilha sabe (especialidade, unidade)
    for a in programacao:
        iguais = [x for x in programacao_xlsx if x["dia"] == a["dia"] and x["hora"] == a["hora"] and x["tipo"] == a["tipo"]]
        cand = [p["nome"] for x in iguais for p in x["pessoas"]]
        for p in a["pessoas"]:
            p["base"] = p["nome"]
            p["nome"] = complemento(p["nome"], cand)
    # se a planilha der complementos diferentes para a mesma pessoa (ex.: duas unidades), fica só o nome
    por_nome = {}
    for a in programacao:
        for p in a["pessoas"]:
            por_nome.setdefault(p["base"], set()).add(p["nome"])
    for a in programacao:
        for p in a["pessoas"]:
            if len(por_nome[p["base"]]) > 1:
                p["nome"] = p["base"]
            del p["base"]
else:
    programacao = programacao_xlsx
programacao = programacao + [dict(x) for x in EXTRAS]

# Falas de cada mesa: casa pelo título; se não casar, pela ordem das mesas no dia
for d in sorted({a["dia"] for a in programacao}):
    prog_mesas = [a for a in programacao if a["dia"] == d and a["tipo"] == "mesa"]
    sheet_mesas = [m for m in mesas if m["dia"] == d]
    usadas = set()
    for i, a in enumerate(prog_mesas):
        achou = None
        for j, m in enumerate(sheet_mesas):
            if j not in usadas and len(palavras(a["titulo"]) & palavras(m["titulo"])) >= 2:
                achou = j
                break
        if achou is None and i < len(sheet_mesas) and i not in usadas:
            achou = i
        if achou is None:
            continue
        usadas.add(achou)
        a["subtemas"] = sheet_mesas[achou]["subtemas"]
        if sheet_mesas[achou]["mediador"] and not any(p["papel"] == "mediador" for p in a["pessoas"]):
            a["pessoas"].append({"nome": sheet_mesas[achou]["mediador"], "papel": "mediador"})

locais = [l for l in ORDEM_LOCAIS if any(a["local"] == l for a in programacao)]
locais += sorted({a["local"] for a in programacao if a["local"] and a["local"] not in locais})

# ------------------------------------------------------------------ Escala
ws = aba("Escala")
escala, dia = [], None
for r in range(2, ws.max_row + 1):
    a = txt(ws.cell(r, 1).value)
    if not a:
        continue
    m = re.search(r"(\d)º\s*DIA", a, re.I)
    if m:
        dia = dia_do(m.group(1))
        continue
    equipe = [re.sub(r"\s*\(\s*subhue\s*\)", " (SUBHUE)", e.strip(), flags=re.I) for e in re.split(r"\s*\+\s*", txt(ws.cell(r, 3).value)) if e.strip()]
    turno = txt(ws.cell(r, 2).value).replace(" as ", " às ")
    area = {"direncionamento": "Direcionamento"}.get(a.lower(), a)
    escala.append({"dia": dia, "area": area, "turno": turno, "equipe": equipe})

# ------------------------------------------------------------------ Trabalhos aprovados
ws = aba("Trabalhos  Relato de caso aprov")
trabalhos = []
for r in range(3, ws.max_row + 1):
    titulo = " ".join(linhas(ws.cell(r, 1).value))
    if not titulo:
        continue
    d = ws.cell(r, 4).value
    if isinstance(d, datetime.datetime):
        dia_apr = d.date().isoformat()
    elif isinstance(d, datetime.date):
        dia_apr = d.isoformat()
    else:
        mm = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", txt(d))
        dia_apr = "%s-%02d-%02d" % (mm.group(3), int(mm.group(2)), int(mm.group(1))) if mm else None
    trabalhos.append({
        "id": "t%02d" % r,
        "titulo": titulo,
        "autores": linhas(ws.cell(r, 2).value),
        "tipo": txt(ws.cell(r, 3).value),
        "dia": dia_apr,
        "hora": "",
        "nota": "",
    })

# ------------------------------------------------------------------ Cronograma de apresentações (quando existe)
# Planilha "Cronograma de apresentações – Simpósio.xlsx": Título do trabalho | Autor | Data e hora da apresentação.
# É a lista que vale para dia e hora. Trabalhos da planilha antiga que não estão nela ficam como "a definir".
fonte_trabalhos = "planilha (aba Trabalhos)"


def chave_titulo(t):
    return {w for w in re.split(r"\W+", sem_acento(t)) if len(w) > 3}


def mesmo_trabalho(a, b):
    ka, kb = chave_titulo(a), chave_titulo(b)
    if not ka or not kb:
        return False
    return len(ka & kb) / min(len(ka), len(kb)) >= 0.6


def data_hora(s):
    """"03/12 as 14h", "03/12, às 14h." -> ("2026-12-03", "14:00")"""
    m = re.search(r"(\d{1,2})/(\d{1,2})", txt(s))
    if not m:
        return None, ""
    dia_ = "2026-%02d-%02d" % (int(m.group(2)), int(m.group(1)))
    h = re.search(r"(\d{1,2})\s*[h:](\d{2})?", txt(s)[m.end():])
    hora_ = ("%02d:%s" % (int(h.group(1)), h.group(2) or "00")) if h else ""
    return dia_, hora_


if os.path.isfile(APRES):
    fonte_trabalhos = os.path.basename(APRES)
    wa = openpyxl.load_workbook(APRES, data_only=True).worksheets[0]
    novos = []
    for r in range(2, wa.max_row + 1):
        titulo = " ".join(linhas(wa.cell(r, 1).value))
        if not titulo:
            continue
        autor = txt(wa.cell(r, 2).value).strip(" ,")
        dia_, hora_ = data_hora(wa.cell(r, 3).value)
        novos.append({"id": "w%02d" % r, "titulo": titulo, "autores": [autor] if autor else [], "tipo": "", "dia": dia_, "hora": hora_, "nota": ""})
    antigos = trabalhos
    trabalhos = []
    for n in novos:
        velho = next((t for t in antigos if mesmo_trabalho(t["titulo"], n["titulo"])), None)
        if velho:
            n["tipo"] = velho["tipo"]
            if len(velho["autores"]) > len(n["autores"]):
                n["autores"] = velho["autores"]
            antigos = [t for t in antigos if t is not velho]
        if not n["dia"]:
            n["nota"] = "Sem data no cronograma de apresentações."
        trabalhos.append(n)
    for t in antigos:
        t["dia"], t["hora"] = None, ""
        t["nota"] = "Não consta no cronograma de apresentações."
        trabalhos.append(t)

# Sessões de apresentação de trabalhos entram na programação (local a confirmar)
sessoes = {}
for t in trabalhos:
    if t["dia"] and t["hora"]:
        sessoes.setdefault((t["dia"], t["hora"]), []).append(t)
for (dia_, hora_), lista in sorted(sessoes.items()):
    programacao.append({
        "id": "w" + dia_[-2:] + hora_.replace(":", ""),
        "dia": dia_,
        "hora": hora_,
        "fim": "%02d:%s" % (int(hora_[:2]) + 2, hora_[3:]),
        "tipo": "trabalhos",
        "titulo": "Apresentação de trabalhos",
        "local": "",
        "pessoas": [{"nome": n, "papel": "autor"} for n in dict.fromkeys(t["autores"][0] for t in lista if t["autores"])],
        "subtemas": [t["titulo"] for t in lista],
        "nota": "",
    })

dados = {
    "geradoEm": datetime.datetime.now().strftime("%d/%m/%Y %H:%M"),
    "planilha": os.path.basename(ARQ),
    "fonteProgramacao": fonte_programacao,
    "fonteTrabalhos": fonte_trabalhos,
    "evento": {
        "nome": "1º Simpósio de Urgência e Emergência",
        "orgao": "SMS-Rio · SUBHUE",
        "dias": ["2026-12-03", "2026-12-04"],
        "local": "UNIGRANRIO · Campus Barra da Tijuca",
        "site": "https://diid.subhue.org/static-html/congresso-sue/",
    },
    "locais": locais,
    "programacao": programacao,
    "escala": escala,
    "trabalhos": trabalhos,
}

os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
with open(SAIDA, "w", encoding="utf-8") as f:
    f.write('/* Gerado por tools/importar_planilha.py a partir de "%s" em %s. Não edite à mão. */\n' % (dados["planilha"], dados["geradoEm"]))
    f.write("window.DADOS = ")
    json.dump(dados, f, ensure_ascii=False, indent=1)
    f.write(";\n")

print("dados.js gerado:", SAIDA)
print(" programação de:", fonte_programacao, "| trabalhos de:", fonte_trabalhos)
print(" programação:", len(programacao), "| mesas com falas:", sum(1 for a in programacao if a["subtemas"]),
      "| locais:", locais, "| escala:", len(escala), "| trabalhos:", len(trabalhos))
