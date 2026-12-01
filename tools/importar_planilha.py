# -*- coding: utf-8 -*-
"""Lê a planilha "plano de ação.xlsx" da organização e gera data/dados.js para o app.

Uso (na pasta do projeto):
    python -I -X utf8 tools/importar_planilha.py                # usa planilha/plano de acao.xlsx
    python -I -X utf8 tools/importar_planilha.py caminho.xlsx   # outro arquivo
    python -I -X utf8 tools/importar_planilha.py --com-emails   # inclui e-mails (só para repositório privado)

Por padrão os e-mails dos convidados e autores NÃO entram em dados.js, porque o
repositório é público. Só fica registrado se o e-mail já foi enviado ("ok").
"""
import sys, os, re, json, datetime
import openpyxl

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
COM_EMAILS = "--com-emails" in sys.argv
ARQ = args[0] if args else os.path.join(ROOT, "planilha", "plano de acao.xlsx")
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


def palavras(n):
    return {w.lower().strip("(),.") for w in re.split(r"[\s\-–/]+", n) if len(w.strip("(),.")) > 2}


def mesmas_pessoas(a, b):
    """Duas listas de nomes falam das mesmas pessoas? (mesma quantidade e cada nome de A tem uma palavra em comum com algum de B)"""
    if len(a) != len(b):
        return False
    return all(any(palavras(x) & palavras(y) for y in b) for x in a)


def marca(s):
    """Normaliza um campo de controle: "ok", "sim", "s", "feito" -> "ok"; vazio -> ""; resto -> texto."""
    s = txt(s)
    if not s:
        return ""
    b = s.lower().strip(" .")
    if b in ("ok", "sim", "s", "feito", "yes", "x", "enviado") or b.startswith("ok"):
        return "ok"
    return s


