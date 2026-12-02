/* =====================================================================
   Guia da comissão · 1º Simpósio de Urgência e Emergência
   ---------------------------------------------------------------------
   Orientação durante o evento: onde é cada atividade, quem está no palco,
   quem está em cada posto da equipe. Os dados vêm de data/dados.js, gerado
   pela planilha da organização (tools/importar_planilha.py).
   ===================================================================== */
"use strict";

var APP_VER = "02/12/2026 · 4";
var D = window.DADOS || {};
var DIAS = (D.evento && D.evento.dias) || ["2026-12-03", "2026-12-04"];
var LOCAIS = D.locais || [];
var PROG = (D.programacao || []).slice().sort(function (a, b) { return a.dia === b.dia ? minutos(a.hora) - minutos(b.hora) : (a.dia < b.dia ? -1 : 1); });
var TIPO = { mesa: "Mesa-redonda", palestra: "Palestra", oficina: "Oficina prática", trabalhos: "Trabalhos", atividade: "Atividade" };
var TIPO_PLURAL = { mesa: "Mesas-redondas", palestra: "Palestras", oficina: "Oficinas práticas", trabalhos: "Trabalhos" };
var DURACAO = { mesa: 120, palestra: 30, oficina: 90, trabalhos: 120, atividade: 60 }; // minutos, estimativa para "agora"

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function pad(n) { return (n < 10 ? "0" : "") + n; }

/* ---------------------------------------------------------------- preferências (só a tela e os filtros) */
var ui = {};
try { ui = JSON.parse(localStorage.getItem("guia-sue-ui")) || {}; } catch (e) {}
function save() { try { localStorage.setItem("guia-sue-ui", JSON.stringify(ui)); } catch (e) {} }

/* ---------------------------------------------------------------- datas e horas */
function hoje() { return new Date(); }
function isoDe(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function dataDe(iso) { return new Date(iso + "T00:00:00"); }
function diasAte(iso) { var h = hoje(); h.setHours(0, 0, 0, 0); return Math.round((dataDe(iso) - h) / 86400000); }
function nomeDia(iso, longo) {
  var s = dataDe(iso).toLocaleDateString("pt-BR", longo ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function ddmm(iso) { return iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : ""; }
function minutos(hhmm) { var p = hhmm.split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
function agoraMin() { var h = hoje(); return h.getHours() * 60 + h.getMinutes(); }
function diaDoEvento() { var h = isoDe(hoje()); return DIAS.indexOf(h) >= 0 ? h : null; }
function numDia(iso) { return DIAS.indexOf(iso) + 1; }

/* ---------------------------------------------------------------- navegação */
var TELAS = ["hoje", "prog", "locais", "pal", "trab", "esc"];
var tela = TELAS.indexOf(ui.tela) >= 0 ? ui.tela : "hoje";
function go(s) {
  tela = s; ui.tela = s; save();
  TELAS.forEach(function (t) { $("scr-" + t).classList.toggle("on", t === s); });
  document.querySelectorAll("nav.tab button").forEach(function (b) { b.classList.toggle("on", b.dataset.s === s); });
  window.scrollTo(0, 0);
  render();
}
document.querySelectorAll("nav.tab button").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.s); }); });
function ligarGo(el) { el.querySelectorAll("[data-go]").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.go); }); }); }

var toastT;
function toast(msg) {
  var t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 3000);
}

/* ---------------------------------------------------------------- pedaços de HTML */
var PDF = "Programacao-1-Simposio-UE.pdf";
function btnPdf() {
  return '<button class="btn" type="button" data-pdf><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/></svg>Baixar programação em PDF</button>';
}
/* Busca o PDF (já guardado no aparelho pelo service worker) e abre a folha de compartilhar/salvar do
   celular; no computador, baixa o arquivo. Só se nada disso der certo abre o PDF numa aba. */
