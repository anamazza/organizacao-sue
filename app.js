/* =====================================================================
   Organização · 1º Simpósio de Urgência e Emergência — app da comissão
   ---------------------------------------------------------------------
   Os dados vêm de data/dados.js, gerado pela planilha "plano de ação.xlsx"
   (tools/importar_planilha.py). O que a pessoa marca no app fica só no
   aparelho dela (localStorage): serve de checklist pessoal e para montar
   a lista de pendências a compartilhar. A planilha continua sendo a fonte
   oficial.
   ===================================================================== */
"use strict";

var APP_VER = "01/12/2026";
var CONFIG = {
  planilhaUrl: "https://docs.google.com/spreadsheets/d/1Cp_3PRbHSzI3xGkzAlmGlrrsMQkdpyIP/edit",
  siteUrl: (window.DADOS && window.DADOS.evento && window.DADOS.evento.site) || "https://diid.subhue.org/static-html/congresso-sue/"
};
var D = window.DADOS || {};
var STATUS = ["Não iniciado", "Em andamento", "Concluído", "Atrasado"];
var ST_CLS = { "Não iniciado": "st-nao", "Em andamento": "st-and", "Concluído": "st-ok", "Atrasado": "st-atr" };
var DIAS = (D.evento && D.evento.dias) || ["2026-12-03", "2026-12-04"];

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function pad(n) { return (n < 10 ? "0" : "") + n; }

/* ---------------------------------------------------------------- estado local */
var st = { status: {}, checks: {}, ui: {} };
try { var salvo = JSON.parse(localStorage.getItem("org-sue-v1")); if (salvo) st = Object.assign(st, salvo); } catch (e) {}
st.status = st.status || {}; st.checks = st.checks || {}; st.ui = st.ui || {};
function save() { try { localStorage.setItem("org-sue-v1", JSON.stringify(st)); } catch (e) {} }

/* Marcação de um item de controle: o que a planilha diz, salvo se a pessoa marcou aqui.
   Devolve {ok, texto, local}: ok = feito; texto = valor da planilha quando não é "ok" nem vazio
   (ex.: "video?"); local = a marcação veio do aparelho e difere da planilha. */
function marca(chave, planilha) {
  var p = planilha || "";
  var loc = st.checks[chave];
  if (loc === true) return { ok: true, texto: "", local: p !== "ok" };
  if (loc === false) return { ok: false, texto: "", local: p === "ok" };
  return { ok: p === "ok", texto: p === "ok" ? "" : p, local: false };
}
function alternar(chave, planilha) {
  var m = marca(chave, planilha);
  var novo = !m.ok;
  if (novo === (planilha === "ok")) delete st.checks[chave]; else st.checks[chave] = novo;
  save(); render();
}
function statusDe(t) { return st.status[t.id] || t.status; }

/* ---------------------------------------------------------------- datas */
function hoje() { return new Date(); }
function isoDe(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function dataDe(iso) { return new Date(iso + "T00:00:00"); }
function diasAte(iso) {
  var h = hoje(); h.setHours(0, 0, 0, 0);
  return Math.round((dataDe(iso) - h) / 86400000);
}
function nomeDia(iso, longo) {
  var d = dataDe(iso);
  var s = d.toLocaleDateString("pt-BR", longo ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function ddmm(iso) { return iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : ""; }
function minutos(hhmm) { var p = hhmm.split(":"); return parseInt(p[0], 10) * 60 + parseInt(p[1], 10); }
function agoraMin() { var h = hoje(); return h.getHours() * 60 + h.getMinutes(); }
function diaDoEvento() { var h = isoDe(hoje()); return DIAS.indexOf(h) >= 0 ? h : null; }

/* ---------------------------------------------------------------- navegação */
var TELAS = ["hoje", "prog", "plano", "pal", "trab", "esc"];
var tela = st.ui.tela && TELAS.indexOf(st.ui.tela) >= 0 ? st.ui.tela : "hoje";
function go(s) {
  tela = s; st.ui.tela = s; save();
  TELAS.forEach(function (t) { $("scr-" + t).classList.toggle("on", t === s); });
  document.querySelectorAll("nav.tab button").forEach(function (b) { b.classList.toggle("on", b.dataset.s === s); });
  window.scrollTo(0, 0);
  render();
}
document.querySelectorAll("nav.tab button").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.s); }); });