def eh_email(s):
    return bool(re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", s or ""))


def limpa_email(s):
    """Campo "Email do convidado": devolve "ok" se há e-mail ou marca; o endereço só com --com-emails."""
    s = txt(s)
    if not s:
        return ""
    if eh_email(s):
        return s if COM_EMAILS else "ok"
    return marca(s)


def data_iso(s):
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", txt(s))
    if not m:
        return None
    d, mth, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        return datetime.date(y, mth, d).isoformat()
    except ValueError:
        return None


def nome_limpo(s):
    s = re.sub(r"^\s*(Dr\.?a?|Dra\.?)\s+", "", txt(s), flags=re.I)
    return s.strip(" -–.")


def dia_do(n):
    """1º dia = 03/12/2026, 2º dia = 04/12/2026."""
    return "2026-12-%02d" % (2 + int(n))


# ------------------------------------------------------------------ Plano de ação
ws = aba("Plano de ação")
plano, comissoes = [], []
for r in range(5, ws.max_row + 1):
    com, tarefa = txt(ws.cell(r, 1).value), txt(ws.cell(r, 2).value)
    if not tarefa:
        continue
    if com not in comissoes:
        comissoes.append(com)
    prazo = txt(ws.cell(r, 4).value)
    plano.append({
        "id": "p%02d" % r,
        "comissao": com,
        "tarefa": tarefa,
        "responsavel": txt(ws.cell(r, 3).value),
        "prazo": prazo,
        "prazoISO": data_iso(prazo),
        "status": txt(ws.cell(r, 5).value) or "Não iniciado",
        "obs": txt(ws.cell(r, 6).value),
    })

# ------------------------------------------------------------------ Tema e palestrante
ws = aba("Tema e palestrante")
convites, mesas, eixos = [], [], []
secao = "eixos"
dia_mesa = None
for r in range(5, ws.max_row + 1):
    a = txt(ws.cell(r, 1).value)
    if not a and not txt(ws.cell(r, 2).value) and not txt(ws.cell(r, 4).value):
        continue
    if re.match(r"^Mesa Redonda", a, re.I):
        secao = "mesas"
        continue
    m = re.match(r"^(\d)º\s*DIA", a, re.I)
    if m:
        dia_mesa = dia_do(m.group(1))
        continue
    nomes = itens_numerados(ws.cell(r, 4).value)
    whats = itens_numerados(ws.cell(r, 5).value)
    mails = itens_numerados(ws.cell(r, 6).value)
    chaves = [k for k in nomes if k != "mediador"]
    um = len(chaves) == 1
    pessoas = []
    for k in sorted(chaves, key=int):
        nome = nome_limpo(nomes[k])
        if not nome:
            continue
        pessoas.append({
            "nome": nome,
            "whats": marca(whats.get(k, whats.get("1", "") if um else "")),
            "email": limpa_email(mails.get(k, mails.get("1", "") if um else "")),
        })
    if secao == "eixos":
        eixo = a
        tema = txt(ws.cell(r, 2).value)
        if not tema and not pessoas:
            continue
        if eixo and eixo not in eixos:
            eixos.append(eixo)
        convites.append({
            "id": "c%02d" % r,
            "eixo": eixo,
            "tema": txt(ws.cell(r, 2).value),
            "perfil": txt(ws.cell(r, 3).value),
            "pessoas": pessoas,
            "confirmado": txt(ws.cell(r, 8).value),
            "mediador": nome_limpo(nomes.get("mediador", "")),
        })
    else:
        if not a:
            continue
        mesas.append({
            "id": "m%02d" % r,
            "dia": dia_mesa,
            "titulo": a,
            "subtemas": linhas(ws.cell(r, 2).value),
            "perfil": txt(ws.cell(r, 3).value),
            "pessoas": pessoas,
            "mediador": nome_limpo(nomes.get("mediador", "") or txt(ws.cell(r, 9).value)),
            "confirmado": txt(ws.cell(r, 8).value),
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
    return t.strip(" -–:\"”“.")


def local_limpo(local):
    local = re.sub(r"\s+", " ", local).strip()
    b = local.lower()
    if b in ("auditorio", "auditório"):
        return "Auditório"
    if b == "sala":
        return "Sala"
    if b.startswith("sala de simula"):
        return "Sala de Simulação (sala 2)"
    m = re.match(r"^sala (\d)$", b)
    if m:
        return "Sala " + m.group(1)
    return local


programacao, dia = [], None
for r in range(2, ws.max_row + 1):
    a = txt(ws.cell(r, 1).value)
    if not a:
        continue
    m = re.search(r"(\d)º\s*DIA", a, re.I)
    if m and not RE_HORA.match(a):
        dia = dia_do(m.group(1))
        continue
    m = RE_HORA.match(a)
    if not m or dia is None:
        continue
    hora = "%02d:%s" % (int(m.group(1)), m.group(2) or "00")
    resto = " ".join(linhas(m.group(3)))
    tipo = tipo_de(resto)
    nomes = itens_numerados(ws.cell(r, 2).value)
    mail = itens_numerados(ws.cell(r, 3).value)
    bio_env = itens_numerados(ws.cell(r, 4).value)
    bio_rec = itens_numerados(ws.cell(r, 5).value)
    pessoas = []
    chaves = [k for k in nomes if k != "mediador"]
    um = len(chaves) == 1
    for k in sorted(chaves, key=int):
        nome = nome_limpo(nomes[k])
        if not nome:
            continue
        pessoas.append({
            "nome": nome, "papel": "palestrante",
            "email": marca(mail.get(k, mail.get("1", "") if um else "")),
            "bioEnviado": marca(bio_env.get(k, bio_env.get("1", "") if um else "")),
            "bioRecebido": marca(bio_rec.get(k, bio_rec.get("1", "") if um else "")),
        })
    if nomes.get("mediador"):
        pessoas.append({
            "nome": nome_limpo(nomes["mediador"]), "papel": "mediador",
            "email": marca(mail.get("mediador", "")),
            "bioEnviado": marca(bio_env.get("mediador", "")),
            "bioRecebido": marca(bio_rec.get("mediador", "")),
        })
    local = txt(ws.cell(r, 6).value)
    local5 = txt(ws5.cell(r, 3).value) if ws5 else ""
    if local5 and (not local or local.lower().strip() in ("sala", "auditorio", "auditório")):
        local = local5
    local = local_limpo(local)
    nota = ""
    if ws5:
        alt = [nome_limpo(v) for k, v in itens_numerados(ws5.cell(r, 2).value).items() if k != "mediador" and nome_limpo(v)]
        cur = [p["nome"] for p in pessoas if p["papel"] == "palestrante"]
        if alt and not mesmas_pessoas(alt, cur):
            nota = "A aba Página5 lista outros nomes: " + ", ".join(alt) + "."
    programacao.append({
        "id": "a%02d" % r,
        "dia": dia,
        "hora": hora,
        "tipo": tipo,
        "titulo": titulo_limpo(resto),
        "local": local,
        "pessoas": pessoas,
        "nota": nota,
    })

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
    equipe = [e.strip() for e in re.split(r"\s*\+\s*", txt(ws.cell(r, 3).value)) if e.strip()]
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
    autores = linhas(ws.cell(r, 2).value)
    d = ws.cell(r, 4).value
    if isinstance(d, datetime.datetime):
        dia_apr = d.date().isoformat()
    elif isinstance(d, datetime.date):
        dia_apr = d.isoformat()
    else:
        dia_apr = data_iso(d)
    email = txt(ws.cell(r, 5).value)
    trabalhos.append({
        "id": "t%02d" % r,
        "titulo": titulo,
        "autores": autores,
        "tipo": txt(ws.cell(r, 3).value) or "",
        "dia": dia_apr,
        "email": email if COM_EMAILS else ("ok" if email else ""),
        "cobrancaPoster": marca(ws.cell(r, 6).value),
        "posterRecebido": marca(ws.cell(r, 7).value),
    })

# ------------------------------------------------------------------ Apresentações das palestras
ws = aba("Apresentação  Palestras")
apresentacoes = []
for r in range(3, ws.max_row + 1):
    titulo = " ".join(linhas(ws.cell(r, 1).value))
    if not titulo or re.match(r"^Sala de simula", titulo, re.I) or re.match(r"^\d{2} de ", titulo, re.I) or RE_HORA.match(titulo):
        continue
    nomes = itens_numerados(ws.cell(r, 2).value)
    em = itens_numerados(ws.cell(r, 3).value)
    wa = itens_numerados(ws.cell(r, 4).value)
    rec = itens_numerados(ws.cell(r, 5).value)
    pessoas = []
    chaves = [k for k in nomes if k != "mediador"]
    um = len(chaves) == 1
    for k in sorted(chaves, key=int):
        nome = nome_limpo(nomes[k])
        if not nome:
            continue
        pessoas.append({
            "nome": nome,
            "pedidoEmail": marca(em.get(k, em.get("1", "") if um else "")),
            "pedidoWhats": marca(wa.get(k, wa.get("1", "") if um else "")),
            "recebida": marca(rec.get(k, rec.get("1", "") if um else "")),
        })
    apresentacoes.append({"id": "s%02d" % r, "titulo": titulo, "pessoas": pessoas})

dados = {
    "geradoEm": datetime.datetime.now().strftime("%d/%m/%Y %H:%M"),
    "planilha": os.path.basename(ARQ),
    "comEmails": COM_EMAILS,
    "evento": {
        "nome": "1º Simpósio de Urgência e Emergência",
        "orgao": "SMS-Rio · SUBHUE",
        "dias": ["2026-12-03", "2026-12-04"],
        "local": "UNIGRANRIO · Campus Barra da Tijuca",
        "site": "https://diid.subhue.org/static-html/congresso-sue/",
    },
    "comissoes": comissoes,
    "eixos": eixos,
    "plano": plano,
    "convites": convites,
    "mesas": mesas,
    "programacao": programacao,
    "escala": escala,
    "trabalhos": trabalhos,
    "apresentacoes": apresentacoes,
}

os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
with open(SAIDA, "w", encoding="utf-8") as f:
    f.write('/* Gerado por tools/importar_planilha.py a partir de "%s" em %s. Não edite à mão. */\n' % (dados["planilha"], dados["geradoEm"]))
    f.write("window.DADOS = ")
    json.dump(dados, f, ensure_ascii=False, indent=1)
    f.write(";\n")

print("dados.js gerado:", SAIDA)
print(" plano:", len(plano), "| convites:", len(convites), "| mesas:", len(mesas), "| programação:", len(programacao),
      "| escala:", len(escala), "| trabalhos:", len(trabalhos), "| apresentações:", len(apresentacoes),
      "| e-mails:", "incluídos" if COM_EMAILS else "omitidos")