function baixarPdf() {
  toast("Preparando o PDF…");
  fetch(PDF).then(function (r) {
    if (!r.ok) throw new Error("http " + r.status);
    return r.blob();
  }).then(function (blob) {
    var arquivo = null;
    try { arquivo = new File([blob], PDF, { type: "application/pdf" }); } catch (e) {}
    if (arquivo && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      return navigator.share({ files: [arquivo], title: "Programação · 1º Simpósio de Urgência e Emergência" }).catch(function (e) {
        if (e && e.name === "AbortError") return; // a pessoa fechou a folha de compartilhar
        salvarBlob(blob);
      });
    }
    salvarBlob(blob);
  }).catch(function () {
    window.open(PDF, "_blank", "noopener");
  });
}
function salvarBlob(blob) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url; a.download = PDF; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  toast("PDF salvo na pasta de downloads.");
}
function ligarPdf(el) { el.querySelectorAll("[data-pdf]").forEach(function (b) { b.addEventListener("click", baixarPdf); }); }
function iconeLocal() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>'; }
function tagTipo(a) { return a.tipo === "atividade" ? "" : '<span class="tag ' + a.tipo + '">' + (TIPO[a.tipo] || a.tipo) + '</span>'; }
function fimDe(a) { return a.fim ? minutos(a.fim) : minutos(a.hora) + (DURACAO[a.tipo] || 60); }
function chipLocal(a) { return a.local ? '<span class="local">' + iconeLocal() + esc(a.local) + '</span>' : ""; }
function palco(a, compacto) {
  if (!a.pessoas.length) return a.tipo === "atividade" ? "" : '<p class="mut"><i>Palestrante a confirmar</i></p>';
  if (compacto) {
    return '<div class="quem">' + a.pessoas.map(function (p) { return '<span' + (p.papel === "mediador" ? ' class="med"' : "") + '>' + esc(p.nome) + (p.papel === "mediador" ? " (mediação)" : "") + '</span>'; }).join('<span class="sep">·</span>') + '</div>';
  }
  return '<ul class="palco">' + a.pessoas.map(function (p) {
    return '<li><span class="ponto ' + (p.papel === "mediador" ? "med" : "") + '"></span><span class="nome">' + esc(p.nome) + '</span>' + (p.papel === "mediador" ? '<span class="papel">Mediação</span>' : "") + '</li>';
  }).join("") + '</ul>';
}
function cartaoAtividade(a, estado) {
  var h = '<article class="ativ ' + (estado || "") + '" id="' + a.id + '">';
  h += '<div class="h num">' + a.hora + (estado === "agora-sim" ? '<small>agora</small>' : "") + '</div><div>';
  h += '<div class="cab">' + tagTipo(a) + chipLocal(a) + '</div>';
  h += '<h3>' + esc(a.titulo) + '</h3>';
  if (a.tipo === "trabalhos") {
    if (!a.local) h += '<p class="mut" style="margin:0 0 4px"><i>Local a confirmar</i></p>';
    h += '<p class="rotulo">Trabalhos apresentados</p><ol class="falas">' + a.subtemas.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>';
    if (a.pessoas.length) h += '<p class="rotulo">Apresentam</p>' + palco(a, true);
  } else {
    if (a.pessoas.length || a.tipo !== "atividade") h += '<p class="rotulo">No palco</p>' + palco(a);
    if (a.subtemas.length) h += '<p class="rotulo">Falas da mesa</p><ol class="falas">' + a.subtemas.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ol>';
  }
  if (a.nota) h += '<div class="nota">' + esc(a.nota) + '</div>';
  h += '</div></article>';
  return h;
}
function seletorDias(atual, attr) {
  return '<div class="dias">' + DIAS.map(function (d, i) { return '<button class="' + (d === atual ? "on" : "") + '" data-' + attr + '="' + d + '"><b>' + (i + 1) + 'º dia · ' + ddmm(d) + '</b><small>' + esc(nomeDia(d)) + '</small></button>'; }).join("") + '</div>';
}