var toastT;
function toast(msg) {
  var t = $("toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("on"); }, 2600);
}

/* ---------------------------------------------------------------- pendências (usadas em Hoje e no compartilhar) */
function listaPendencias() {
  var L = [];
  (D.programacao || []).forEach(function (a) {
    a.pessoas.forEach(function (p) {
      var k = a.id + "|" + p.nome;
      if (!marca(k + "|email", p.email).ok) L.push({ tipo: "email", cor: "b", tela: "prog", t: "E-mail não enviado: " + p.nome, s: tituloCurto(a) + " · " + ddmm(a.dia) + " " + a.hora });
      if (!marca(k + "|bioRecebido", p.bioRecebido).ok) L.push({ tipo: "bio", cor: "", tela: "prog", t: "Bio não recebida: " + p.nome, s: tituloCurto(a) + " · " + ddmm(a.dia) + " " + a.hora });
    });
  });
  (D.apresentacoes || []).forEach(function (s) {
    s.pessoas.forEach(function (p) {
      if (!marca(s.id + "|" + p.nome + "|recebida", p.recebida).ok) L.push({ tipo: "apres", cor: "r", tela: "pal", t: "Apresentação não recebida: " + p.nome, s: s.titulo });
    });
  });
  (D.trabalhos || []).forEach(function (t) {
    if (!marca(t.id + "|poster", t.posterRecebido).ok) L.push({ tipo: "poster", cor: "", tela: "trab", t: "Pôster não recebido", s: t.titulo });
  });
  (D.plano || []).forEach(function (t) {
    var s = statusDe(t);
    if (s === "Concluído") return;
    if (t.prazoISO && diasAte(t.prazoISO) < 0) L.push({ tipo: "tarefa", cor: "r", tela: "plano", t: "Tarefa vencida: " + t.tarefa, s: t.comissao + " · prazo " + t.prazo + " · " + t.responsavel });
  });
  (D.convites || []).forEach(function (c) {
    c.pessoas.forEach(function (p) {
      if (!marca(c.id + "|" + p.nome + "|whats", p.whats).ok && !marca(c.id + "|" + p.nome + "|email", p.email).ok)
        L.push({ tipo: "convite", cor: "b", tela: "pal", t: "Convite pendente: " + p.nome, s: c.tema || c.eixo });
    });
  });
  return L;
}
function tituloCurto(a) { var t = a.titulo || ""; return t.length > 48 ? t.slice(0, 46).replace(/\s+\S*$/, "") + "…" : t; }

function contagens() {
  var c = { tarefas: 0, tarefasOk: 0, bios: 0, biosOk: 0, apres: 0, apresOk: 0, posters: 0, postersOk: 0 };
  (D.plano || []).forEach(function (t) { c.tarefas++; if (statusDe(t) === "Concluído") c.tarefasOk++; });
  (D.programacao || []).forEach(function (a) { a.pessoas.forEach(function (p) { c.bios++; if (marca(a.id + "|" + p.nome + "|bioRecebido", p.bioRecebido).ok) c.biosOk++; }); });
  (D.apresentacoes || []).forEach(function (s) { s.pessoas.forEach(function (p) { c.apres++; if (marca(s.id + "|" + p.nome + "|recebida", p.recebida).ok) c.apresOk++; }); });
  (D.trabalhos || []).forEach(function (t) { c.posters++; if (marca(t.id + "|poster", t.posterRecebido).ok) c.postersOk++; });
  return c;
}

/* ---------------------------------------------------------------- compartilhar */
function textoPendencias() {
  var L = listaPendencias(), c = contagens(), h = hoje();
  var linhas = ["PENDÊNCIAS · Organização do 1º Simpósio de Urgência e Emergência", "Levantado em " + pad(h.getDate()) + "/" + pad(h.getMonth() + 1) + " às " + pad(h.getHours()) + ":" + pad(h.getMinutes()), ""];
  linhas.push("Tarefas concluídas: " + c.tarefasOk + "/" + c.tarefas + " · Bios recebidas: " + c.biosOk + "/" + c.bios + " · Apresentações: " + c.apresOk + "/" + c.apres + " · Pôsteres: " + c.postersOk + "/" + c.posters, "");
  var grupos = [["tarefa", "Tarefas vencidas"], ["apres", "Apresentações a receber"], ["bio", "Bios a receber"], ["email", "E-mails a enviar"], ["poster", "Pôsteres a receber"], ["convite", "Convites pendentes"]];
  grupos.forEach(function (g) {
    var itens = L.filter(function (x) { return x.tipo === g[0]; });
    if (!itens.length) return;
    linhas.push(g[1].toUpperCase() + " (" + itens.length + ")");
    itens.forEach(function (x) { linhas.push("• " + x.t + (x.s ? " — " + x.s : "")); });
    linhas.push("");
  });
  linhas.push("App: " + location.href.split("#")[0]);
  return linhas.join("\n");
}
function compartilhar() {
  var texto = textoPendencias();
  if (navigator.share) {
    navigator.share({ title: "Pendências · Organização SUE", text: texto }).catch(function () {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(texto).then(function () { toast("Pendências copiadas. Cole no WhatsApp ou no e-mail."); });
  } else {
    window.prompt("Copie o texto:", texto);
  }
}
$("btnShare").addEventListener("click", compartilhar);

/* ---------------------------------------------------------------- HOJE */
var deferredInstall = null;
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; if (tela === "hoje") render(); });

function renderHoje() {
  var el = $("scr-hoje"), c = contagens(), L = listaPendencias();
  var dEvento = diaDoEvento(), faltam = diasAte(DIAS[0]);
  var h = "";
  h += '<div class="hero">';
  if (dEvento) {
    var idx = DIAS.indexOf(dEvento);
    h += '<p class="eyebrow">É hoje</p><div class="dias">' + (idx + 1) + 'º dia</div><div class="lbl">' + esc(nomeDia(dEvento, true)) + ' · ' + esc(D.evento.local) + '</div>';
  } else if (faltam > 0) {
    h += '<div class="dias num">' + faltam + '</div><div class="lbl">' + (faltam === 1 ? "dia" : "dias") + ' para o simpósio · 3 e 4 de dezembro</div>';
  } else if (diasAte(DIAS[DIAS.length - 1]) < 0) {
    h += '<p class="eyebrow">Simpósio realizado</p><div class="dias">✓</div><div class="lbl">3 e 4 de dezembro de 2026 · avaliação pós-evento e certificados</div>';
  }
  h += '<div class="evento">' + esc(D.evento.nome) + ' <span class="mut">· ' + esc(D.evento.orgao) + '</span></div>';
  h += '</div><div class="ecg" aria-hidden="true"></div>';

  // Agora / a seguir (só nos dias do evento)
  if (dEvento) {
    var agora = agoraMin();
    var doDia = (D.programacao || []).filter(function (a) { return a.dia === dEvento; }).sort(function (a, b) { return minutos(a.hora) - minutos(b.hora); });
    var emCurso = doDia.filter(function (a) { var m = minutos(a.hora); return m <= agora && agora < m + 60; });
    var proximas = doDia.filter(function (a) { var m = minutos(a.hora); return m > agora && m <= agora + 90; });
    if (emCurso.length || proximas.length) {
      h += '<div class="card agora"><p class="eyebrow">Agora e a seguir</p>';
      emCurso.concat(proximas).forEach(function (a) {
        h += '<div style="padding:5px 0;border-top:1px dashed var(--linha)"><b class="num">' + a.hora + '</b> <span class="tag ' + a.tipo + '">' + a.tipo + '</span> ' + esc(a.titulo) + ' <span class="local">' + esc(a.local) + '</span>' +
          (a.pessoas.length ? '<div class="mut">' + esc(a.pessoas.map(function (p) { return p.nome; }).join(", ")) + '</div>' : "") + '</div>';
      });
      h += '<div class="flex" style="margin-top:8px"><button class="btn sm" data-go="prog">Ver programação do dia</button></div></div>';
    }
  }

  // Números
  function tile(go, n, tot, rot, cls) {
    var pct = tot ? Math.round(100 * n / tot) : 0;
    return '<button class="tile" data-go="' + go + '"><b class="num">' + n + '<small>/' + tot + '</small></b><span>' + rot + '</span><div class="bar ' + (pct === 100 ? "ok" : cls || "") + '"><i style="width:' + pct + '%"></i></div></button>';
  }
  h += '<div class="tiles">' +
    tile("plano", c.tarefasOk, c.tarefas, "tarefas concluídas") +
    tile("prog", c.biosOk, c.bios, "bios recebidas", "alerta") +
    tile("pal", c.apresOk, c.apres, "apresentações recebidas", "alerta") +
    tile("trab", c.postersOk, c.posters, "pôsteres recebidos", "alerta") + '</div>';

  // Pendências prioritárias
  var ordem = { apres: 0, tarefa: 1, bio: 2, poster: 3, email: 4, convite: 5 };
  var prior = L.slice().sort(function (a, b) { return ordem[a.tipo] - ordem[b.tipo]; });
  h += '<div class="card card--faixa"><div class="flex" style="justify-content:space-between"><h3 style="margin:0">Pendências <span class="mut">(' + L.length + ')</span></h3><button class="btn sm" id="btnShare2">Compartilhar</button></div>';
  if (!prior.length) h += '<p class="mut" style="margin:8px 0 0">Nada pendente. 🎉</p>';
  else {
    h += '<ul class="pend" style="margin-top:8px">';
    prior.slice(0, st.ui.todasPend ? prior.length : 10).forEach(function (x) {
      h += '<li data-go="' + x.tela + '"><span class="dot ' + x.cor + '"></span><div><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></div></li>';
    });
    h += '</ul>';
    if (prior.length > 10) h += '<button class="btn sm" id="btnTodasPend" style="margin-top:8px">' + (st.ui.todasPend ? "Mostrar menos" : "Ver todas as " + prior.length) + '</button>';
  }
  h += '</div>';

  // Escala do dia (ou do 1º dia)
  var diaEsc = dEvento || DIAS[0];
  var esc1 = (D.escala || []).filter(function (e) { return e.dia === diaEsc; });
  if (esc1.length) {
    h += '<div class="card"><p class="eyebrow">Escala · ' + esc(nomeDia(diaEsc)) + '</p>';
    esc1.forEach(function (e) {
      h += '<div class="turno"><div class="q"><b>' + esc(e.area) + '</b>' + esc(e.turno) + '</div><div class="equipe">' + e.equipe.map(function (n) { return '<span class="' + (/subhue/i.test(n) ? "subhue" : "") + '">' + esc(n.replace(/\s*\(\s*subhue\s*\)/i, "")) + '</span>'; }).join("") + '</div></div>';
    });
    h += '<div class="flex" style="margin-top:8px"><button class="btn sm" data-go="esc">Escala completa</button></div></div>';
  }

  // Ações
  h += '<div class="acoes"><a class="btn" href="' + esc(CONFIG.planilhaUrl) + '" target="_blank" rel="noopener">Abrir planilha</a><a class="btn" href="' + esc(CONFIG.siteUrl) + '" target="_blank" rel="noopener">Site do simpósio</a>';
  if (deferredInstall) h += '<button class="btn p" id="btnInstall">Instalar no celular</button>';
  h += '</div>';
  var iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone;
  if (iOS) h += '<div class="aviso info">Para instalar no iPhone: toque em <b>Compartilhar</b> (ícone com a seta) e depois em <b>Adicionar à Tela de Início</b>.</div>';
  if (!D.comEmails) h += '<div class="aviso">Os e-mails dos convidados ficam só na planilha (o app é público). Aqui aparece apenas se o e-mail já foi enviado.</div>';
  h += '<p class="rodape">Dados da planilha <b>' + esc(D.planilha) + '</b>, importados em ' + esc(D.geradoEm) + '.<br>O que você marca aqui fica só neste aparelho. App versão ' + APP_VER + '.</p>';
  el.innerHTML = h;

  el.querySelectorAll("[data-go]").forEach(function (b) { b.addEventListener("click", function () { go(b.dataset.go); }); });
  var b2 = $("btnShare2"); if (b2) b2.addEventListener("click", compartilhar);
  var bt = $("btnTodasPend"); if (bt) bt.addEventListener("click", function () { st.ui.todasPend = !st.ui.todasPend; save(); render(); });
  var bi = $("btnInstall"); if (bi) bi.addEventListener("click", function () { deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; render(); }); });
  $("hdDias").textContent = dEvento ? "é hoje" : (faltam > 0 ? faltam + (faltam === 1 ? " dia" : " dias") : "");
}

