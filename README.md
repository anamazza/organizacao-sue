# Organização · 1º Simpósio de Urgência e Emergência

App da **comissão organizadora** do 1º Simpósio de Urgência e Emergência (SMS-Rio / SUBHUE,
3 e 4 de dezembro de 2026, UNIGRANRIO Barra da Tijuca). Mostra, em cada etapa, o que já foi
feito e o que falta, a partir da planilha "plano de ação.xlsx" da organização:

| Aba do app | O que mostra | Aba da planilha |
|---|---|---|
| **Hoje** | dias para o evento, números gerais, pendências prioritárias, escala do dia, "agora e a seguir" nos dias do evento | todas |
| **Programação** | atividades por dia e local, com e-mail enviado, formulário de bio enviado/recebido por palestrante, e marcações do dia (chegou, apresentação carregada) | Cronograma + Página5 |
| **Plano** | tarefas por comissão, responsável, prazo (vencido / em N dias) e status | Plano de ação |
| **Palestrantes** | convites por eixo (WhatsApp / e-mail / confirmado), composição das mesas-redondas e recebimento dos arquivos das palestras | Tema e palestrante + Apresentação Palestras |
| **Trabalhos** | trabalhos e relatos de caso aprovados, dia de apresentação, cobrança e recebimento do pôster | Trabalhos Relato de caso aprov |
| **Escala** | credenciamento, direcionamento e apoio técnico por turno | Escala |

É um PWA, como o Rota: abre no navegador e pode ser instalado na tela inicial do celular
(Android: "Instalar" / "Adicionar à tela inicial"; iPhone: Compartilhar → "Adicionar à Tela de
Início"). Depois de instalado funciona sem internet.

O que cada pessoa marca no app (status de tarefa, "feito" nas checagens) fica **só no aparelho
dela** e serve de checklist pessoal e para montar a lista de pendências (botão de compartilhar
no topo, que abre o WhatsApp ou copia o texto). **A planilha continua sendo a versão oficial.**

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
| `planilha/` | cópia local da planilha; fica fora do repositório (`.gitignore`) porque tem e-mails |

## Atualizar os dados a partir da planilha

1. Baixe a planilha do Drive como `.xlsx` e salve em `planilha/plano de acao.xlsx`
   (a planilha é um arquivo Excel no Drive: *Arquivo → Fazer download → Microsoft Excel*).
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

### E-mails

O repositório é público, então os **e-mails dos convidados e autores não entram** em
`data/dados.js`: o app só mostra se o e-mail já foi enviado. Para gerar uma versão com os
e-mails (só para uso num repositório privado ou numa cópia local), rode o importador com
`--com-emails`.

### Como o importador lê a planilha

- Células com vários nomes no formato `1- Fulano // 2- Beltrana // Mediador (a): Ciclana`
  viram uma lista de pessoas, cada uma com as marcações da coluna correspondente
  (`1- ok // 2- ok`). Linhas sem número também contam como uma pessoa por linha.
- `ok`, `sim`, `s`, `feito` valem como feito; vazio é pendente; qualquer outro texto
  (`video?`, `Checar`) aparece como alerta com o texto.
- Os locais das atividades vêm da aba *Cronograma*; quando ela diz só "Sala" ou está vazia,
  entra o local da aba *Página5*. Se as duas abas listam palestrantes diferentes para a mesma
  atividade, o app mostra uma nota.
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

QR code do endereço, para mandar no grupo da comissão: `qr-org-sue.png` (gerado com a biblioteca `qrcode`).

## Identidade visual

Mesma linguagem do site oficial (<https://diid.subhue.org/static-html/congresso-sue/>): paleta do
logo (vermelho `#880A12` → ardósia `#404058` → azul `#0078A0`), topo escuro com fio em gradiente,
Montserrat nos títulos e Source Sans 3 no texto (as fontes vêm do Google Fonts; sem internet, o
app usa as fontes do sistema).