/* "agora" e "a seguir" de uma lista de atividades do mesmo dia (ordenada) */
function situacao(lista, agora) {
  var emCurso = [], proximas = [];
  lista.forEach(function (a) {
    var m = minutos(a.hora), fim = fimDe(a);
    if (m <= agora && agora < fim) emCurso.push(a);
    else if (m > agora) proximas.push(a);
  });
  return { emCurso: emCurso, proximas: proximas };
}
function turnoAtual() { return agoraMin() < 13 * 60 ? "manha" : "tarde"; }
function turnoDe(e) { return /^0?[89]|^1[0-2]/.test(e.turno) ? "manha" : "tarde"; }

/* ---------------------------------------------------------------- HOJE */
var deferredInstall = null;
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; if (tela === "hoje") render(); });

function renderHoje() {
  var el = $("scr-hoje");
  var dEvento = diaDoEvento(), faltam = diasAte(DIAS[0]);
  var h = '<div class="hero">';
  if (dEvento) {
    h += '<p class="eyebrow">É hoje</p><div class="dias-n">' + numDia(dEvento) + 'º dia</div><div class="lbl">' + esc(nomeDia(dEvento, true)) + ' · ' + esc(D.evento.local) + '</div>';
  } else if (faltam > 0) {
    h += '<div class="dias-n num">' + faltam + '</div><div class="lbl">' + (faltam === 1 ? "dia" : "dias") + ' para o simpósio · 3 e 4 de dezembro · ' + esc(D.evento.local) + '</div>';
  } else {
    h += '<p class="eyebrow">Simpósio realizado</p><div class="dias-n">✓</div><div class="lbl">3 e 4 de dezembro de 2026 · ' + esc(D.evento.local) + '</div>';
  }
  h += '<div class="evento">' + esc(D.evento.nome) + ' <span class="mut">· ' + esc(D.evento.orgao) + '</span></div>';
  h += '</div><div class="ecg" aria-hidden="true"></div>';

  var diaRef = DIAS.indexOf(ui.diaH) >= 0 ? ui.diaH : (dEvento || (faltam > 0 ? DIAS[0] : DIAS[DIAS.length - 1]));
  var doDia = PROG.filter(function (a) { return a.dia === diaRef; });
  h += seletorDias(diaRef, "diah");

  if (dEvento && diaRef === dEvento) {
    // Agora, por local
    var agora = agoraMin();
    h += '<div class="card agora"><p class="eyebrow">Agora · ' + pad(hoje().getHours()) + ':' + pad(hoje().getMinutes()) + '</p>';
    var algo = false;
    LOCAIS.forEach(function (l) {
      var s = situacao(doDia.filter(function (a) { return a.local === l; }), agora);
      if (!s.emCurso.length && !s.proximas.length) return;
      algo = true;
      h += '<div class="loc-bloco"><div class="loc-nome">' + iconeLocal() + esc(l) + '</div>';
      s.emCurso.forEach(function (a) { h += '<div class="loc-item em-curso"><b class="num">' + a.hora + '</b> ' + tagTipo(a) + ' <span class="t">' + esc(a.titulo) + '</span>' + palco(a, true) + '</div>'; });
      if (s.proximas.length) { var p = s.proximas[0]; h += '<div class="loc-item"><b class="num">' + p.hora + '</b> <span class="mut">a seguir</span> <span class="t">' + esc(p.titulo) + '</span>' + palco(p, true) + '</div>'; }
      h += '</div>';
    });
    if (!algo) h += '<p class="mut">Programação do dia encerrada.</p>';
    h += '<div class="flex" style="margin-top:10px"><button class="btn sm" data-go="prog">Programação completa</button><button class="btn sm" data-go="locais">Por local</button></div></div>';

    // Quem está nos postos neste turno
    var turno = turnoAtual();
    var postos = (D.escala || []).filter(function (e) { return e.dia === dEvento && turnoDe(e) === turno; });
    if (postos.length) {
      h += '<div class="card"><p class="eyebrow">Equipe nos postos · ' + (turno === "manha" ? "manhã" : "tarde") + '</p>';
      postos.forEach(function (e) { h += '<div class="turno"><div class="q"><b>' + esc(e.area) + '</b>' + esc(e.turno) + '</div>' + equipeHtml(e.equipe) + '</div>'; });
      h += '<div class="flex" style="margin-top:8px"><button class="btn sm" data-go="esc">Escala completa</button></div></div>';
    }
  } else {
    // Visão geral do dia de referência
    h += '<div class="card card--faixa"><p class="eyebrow">' + numDia(diaRef) + 'º dia · ' + esc(nomeDia(diaRef, true)) + '</p>';
    if (doDia.length) {
      var primeira = doDia[0], ultima = doDia[doDia.length - 1];
      h += '<p class="mut" style="margin:0 0 8px">' + doDia.length + ' atividades, das ' + primeira.hora + ' às ' + ultima.hora + ', em ' + LOCAIS.filter(function (l) { return doDia.some(function (a) { return a.local === l; }); }).length + ' locais.</p>';
      LOCAIS.forEach(function (l) {
        var lst = doDia.filter(function (a) { return a.local === l; });
        if (!lst.length) return;
        h += '<div class="loc-bloco"><div class="loc-nome">' + iconeLocal() + esc(l) + ' <span class="mut">· ' + lst.length + (lst.length === 1 ? " atividade" : " atividades") + ', ' + lst[0].hora + ' às ' + lst[lst.length - 1].hora + '</span></div>';
        h += '<div class="loc-item"><b class="num">' + lst[0].hora + '</b> ' + tagTipo(lst[0]) + ' <span class="t">' + esc(lst[0].titulo) + '</span>' + palco(lst[0], true) + '</div></div>';
      });
    }
    h += '<div class="flex" style="margin-top:10px"><button class="btn sm" data-go="prog">Programação completa</button><button class="btn sm" data-go="locais">Por local</button></div></div>';
    var escDia = (D.escala || []).filter(function (e) { return e.dia === diaRef; });
    if (escDia.length) {
      h += '<div class="card"><p class="eyebrow">Escala · ' + esc(nomeDia(diaRef)) + '</p>';
      escDia.forEach(function (e) { h += '<div class="turno"><div class="q"><b>' + esc(e.area) + '</b>' + esc(e.turno) + '</div>' + equipeHtml(e.equipe) + '</div>'; });
      h += '</div>';
    }
  }

  h += '<div class="acoes">' + btnPdf() + '<a class="btn" href="' + esc(D.evento.site) + '" target="_blank" rel="noopener">Site do simpósio</a>';
  if (deferredInstall) h += '<button class="btn p" id="btnInstall">Instalar no celular</button>';
  h += '</div>';
  var iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  if (iOS) h += '<div class="aviso info">Para instalar no iPhone: toque em <b>Compartilhar</b> (ícone com a seta) e depois em <b>Adicionar à Tela de Início</b>.</div>';
  h += '<p class="rodape">Programação conforme ' + (D.fonteProgramacao && /\.docx$/i.test(D.fonteProgramacao) ? 'o documento "Programação simpósio"' : 'a planilha') + ' da organização, importada em ' + esc(D.geradoEm) + '. Horários e salas podem mudar: na dúvida, confirme com a coordenação.<br>Guia versão ' + APP_VER + '.</p>';
  el.innerHTML = h;
  ligarGo(el);
  ligarPdf(el);
  el.querySelectorAll("[data-diah]").forEach(function (b) { b.addEventListener("click", function () { ui.diaH = b.dataset.diah; save(); render(); }); });
  var bi = $("btnInstall"); if (bi) bi.addEventListener("click", function () { deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; render(); }); });
}
function equipeHtml(equipe) {
  return '<div class="equipe">' + equipe.map(function (n) {
    var sub = /\(SUBHUE\)/i.test(n);
    return '<span class="' + (sub ? "subhue" : "") + '" title="' + (sub ? "SUBHUE" : "") + '">' + esc(n.replace(/\s*\(SUBHUE\)/i, "")) + '</span>';
  }).join("") + '</div>';
}