/* ---------------------------------------------------------------- PROGRAMAÇÃO */
function chk(chave, planilha, rotulo) {
  var m = marca(chave, planilha);
  var cls = "chk" + (m.ok ? " ok" : (m.texto ? " alerta" : "")) + (m.local ? " local" : "");
  var titulo = m.ok ? "Feito" + (m.local ? " (marcado neste aparelho)" : " (na planilha)") : (m.texto ? "Na planilha: " + m.texto : "Pendente");
  return '<button class="' + cls + '" data-chk="' + esc(chave) + '" data-pl="' + esc(planilha || "") + '" title="' + esc(titulo) + '" aria-pressed="' + m.ok + '"><i>' + (m.ok ? "✓" : (m.texto ? "!" : "")) + '</i>' + rotulo + (m.texto ? ': ' + esc(m.texto) : "") + '</button>';
}
function ligarChks(el) {
  el.querySelectorAll("[data-chk]").forEach(function (b) { b.addEventListener("click", function () { alternar(b.dataset.chk, b.dataset.pl); }); });
}
function iconeLocal() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>'; }

function renderProg() {
  var el = $("scr-prog");
  var dEvento = diaDoEvento();
  var dia = st.ui.dia || dEvento || DIAS[0];
  var filtroLocal = st.ui.local || "";
  var todas = (D.programacao || []).slice().sort(function (a, b) { return a.dia === b.dia ? minutos(a.hora) - minutos(b.hora) : (a.dia < b.dia ? -1 : 1); });
  var locais = []; todas.forEach(function (a) { if (a.local && locais.indexOf(a.local) < 0) locais.push(a.local); });
  var lista = todas.filter(function (a) { return a.dia === dia && (!filtroLocal || a.local === filtroLocal); });
  var agora = dEvento === dia ? agoraMin() : null;

  var h = '<h2>Programação</h2><p class="sub">Toque nas marcações para registrar o que já foi feito. ✎ = marcado neste aparelho, diferente da planilha.</p>';
  h += '<div class="dias">' + DIAS.map(function (d, i) { return '<button class="' + (d === dia ? "on" : "") + '" data-dia="' + d + '"><b>' + (i + 1) + 'º dia · ' + ddmm(d) + '</b><small>' + esc(nomeDia(d)) + '</small></button>'; }).join("") + '</div>';
  h += '<div class="chips"><button class="chip ' + (!filtroLocal ? "on" : "") + '" data-local="">Todos os locais</button>' + locais.map(function (l) { return '<button class="chip ' + (filtroLocal === l ? "on" : "") + '" data-local="' + esc(l) + '">' + esc(l) + '</button>'; }).join("") + '</div>';

  if (!lista.length) h += '<p class="mut">Nenhuma atividade com esse filtro.</p>';
  lista.forEach(function (a) {
    var m = minutos(a.hora);
    var emCurso = agora !== null && m <= agora && agora < m + 60;
    var passou = agora !== null && agora >= m + 60;
    h += '<article class="ativ ' + (emCurso ? "agora-sim" : "") + (passou ? " pass" : "") + '" id="' + a.id + '">';
    h += '<div class="h num">' + a.hora + (emCurso ? '<small style="color:var(--vermelho)">agora</small>' : "") + '</div><div>';
    h += '<div class="cab"><span class="tag ' + a.tipo + '">' + a.tipo + '</span>' + (a.local ? '<span class="local">' + iconeLocal() + esc(a.local) + '</span>' : "") + '</div>';
    h += '<h3>' + esc(a.titulo) + '</h3>';
    if (a.pessoas.length) {
      h += '<ul class="pessoas">';
      a.pessoas.forEach(function (p) {
        var k = a.id + "|" + p.nome;
        h += '<li><span class="nome">' + esc(p.nome) + '</span>' + (p.papel === "mediador" ? '<span class="papel">Mediação</span>' : "") +
          '<div class="chks">' + chk(k + "|email", p.email, "E-mail") + chk(k + "|bioEnviado", p.bioEnviado, "Form. bio enviado") + chk(k + "|bioRecebido", p.bioRecebido, "Bio recebida") + '</div></li>';
      });
      h += '</ul>';
    }
    if (a.nota) h += '<div class="nota">' + esc(a.nota) + '</div>';
    h += '<div class="dia-d"><small>No dia</small>' + chk(a.id + "|presente", "", "Palestrante chegou") + chk(a.id + "|carregada", "", "Apresentação carregada") + '</div>';
    h += '</div></article>';
  });
  el.innerHTML = h;
  el.querySelectorAll("[data-dia]").forEach(function (b) { b.addEventListener("click", function () { st.ui.dia = b.dataset.dia; save(); render(); }); });
  el.querySelectorAll("[data-local]").forEach(function (b) { b.addEventListener("click", function () { st.ui.local = b.dataset.local; save(); render(); }); });
  ligarChks(el);
}

