# Guia da comissão · 1º Simpósio de Urgência e Emergência

App de **orientação da comissão organizadora durante o evento** (1º Simpósio de Urgência e
Emergência, SMS-Rio / SUBHUE, 3 e 4 de dezembro de 2026, UNIGRANRIO Barra da Tijuca): onde é
cada atividade, quem está no palco, quem está em cada posto da equipe. Os dados vêm da planilha
"plano de ação.xlsx" da organização.

| Aba do app | O que mostra | Aba da planilha |
|---|---|---|
| **Hoje** | nos dias do evento, o que está acontecendo agora e a seguir em cada local, e quem está nos postos neste turno; antes, a visão geral do 1º dia | Cronograma, Escala |
| **Programação** | atividades por dia, com hora, local, quem está no palco (palestrantes e mediação) e as falas de cada mesa-redonda; filtros por local e por tipo | Cronograma + Página5 + Tema e palestrante (mesas) |
| **Locais** | a sequência de cada sala no dia, para quem está de apoio no local | Cronograma |
| **Palestrantes** | lista alfabética com quando e onde cada pessoa fala; busca por nome ou tema | Cronograma |
| **Trabalhos** | trabalhos e relatos de caso aprovados, por dia de apresentação | Trabalhos Relato de caso aprov |
| **Escala** | credenciamento, direcionamento e apoio técnico por turno | Escala |

Controles internos da organização (convites, e-mails, bios, cobrança de pôster, plano de ação)
**não entram no app**: ficam só na planilha.

É um PWA, como o Rota: abre no navegador e pode ser instalado na tela inicial do celular
(Android: "Instalar" / "Adicionar à tela inicial"; iPhone: Compartilhar → "Adicionar à Tela de
Início"). Depois de instalado funciona sem internet.

## Pastas

| Caminho | O que é |
|---|---|
| `index.html`, `styles.css`, `app.js` | o aplicativo (HTML, CSS e JavaScript puros, sem dependências) |
| `data/dados.js` | os dados, gerados a partir da planilha (não editar à mão) |
| `manifest.json`, `sw.js`, `icons/` | instalação como app e uso offline |
| `assets/` | logo e traçado de ECG do simpósio (os mesmos do site oficial) |
| `tools/importar_planilha.py` | lê a planilha `.xlsx` e gera `data/dados.js` |
| `tools/build_sw.py` | regenera o `sw.js` (rodar após qualquer mudança) |
| `tools/gerar_icones.py` | regenera os ícones do app |
| `qr-org-sue.png`, `qr-instalar.png` | QR code do endereço do app e cartaz com instruções de instalação (`tools/gerar_qr.py`) |
| `Programacao-1-Simposio-UE.pdf` | programação dos dois dias em PDF (A4, vetorial), gerada por `tools/gerar_programacao_pdf.py` a partir de `data/dados.js` e impressa pelo Chrome; Credenciamento e Abertura oficial estão no próprio script (`EXTRAS`) |
| `planilha/` | cópia local da planilha; fica fora do repositório (`.gitignore`) porque tem e-mails |

## Atualizar os dados a partir da planilha e do Word

1. Baixe a planilha do Drive como `.xlsx` e salve em `planilha/plano de acao.xlsx`
   (a planilha é um arquivo Excel no Drive: *Arquivo → Fazer download → Microsoft Excel*).
   Se houver uma versão nova do Word "Programação simposio.docx" (a tabela Palestras /
   Palestrante / LOCAL), salve-a em `planilha/programacao.docx`: quando esse arquivo existe, a
   programação vem dele, e a planilha entra só com as falas das mesas, a escala e os trabalhos.
2. Na pasta do projeto, rode:

   ```powershell
   python -I -X utf8 tools/importar_planilha.py
   ```

   ```powershell
   python tools/build_sw.py
   ```

3. Em `app.js`, atualize `APP_VER` com a data.
4. `git add -A`, `git commit`, `git push`. Em cerca de um minuto o GitHub Pages republica, e quem
   já instalou o app recebe o aviso "Nova versão disponível" ao abrir.

O importador precisa do Python 3 com `openpyxl` (`pip install openpyxl`); os ícones usam `Pillow`.

### Como o importador lê a planilha

- No Word (ou na aba *Cronograma*), cada linha que começa com hora vira uma atividade. O tipo
  (mesa-redonda, palestra, oficina) vem do texto. Quando a programação vem do Word, o importador
  completa cada nome com a especialidade ou unidade que a planilha traz para a mesma atividade
  (ex.: "Rodrigo Vaz (Cirurgião Geral)"); se a planilha der complementos diferentes para a mesma
  pessoa, fica só o nome. Células com vários nomes no formato
  `1- Fulano // 2- Beltrana // Mediador (a): Ciclana` viram a lista de quem está no palco; linhas
  sem número também contam como uma pessoa por linha.
- "Especialidade - Nome" (ex.: `Cirurgião Geral - Rodrigo Vaz`) vira "Nome (Especialidade)".
- Os locais vêm da aba *Cronograma*; quando ela diz só "Sala" ou está vazia, entra o local da aba
  *Página5*. Se as duas abas listam palestrantes diferentes para a mesma atividade, o app mostra
  uma nota.
- As falas de cada mesa-redonda vêm da seção "Mesa Redonda / Auditório" da aba *Tema e
  palestrante*, casadas pelo título (ou pela ordem das mesas no dia).
- Os dias do evento são fixos em `tools/importar_planilha.py` (`dia_do`): 1º dia = 03/12,
  2º dia = 04/12.

## Rodar no computador

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Depois abra <http://localhost:8765>. O service worker só funciona em `http://localhost` ou `https://`.

## Publicação

Repositório: <https://github.com/anamazza/organizacao-sue> · App (GitHub Pages, branch `main`,
raiz): **<https://anamazza.github.io/organizacao-sue/>**

Para publicar uma nova versão basta `git push` na `main`.

## Identidade visual

Mesma linguagem do site oficial (<https://diid.subhue.org/static-html/congresso-sue/>): paleta do
logo (vermelho `#880A12` → ardósia `#404058` → azul `#0078A0`), topo escuro com fio em gradiente,
Montserrat nos títulos e Source Sans 3 no texto (as fontes vêm do Google Fonts; sem internet, o
app usa as fontes do sistema).