/* ---------------------------------------------------------------- PROGRAMAÇÃO */
function renderProg() {
  var el = $("scr-prog");
  var dEvento = diaDoEvento();
  var dia = DIAS.indexOf(ui.dia) >= 0 ? ui.dia : (dEvento || DIAS[0]);
  var fLocal = ui.local || "", fTipo = ui.tipo || "";
  var lista = PROG.filter(function (a) { return a.dia === dia && (!fLocal || a.local === fLocal) && (!fTipo || a.tipo === fTipo); });
  var agora = dEvento === dia ? agoraMin() : null;
  var h = '<h2>Programação</h2><p class="sub">Hora, local e quem está no palco em cada atividade.</p>';
  h += '<div class="acoes" style="margin-top:0">' + btnPdf() + '</div>';
  h += seletorDias(dia, "dia");
  h += '<div class="chips"><button class="chip ' + (!fLocal ? "on" : "") + '" data-local="">Todos os locais</button>' + LOCAIS.map(function (l) { return '<button class="chip ' + (fLocal === l ? "on" : "") + '" data-local="' + esc(l) + '">' + esc(l) + '</button>'; }).join("") + '</div>';
  h += '<div class="chips"><button class="chip ' + (!fTipo ? "on" : "") + '" data-tipo="">Tudo</button>' + ["mesa", "palestra", "oficina", "trabalhos"].map(function (t) { return '<button class="chip ' + (fTipo === t ? "on" : "") + '" data-tipo="' + t + '">' + TIPO_PLURAL[t] + '</button>'; }).join("") + '</div>';
  if (!lista.length) h += '<p class="mut">Nenhuma atividade com esse filtro.</p>';
  var sit = agora !== null ? situacao(lista, agora) : null;
  lista.forEach(function (a) {
    var estado = "";
    if (sit) {
      if (sit.emCurso.indexOf(a) >= 0) estado = "agora-sim";
      else if (fimDe(a) <= agora) estado = "pass";
    }
    h += cartaoAtividade(a, estado);
  });
  el.innerHTML = h;
  ligarPdf(el);
  el.querySelectorAll("[data-dia]").forEach(function (b) { b.addEventListener("click", function () { ui.dia = b.dataset.dia; save(); render(); }); });
  el.querySelectorAll("[data-local]").forEach(function (b) { b.addEventListener("click", function () { ui.local = b.dataset.local; save(); render(); }); });
  el.querySelectorAll("[data-tipo]").forEach(function (b) { b.addEventListener("click", function () { ui.tipo = b.dataset.tipo; save(); render(); }); });
}