/* ---------------------------------------------------------------- PLANO DE AÇÃO */
function renderPlano() {
  var el = $("scr-plano");
  var fCom = st.ui.com || "", fSt = st.ui.st || "";
  var plano = D.plano || [], coms = D.comissoes || [];
  var ok = plano.filter(function (t) { return statusDe(t) === "Concluído"; }).length;
  var h = '<h2>Plano de ação</h2><p class="sub">Toque no status para mudar. A mudança fica neste aparelho; atualize também a planilha, que é a versão oficial.</p>';
  h += '<div class="card" style="padding:12px 16px"><div class="flex" style="justify-content:space-between"><b>' + ok + ' de ' + plano.length + ' tarefas concluídas</b><span class="mut num">' + Math.round(100 * ok / (plano.length || 1)) + '%</span></div><div class="bar ' + (ok === plano.length ? "ok" : "") + '" style="margin-top:8px"><i style="width:' + Math.round(100 * ok / (plano.length || 1)) + '%"></i></div></div>';
  h += '<div class="chips"><button class="chip ' + (!fCom ? "on" : "") + '" data-com="">Todas as comissões</button>' + coms.map(function (c) {
    var n = plano.filter(function (t) { return t.comissao === c; }).length;
    return '<button class="chip ' + (fCom === c ? "on" : "") + '" data-com="' + esc(c) + '">' + esc(c.replace(/^Comissão (de )?/, "")) + '<span class="n">' + n + '</span></button>';
  }).join("") + '</div>';
  h += '<div class="chips"><button class="chip ' + (!fSt ? "on" : "") + '" data-st="">Todos</button>' + STATUS.concat(["Vencidas"]).map(function (s) { return '<button class="chip ' + (fSt === s ? "on" : "") + '" data-st="' + s + '">' + s + '</button>'; }).join("") + '</div>';

  var grupos = fCom ? [fCom] : coms;
  grupos.forEach(function (c) {
    var itens = plano.filter(function (t) {
      if (t.comissao !== c) return false;
      var s = statusDe(t);
      if (fSt === "Vencidas") return s !== "Concluído" && t.prazoISO && diasAte(t.prazoISO) < 0;
      return !fSt || s === fSt;
    });
    if (!itens.length) return;
    h += '<div class="cgroup">' + esc(c) + '<span class="n">' + itens.length + '</span></div>';
    itens.forEach(function (t) {
      var s = statusDe(t), dias = t.prazoISO ? diasAte(t.prazoISO) : null;
      var prazoCls = "", prazoTxt = t.prazo || "sem prazo";
      if (s !== "Concluído" && dias !== null) {
        if (dias < 0) { prazoCls = "venc"; prazoTxt += " · venceu há " + (-dias) + (dias === -1 ? " dia" : " dias"); }
        else if (dias === 0) { prazoCls = "prox"; prazoTxt += " · é hoje"; }
        else if (dias <= 3) { prazoCls = "prox"; prazoTxt += " · em " + dias + (dias === 1 ? " dia" : " dias"); }
      }
      h += '<div class="tarefa ' + (s === "Concluído" ? "feita" : "") + '"><div class="lin"><div class="t"><b>' + esc(t.tarefa) + '</b>' +
        '<div class="meta"><span>' + esc(t.responsavel || "responsável a definir") + '</span><span class="' + prazoCls + '">' + esc(prazoTxt) + '</span></div>' +
        (t.obs ? '<div class="obs">' + esc(t.obs) + '</div>' : "") +
        (st.status[t.id] && st.status[t.id] !== t.status ? '<div class="orig">Na planilha: ' + esc(t.status) + ' · marcado neste aparelho como ' + esc(s) + '</div>' : "") +
        '</div><select class="st ' + ST_CLS[s] + '" data-tarefa="' + t.id + '" aria-label="Status da tarefa">' + STATUS.map(function (o) { return '<option ' + (o === s ? "selected" : "") + '>' + o + '</option>'; }).join("") + '</select></div></div>';
    });
  });
  el.innerHTML = h;
  el.querySelectorAll("[data-com]").forEach(function (b) { b.addEventListener("click", function () { st.ui.com = b.dataset.com; save(); render(); }); });
  el.querySelectorAll("[data-st]").forEach(function (b) { b.addEventListener("click", function () { st.ui.st = b.dataset.st; save(); render(); }); });
  el.querySelectorAll("select[data-tarefa]").forEach(function (s) {
    s.addEventListener("change", function () {
      var t = plano.filter(function (x) { return x.id === s.dataset.tarefa; })[0];
      if (s.value === t.status) delete st.status[t.id]; else st.status[t.id] = s.value;
      save(); render();
    });
  });
}