/* ---------------------------------------------------------------- LOCAIS */
function renderLocais() {
  var el = $("scr-locais");
  var dEvento = diaDoEvento();
  var dia = DIAS.indexOf(ui.diaL) >= 0 ? ui.diaL : (dEvento || DIAS[0]);
  var agora = dEvento === dia ? agoraMin() : null;
  var h = '<h2>Por local</h2><p class="sub">A sequência de cada sala no dia, para quem está de apoio no local.</p>';
  h += seletorDias(dia, "dial");
  LOCAIS.forEach(function (l) {
    var lst = PROG.filter(function (a) { return a.dia === dia && a.local === l; });
    if (!lst.length) return;
    var sit = agora !== null ? situacao(lst, agora) : null;
    h += '<div class="card local-card"><h3>' + iconeLocal() + esc(l) + ' <span class="mut">· ' + lst[0].hora + ' às ' + lst[lst.length - 1].hora + '</span></h3>';
    lst.forEach(function (a) {
      var cls = sit ? (sit.emCurso.indexOf(a) >= 0 ? " em-curso" : (fimDe(a) <= agora ? " pass" : "")) : "";
      h += '<div class="loc-item' + cls + '"><b class="num">' + a.hora + '</b> ' + tagTipo(a) + ' <span class="t">' + esc(a.titulo) + '</span>' + palco(a, true) + '</div>';
    });
    h += '</div>';
  });
  var semLocal = PROG.filter(function (a) { return a.dia === dia && !a.local; });
  if (semLocal.length) {
    h += '<div class="card local-card"><h3>Local a confirmar</h3>';
    semLocal.forEach(function (a) { h += '<div class="loc-item"><b class="num">' + a.hora + '</b> ' + tagTipo(a) + ' <span class="t">' + esc(a.titulo) + '</span>' + palco(a, true) + '</div>'; });
    h += '</div>';
  }
  el.innerHTML = h;
  el.querySelectorAll("[data-dial]").forEach(function (b) { b.addEventListener("click", function () { ui.diaL = b.dataset.dial; save(); render(); }); });
}