/* ---------------------------------------------------------------- PALESTRANTES */
function renderPal() {
  var el = $("scr-pal");
  var aba = st.ui.pal || "convites";
  var q = (st.ui.qPal || "").toLowerCase();
  var h = '<h2>Palestrantes</h2>';
  h += '<div class="sub-tabs">' + [["convites", "Convites"], ["mesas", "Mesas-redondas"], ["apres", "Apresentações"]].map(function (t) { return '<button class="' + (aba === t[0] ? "on" : "") + '" data-aba="' + t[0] + '">' + t[1] + '</button>'; }).join("") + '</div>';
  h += '<input class="busca" id="qPal" type="search" placeholder="Buscar nome ou tema…" value="' + esc(st.ui.qPal || "") + '" aria-label="Buscar">';
  function bate(txt) { return !q || txt.toLowerCase().indexOf(q) >= 0; }

  if (aba === "convites") {
    h += '<p class="sub">Situação dos convites por eixo temático (aba "Tema e palestrante").</p>';
    (D.eixos || []).forEach(function (e) {
      var itens = (D.convites || []).filter(function (c) { return c.eixo === e && bate(c.tema + " " + c.pessoas.map(function (p) { return p.nome; }).join(" ") + " " + c.confirmado); });
      if (!itens.length) return;
      h += '<div class="cgroup">' + esc(e) + '</div>';
      itens.forEach(function (c) {
        h += '<div class="item"><h3>' + esc(c.tema || "Tema a definir") + '</h3>' + (c.perfil ? '<p class="perfil">' + esc(c.perfil) + '</p>' : "");
        if (!c.pessoas.length) h += '<p class="mut">Nenhum nome sugerido ainda.</p>';
        h += '<ul class="pessoas">';
        c.pessoas.forEach(function (p) {
          var k = c.id + "|" + p.nome;
          h += '<li><span class="nome">' + esc(p.nome) + '</span><div class="chks">' + chk(k + "|whats", p.whats, "Convite WhatsApp") + chk(k + "|email", p.email, "Convite e-mail") + '</div></li>';
        });
        h += '</ul>';
        if (c.mediador) h += '<div class="mut">Mediação: ' + esc(c.mediador) + '</div>';
        if (c.confirmado) h += '<div class="conf">Confirmado: ' + esc(c.confirmado) + '</div>';
        h += '</div>';
      });
    });
  } else if (aba === "mesas") {
    h += '<p class="sub">Composição das mesas-redondas e temas de cada uma.</p>';
    DIAS.forEach(function (d, i) {
      var itens = (D.mesas || []).filter(function (m) { return m.dia === d && bate(m.titulo + " " + m.subtemas.join(" ") + " " + m.pessoas.map(function (p) { return p.nome; }).join(" ") + " " + m.mediador); });
      if (!itens.length) return;
      h += '<div class="cgroup">' + (i + 1) + 'º dia · ' + esc(nomeDia(d)) + '</div>';
      itens.forEach(function (m) {
        h += '<div class="item"><h3>' + esc(m.titulo) + '</h3>';
        if (m.subtemas.length) h += '<ul class="sub">' + m.subtemas.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join("") + '</ul>';
        h += '<ul class="pessoas">';
        m.pessoas.forEach(function (p) {
          var k = m.id + "|" + p.nome;
          h += '<li><span class="nome">' + esc(p.nome) + '</span><div class="chks">' + chk(k + "|whats", p.whats, "Convite WhatsApp") + chk(k + "|email", p.email, "Convite e-mail") + '</div></li>';
        });
        h += '</ul>';
        h += '<div class="mut">Mediação: ' + (m.mediador ? esc(m.mediador) : '<i>a definir</i>') + '</div>';
        if (m.confirmado) h += '<div class="conf">Confirmado: ' + esc(m.confirmado) + '</div>';
        h += '</div>';
      });
    });
  } else {
    h += '<p class="sub">Arquivos das palestras: pedido feito e apresentação recebida (aba "Apresentação Palestras").</p>';
    (D.apresentacoes || []).filter(function (s) { return bate(s.titulo + " " + s.pessoas.map(function (p) { return p.nome; }).join(" ")); }).forEach(function (s) {
      h += '<div class="item"><h3>' + esc(s.titulo) + '</h3><ul class="pessoas">';
      s.pessoas.forEach(function (p) {
        var k = s.id + "|" + p.nome;
        h += '<li><span class="nome">' + esc(p.nome) + '</span><div class="chks">' + chk(k + "|pedidoEmail", p.pedidoEmail, "Pedido por e-mail") + chk(k + "|pedidoWhats", p.pedidoWhats, "Pedido por WhatsApp") + chk(k + "|recebida", p.recebida, "Apresentação recebida") + '</div></li>';
      });
      h += '</ul></div>';
    });
  }
  el.innerHTML = h;
  el.querySelectorAll("[data-aba]").forEach(function (b) { b.addEventListener("click", function () { st.ui.pal = b.dataset.aba; save(); render(); }); });
  var inp = $("qPal");
  inp.addEventListener("input", function () { st.ui.qPal = inp.value; save(); var pos = inp.selectionStart; render(); var n = $("qPal"); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
  ligarChks(el);
}

/* ---------------------------------------------------------------- TRABALHOS */
function renderTrab() {
  var el = $("scr-trab");
  var f = st.ui.trabDia || "";
  var lista = (D.trabalhos || []).filter(function (t) { return !f || (f === "sem" ? !t.dia : t.dia === f); });
  var h = '<h2>Trabalhos aprovados</h2><p class="sub">Trabalhos e relatos de caso aprovados: cobrança e recebimento do pôster.</p>';
  h += '<div class="chips"><button class="chip ' + (!f ? "on" : "") + '" data-tdia="">Todos<span class="n">' + (D.trabalhos || []).length + '</span></button>' +
    DIAS.map(function (d, i) { var n = (D.trabalhos || []).filter(function (t) { return t.dia === d; }).length; return '<button class="chip ' + (f === d ? "on" : "") + '" data-tdia="' + d + '">' + (i + 1) + 'º dia · ' + ddmm(d) + '<span class="n">' + n + '</span></button>'; }).join("") +
    '<button class="chip ' + (f === "sem" ? "on" : "") + '" data-tdia="sem">Sem dia definido<span class="n">' + (D.trabalhos || []).filter(function (t) { return !t.dia; }).length + '</span></button></div>';
  lista.forEach(function (t) {
    h += '<div class="item"><div class="cab flex" style="margin-bottom:4px">' + (t.tipo ? '<span class="tag">' + esc(t.tipo) + '</span>' : "") + (t.dia ? '<span class="tag mesa">' + ddmm(t.dia) + '</span>' : '<span class="tag alerta">dia a definir</span>') + '</div>';
    h += '<h3>' + esc(t.titulo) + '</h3>';
    h += '<div class="autores">' + (t.autores.length ? esc(t.autores.join(", ")) : "<i>autores não informados na planilha</i>") + '</div>';
    h += '<div class="chks">' + chk(t.id + "|cobranca", t.cobrancaPoster, "Cobrança enviada") + chk(t.id + "|poster", t.posterRecebido, "Pôster recebido") + (t.email === "ok" ? '<span class="chk ok" title="E-mail do autor está na planilha"><i>✓</i>E-mail na planilha</span>' : "") + '</div></div>';
  });
  if (!lista.length) h += '<p class="mut">Nenhum trabalho com esse filtro.</p>';
  el.innerHTML = h;
  el.querySelectorAll("[data-tdia]").forEach(function (b) { b.addEventListener("click", function () { st.ui.trabDia = b.dataset.tdia; save(); render(); }); });
  ligarChks(el);
}

/* ---------------------------------------------------------------- ESCALA */
function renderEsc() {
  var el = $("scr-esc");
  var h = '<h2>Escala da equipe</h2><p class="sub">Credenciamento, direcionamento e apoio técnico por turno (aba "Escala").</p>';
  DIAS.forEach(function (d, i) {
    var itens = (D.escala || []).filter(function (e) { return e.dia === d; });
    if (!itens.length) return;
    h += '<div class="cgroup">' + (i + 1) + 'º dia · ' + esc(nomeDia(d, true)) + '</div>';
    var areas = []; itens.forEach(function (e) { if (areas.indexOf(e.area) < 0) areas.push(e.area); });
    areas.forEach(function (ar) {
      h += '<div class="card"><h3>' + esc(ar) + '</h3>';
      itens.filter(function (e) { return e.area === ar; }).forEach(function (e) {
        h += '<div class="turno"><div class="q"><b>' + esc(e.turno) + '</b></div><div class="equipe">' + e.equipe.map(function (n) { return '<span class="' + (/subhue/i.test(n) ? "subhue" : "") + '">' + esc(n.replace(/\s*\(\s*subhue\s*\)/i, "")) + '</span>'; }).join("") + '</div></div>';
      });
      h += '</div>';
    });
  });
  h += '<p class="mut">Em azul, equipe da SUBHUE.</p>';
  el.innerHTML = h;
}

/* ---------------------------------------------------------------- render geral */
function render() {
  if (tela === "hoje") renderHoje();
  else if (tela === "prog") renderProg();
  else if (tela === "plano") renderPlano();
  else if (tela === "pal") renderPal();
  else if (tela === "trab") renderTrab();
  else if (tela === "esc") renderEsc();
  $("hdDias").textContent = diaDoEvento() ? "é hoje" : (diasAte(DIAS[0]) > 0 ? diasAte(DIAS[0]) + (diasAte(DIAS[0]) === 1 ? " dia" : " dias") : "");
}

go(tela);
setInterval(function () { if (tela === "hoje" || tela === "prog") render(); }, 60000);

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