/* ---------------------------------------------------------------- PALESTRANTES */
function semAcento(s) { return s.normalize ? s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase() : s.toLowerCase(); }
function renderPal() {
  var el = $("scr-pal");
  var q = semAcento(ui.qPal || "").trim();
  var fDia = DIAS.indexOf(ui.diaP) >= 0 ? ui.diaP : "";
  var mapa = {};
  PROG.forEach(function (a) {
    if (fDia && a.dia !== fDia) return;
    a.pessoas.forEach(function (p) {
      var k = p.nome;
      (mapa[k] = mapa[k] || { nome: p.nome, itens: [] }).itens.push({ a: a, papel: p.papel });
    });
  });
  var nomes = Object.keys(mapa).sort(function (a, b) { return semAcento(a).localeCompare(semAcento(b)); });
  if (q) nomes = nomes.filter(function (n) { return semAcento(n).indexOf(q) >= 0 || mapa[n].itens.some(function (it) { return semAcento(it.a.titulo).indexOf(q) >= 0; }); });
  var h = '<h2>Palestrantes</h2><p class="sub">Quem fala quando e onde. Busque pelo nome ou pelo tema.</p>';
  h += '<input class="busca" id="qPal" type="search" placeholder="Buscar nome ou tema…" value="' + esc(ui.qPal || "") + '" aria-label="Buscar palestrante">';
  h += '<div class="chips"><button class="chip ' + (!fDia ? "on" : "") + '" data-diap="">Os dois dias</button>' + DIAS.map(function (d, i) { return '<button class="chip ' + (fDia === d ? "on" : "") + '" data-diap="' + d + '">' + (i + 1) + 'º dia · ' + ddmm(d) + '</button>'; }).join("") + '</div>';
  h += '<p class="mut" style="margin:-2px 0 10px">' + nomes.length + (nomes.length === 1 ? " pessoa" : " pessoas") + '</p>';
  var letra = "";
  nomes.forEach(function (n) {
    var L = semAcento(n).charAt(0).toUpperCase();
    if (L !== letra && !q) { letra = L; h += '<div class="cgroup">' + L + '</div>'; }
    h += '<div class="item pessoa"><h3>' + esc(n) + '</h3>';
    mapa[n].itens.sort(function (x, y) { return x.a.dia === y.a.dia ? minutos(x.a.hora) - minutos(y.a.hora) : (x.a.dia < y.a.dia ? -1 : 1); }).forEach(function (it) {
      h += '<div class="loc-item"><b class="num">' + ddmm(it.a.dia) + ' ' + it.a.hora + '</b> ' + tagTipo(it.a) + (it.papel === "mediador" ? '<span class="tag med">Mediação</span>' : "") + ' <span class="t">' + esc(it.a.titulo) + '</span>' + chipLocal(it.a) + '</div>';
    });
    h += '</div>';
  });
  if (!nomes.length) h += '<p class="mut">Ninguém encontrado com esse texto.</p>';
  el.innerHTML = h;
  el.querySelectorAll("[data-diap]").forEach(function (b) { b.addEventListener("click", function () { ui.diaP = b.dataset.diap; save(); render(); }); });
  var inp = $("qPal");
  inp.addEventListener("input", function () {
    ui.qPal = inp.value; save();
    var pos = inp.selectionStart; render();
    var n = $("qPal"); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {}
  });
}

/* ---------------------------------------------------------------- TRABALHOS */
function renderTrab() {
  var el = $("scr-trab");
  var T = D.trabalhos || [];
  var h = '<h2>Trabalhos aprovados</h2><p class="sub">Trabalhos e relatos de caso aprovados, com o dia e a hora da apresentação de cada um.</p>';
  var grupos = [];
  T.forEach(function (t) {
    var k = t.dia ? t.dia + "|" + (t.hora || "") : "";
    var g = grupos.filter(function (x) { return x.k === k; })[0];
    if (!g) {
      g = { k: k, dia: t.dia, hora: t.hora, itens: [] };
      grupos.push(g);
    }
    g.itens.push(t);
  });
  grupos.sort(function (a, b) { return a.k === b.k ? 0 : (!a.k ? 1 : (!b.k ? -1 : (a.k < b.k ? -1 : 1))); });
  grupos.forEach(function (g) {
    var rot = g.dia ? (numDia(g.dia) + "º dia · " + nomeDia(g.dia) + (g.hora ? " · " + g.hora.replace(":00", "h").replace(":", "h") : "")) : "Data a definir";
    h += '<div class="cgroup">' + esc(rot) + '<span class="n">' + g.itens.length + '</span></div>';
    g.itens.forEach(function (t) {
      h += '<div class="item">' + (t.tipo ? '<span class="tag">' + esc(t.tipo) + '</span>' : "") + '<h3>' + esc(t.titulo) + '</h3>' +
        '<div class="autores">' + (t.autores.length ? esc(t.autores.join(", ")) : "<i>autores a confirmar</i>") + '</div>' +
        (t.nota ? '<div class="nota">' + esc(t.nota) + '</div>' : "") + '</div>';
    });
  });
  el.innerHTML = h;
}

/* ---------------------------------------------------------------- ESCALA */
function renderEsc() {
  var el = $("scr-esc");
  var h = '<h2>Escala da equipe</h2><p class="sub">Credenciamento, direcionamento e apoio técnico por turno. Em azul, equipe da SUBHUE.</p>';
  DIAS.forEach(function (d, i) {
    var itens = (D.escala || []).filter(function (e) { return e.dia === d; });
    if (!itens.length) return;
    h += '<div class="cgroup">' + (i + 1) + 'º dia · ' + esc(nomeDia(d, true)) + '</div>';
    var areas = []; itens.forEach(function (e) { if (areas.indexOf(e.area) < 0) areas.push(e.area); });
    areas.forEach(function (ar) {
      h += '<div class="card"><h3>' + esc(ar) + '</h3>';
      itens.filter(function (e) { return e.area === ar; }).forEach(function (e) { h += '<div class="turno"><div class="q"><b>' + esc(e.turno) + '</b></div>' + equipeHtml(e.equipe) + '</div>'; });
      h += '</div>';
    });
  });
  el.innerHTML = h;
}

/* ---------------------------------------------------------------- render geral */
function render() {
  if (tela === "hoje") renderHoje();
  else if (tela === "prog") renderProg();
  else if (tela === "locais") renderLocais();
  else if (tela === "pal") renderPal();
  else if (tela === "trab") renderTrab();
  else if (tela === "esc") renderEsc();
  var dE = diaDoEvento(), f = diasAte(DIAS[0]);
  $("hdDias").textContent = dE ? numDia(dE) + "º dia" : (f > 0 ? f + (f === 1 ? " dia" : " dias") : "");
}
go(tela);
setInterval(function () { if (tela === "hoje" || tela === "prog" || tela === "locais") render(); }, 60000);

/* ---------------------------------------------------------------- PWA */
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(function (reg) {
    reg.addEventListener("updatefound", function () {
      var nw = reg.installing;
      nw && nw.addEventListener("statechange", function () {
        if (nw.state === "installed" && navigator.serviceWorker.controller) toast("Nova versão disponível: feche e abra o app de novo.");
      });
    });
  }).catch(function () {});
}
