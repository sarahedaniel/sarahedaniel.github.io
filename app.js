{
const C = window.CONFIG, L = window.PRESENTES, $ = s => document.querySelector(s);
const porId = Object.fromEntries(L.map(p => [p.id, p]));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const reais = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0 });
const ATUAL = Vivo.real ? "sd-atual-vivo" : "sd-atual"; // o que foi escolhido na prévia não vale na lista ao vivo
const lePar = k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } };
const poePar = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch {} };
const figura = (p, extra = "") => `<img src="itens/${p.img}.webp" width="420" height="420" alt="" ${extra}>`;

// lista ainda não aberta: mostra tudo e não deixa escolher, para ninguém dar repetido
const fechada = !C.aberta || (!C.previa && !Vivo.real);
if (fechada) { document.body.classList.add("fechada"); $("#passos").outerHTML = '<p class="breve">A escolha dos presentes abre em breve. Enquanto isso, dê uma olhada em tudo o que faz parte do nosso novo lar.</p>'; }

// ---------- entrada
const porta = $("#entrada"), filme = $("#filme"), site = $("#site");
const calmo = matchMedia("(prefers-reduced-motion:reduce)").matches, poupa = navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || "");
let entrando = false;
function preparaFilme() {
  if (calmo || poupa) return;
  const f = matchMedia("(orientation:portrait)").matches ? "retrato" : "paisagem";
  if (filme.dataset.f === f) return;
  filme.dataset.f = f; filme.src = `midia/entrada-${f}.mp4`; filme.preload = "auto"; filme.load();
}
function abre() { document.body.classList.add("na-porta"); site.inert = true; porta.hidden = false; porta.className = ""; entrando = false; preparaFilme(); }
function sai(rapido) {
  document.body.classList.remove("na-porta"); site.inert = false;
  if (rapido) { porta.hidden = true; filme.pause(); return; }
  porta.classList.add("saindo");
  setTimeout(() => porta.classList.add("fora"), calmo ? 0 : 480);
  setTimeout(() => { porta.hidden = true; filme.pause(); }, calmo ? 0 : 1250);
}
function entra() {
  if (entrando) return; entrando = true; scrollTo(0, 0);
  if (calmo || poupa || !filme.src || filme.error) return sai(calmo);
  const desiste = setTimeout(() => { if (!porta.classList.contains("rodando")) sai(); }, 1500);
  filme.currentTime = 0;
  filme.play().then(() => {
    if (porta.classList.contains("saindo")) return;
    clearTimeout(desiste); porta.classList.add("rodando");
    const olha = () => { if (porta.classList.contains("saindo") || porta.hidden) return; filme.ended || filme.currentTime > filme.duration - .22 ? sai() : requestAnimationFrame(olha); };
    olha(); setTimeout(() => { if (!porta.classList.contains("saindo")) sai(); }, 9000);
  }).catch(() => { clearTimeout(desiste); sai(); });
}
$("#entrar").onclick = entra;
$("#direto").onclick = () => sai(true);
$("#rever").onclick = () => { scrollTo(0, 0); abre(); $("#entrar").focus(); };
let y0 = null;
porta.addEventListener("wheel", e => { if (e.deltaY > 12) entra(); }, { passive: true });
porta.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true });
porta.addEventListener("touchend", e => { if (y0 !== null && y0 - e.changedTouches[0].clientY > 60) entra(); y0 = null; }, { passive: true });
if (location.hash.length > 1) sai(true); else abre();

// ---------- contagem e dia
{
  const [a, m, d] = C.data.split("-").map(Number), h = new Date(), n = Math.round((new Date(a, m - 1, d) - new Date(h.getFullYear(), h.getMonth(), h.getDate())) / 864e5);
  $("#falta").textContent = n > 1 ? `Faltam ${n} dias.` : n === 1 ? "É amanhã!" : n === 0 ? "É hoje!" : "Obrigado por fazer parte do nosso dia.";
  if (C.hora) $("#hora").textContent = ", às " + C.hora;
}

// ---------- situação de cada presente
const nomes = p => Array.from({ length: p.partes || 1 }, (_, i) => "p" + (i + 1));
function situacao(p) {
  const N = nomes(p); if (p.livre) return { s: "aberto", livres: N, total: 1, dadas: 0 };
  const x = Vivo.partesDe(p.id), livres = N.filter(n => !Vivo.vale(x[n])), dadas = N.filter(n => x[n] && x[n].e !== "r").length;
  return { s: dadas === N.length ? "dado" : livres.length ? "aberto" : "reservado", livres, total: N.length, dadas };
}
const cada = p => Math.round(p.preco / (p.partes || 1) * 100) / 100;

// ---------- grade
let filtro = "", ordem = "", busca = "";
const semAcento = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function miolo(p) {
  const x = situacao(p), partes = p.partes > 1;
  return `<span class="nicho">${figura(p, 'loading="lazy" decoding="async"')}</span><strong>${esc(p.nome)}</strong>
  <span class="preco">${p.livre ? "Valor livre" : reais(p.preco)}</span>
  ${partes ? `<span class="medida"><i style="width:${x.dadas / x.total * 100}%"></i></span><small>${x.dadas ? `Já ganhamos ${x.dadas} de ${x.total} partes de ${reais(cada(p))}` : `ou ${x.total} partes de ${reais(cada(p))}`}</small>` : ""}
  ${p.obs ? `<small>${esc(p.obs)}</small>` : ""}
  ${x.s === "reservado" ? '<span class="selo">Alguém está dando agora</span>' : ""}${C.previa && p.novo ? '<span class="selo novo">Sugestão nova</span>' : ""}`;
}
const cartao = p => `<button type="button" class="item" data-id="${p.id}" data-s="${situacao(p).s}">${miolo(p)}</button>`;
function desenha() {
  const q = semAcento(busca.trim());
  let v = L.filter(p => situacao(p).s !== "dado" && (!filtro || p.cat === filtro) && (!q || semAcento(p.nome + " " + p.cat).includes(q)));
  const g = $("#grade");
  if (!v.length) g.innerHTML = `<p class="vazio">${q ? "Não achamos esse presente. Tente outra palavra." : "Tudo daqui já foi presenteado. Obrigado!"}</p>`;
  else if (ordem) { v.sort((a, b) => (ordem === "menor" ? 1 : -1) * (a.preco - b.preco)); g.innerHTML = `<div class="grupo"><div>${v.map(cartao).join("")}</div></div>`; }
  else g.innerHTML = window.CATEGORIAS.map(c => { const d = v.filter(p => p.cat === c); return d.length ? `<div class="grupo"><h3>${c}</h3><div>${d.map(cartao).join("")}</div></div>` : ""; }).join("");
}
function troca(id) { // atualiza só um cartão, sem mexer no resto da página
  const p = porId[id], b = $(`#grade [data-id="${id}"]`); if (!p) return;
  const s = situacao(p).s;
  if (!b) { if (s !== "dado") desenha(); return; }
  if (s === "dado") { if (!b.classList.contains("some")) { b.classList.add("some"); setTimeout(desenha, calmo ? 0 : 520); } return; }
  const img = b.querySelector("img"); b.dataset.s = s; b.innerHTML = miolo(p); b.querySelector("img").replaceWith(img);
}
$("#filtros").innerHTML = ["", ...window.CATEGORIAS].map(c => `<button type="button" data-c="${c}" aria-pressed="${!c}">${c || "Todos"}</button>`).join("");
$("#filtros").onclick = e => {
  const b = e.target.closest("button"); if (!b) return; filtro = b.dataset.c;
  document.querySelectorAll("#filtros button").forEach(x => x.setAttribute("aria-pressed", x === b));
  b.scrollIntoView({ block: "nearest", inline: "center", behavior: calmo ? "auto" : "smooth" }); desenha(); vaiLista();
};
const vaiLista = () => { const t = $(".barra"), y = $("#vivo").getBoundingClientRect().top + scrollY - t.offsetHeight; if (scrollY > y) scrollTo({ top: y, behavior: "auto" }); };
$("#busca").oninput = e => { busca = e.target.value; desenha(); };
$("#ordem").onchange = e => { ordem = e.target.value; desenha(); };
$("#grade").onclick = e => { const b = e.target.closest(".item"); if (b && b.dataset.s !== "reservado") abrePresente(porId[b.dataset.id]); };

Vivo.ouvir((_, id, ligado) => {
  const dados = L.filter(p => situacao(p).s === "dado").length, v = $("#vivo");
  v.hidden = fechada; v.className = "vivo" + (ligado ? "" : " off");
  v.textContent = !ligado ? "Reconectando a lista…" : `${dados === 1 ? "1 presente já foi dado. " : dados ? dados + " presentes já foram dados. " : ""}${Vivo.real ? "A lista muda na hora, para todo mundo." : "Prévia: por enquanto a lista só muda neste navegador."}`;
  if (id === null) desenha(); else if (id) troca(id);
  if (!$("#noivos").hidden) pintaPainel();
});
setInterval(() => document.querySelectorAll('#grade [data-s="reservado"]').forEach(b => troca(b.dataset.id)), 20000); // reservas que venceram voltam

// ---------- janela
const J = $("#janela"), X = '<button type="button" class="fecha" aria-label="Fechar" data-fecha><svg viewBox="0 0 18 18"><path d="M3 3l12 12M15 3L3 15"/></svg></button>';
let atual = null; // reserva em andamento: {id, partes, valor, nome, recado, txid, t}
J.addEventListener("click", e => { if (e.target === J || e.target.closest("[data-fecha]")) J.close(); });
const mostra = html => { J.innerHTML = X + html; if (!J.open) J.showModal(); J.scrollTop = 0; };
const erro = t => { const e = J.querySelector(".erro"); if (e) { e.textContent = t; e.hidden = !t; } };
const explica = e => e.message === "ocupado" ? "Alguém acabou de escolher este presente. Que tal outro?" : "Não consegui falar com a lista. Confira a internet e tente de novo.";

function abrePresente(p) {
  if (atual && atual.id === p.id) return pagar();
  const x = situacao(p); let n = 1, dono = lePar("sd-nome") || "";
  const partes = p.partes > 1, max = x.livres.length;
  mostra(`<div class="j"><div class="vitrine">${figura(p)}</div><form class="corpo" novalidate>
    <h2 id="j-nome">${esc(p.nome)}</h2>
    ${p.livre ? "" : `<p class="valor">${reais(p.preco)}</p>`}
    ${p.obs || p.modelo ? `<p class="dados">${esc(p.obs || "")} ${p.modelo ? `<a href="${esc(p.modelo)}" target="_blank" rel="noopener">Ver o modelo que escolhemos</a>` : ""}</p>` : ""}
    ${partes && !fechada ? `<div class="partes" role="group" aria-label="Quantas partes"><button type="button" data-m="-1" aria-label="Menos uma parte">−</button><output id="j-n"></output><button type="button" data-m="1" aria-label="Mais uma parte">+</button>${max > 1 ? `<button type="button" class="pq" data-tudo style="width:auto;height:44px;font-size:15px;border-radius:99px">${max === x.total ? "Dar inteiro" : "Dar o que falta"}</button>` : ""}</div>` : ""}
    ${p.livre && !fechada ? `<label for="j-valor">Quanto você quer dar, em reais<input id="j-valor" inputmode="decimal" autocomplete="off" value="${p.preco}"></label>` : ""}
    ${fechada ? '<p class="aviso-previa">A escolha dos presentes abre em breve. Volte logo!</p>' : `<label for="j-dono">Seu nome<input id="j-dono" autocomplete="name" maxlength="80" value="${esc(dono)}"></label>
    <label for="j-recado">Um recado para os noivos, se quiser<textarea id="j-recado" maxlength="400"></textarea></label>
    <p class="erro" role="alert" hidden></p>
    <div class="acoes"><button class="botao" type="submit" id="j-pix"></button>${p.livre ? "" : '<button class="liga" type="button" id="j-loja">Prefiro comprar e levar</button>'}</div>`}
  </form></div>`);
  if (fechada) return;
  const f = J.querySelector("form"), pix = $("#j-pix");
  const total = () => p.livre ? Math.round(parseFloat(String($("#j-valor").value).replace(/\./g, "").replace(",", ".")) * 100) / 100 : partes ? (n === x.total ? p.preco : Math.round(cada(p) * n * 100) / 100) : p.preco;
  const pinta = () => {
    if (partes) { $("#j-n").textContent = `${n} de ${x.total} ${x.total > 1 ? "partes" : "parte"}`; J.querySelector('[data-m="-1"]').disabled = n <= 1; J.querySelector('[data-m="1"]').disabled = n >= max; const l = $("#j-loja"); if (l) l.hidden = max !== x.total; }
    const v = total(); pix.textContent = v > 0 ? `Dar ${reais(v)} por Pix` : "Dar por Pix";
  };
  pinta(); if ($("#j-valor")) $("#j-valor").oninput = pinta;
  f.addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { n = Math.min(max, Math.max(1, n + +b.dataset.m)); pinta(); } if (e.target.closest("[data-tudo]")) { n = max; pinta(); } });
  async function pega(jeito) {
    const nome = $("#j-dono").value.trim(), v = jeito === "loja" ? p.preco : total();
    if (!nome) { erro("Escreva o seu nome para os noivos saberem quem deu."); $("#j-dono").focus(); return; }
    if (!(v >= 1)) { erro("Escreva um valor a partir de R$ 1."); return; }
    erro(""); poePar("sd-nome", nome); f.querySelectorAll("button").forEach(b => b.disabled = true);
    const agora = situacao(p), ps = p.livre ? [] : jeito === "loja" ? nomes(p) : agora.livres.slice(0, n);
    const r = { id: p.id, partes: ps, valor: v, nome, recado: $("#j-recado").value.trim(), txid: Pix.id(p.id), t: Date.now() };
    try {
      if (!p.livre) { if (!ps.length || (jeito === "pix" && ps.length < n)) throw new Error("ocupado"); await Vivo.reservar(p.id, ps); }
      if (jeito === "loja") { await Vivo.avisar(p.id, ps, "l", aviso(r, "loja")); return obrigado(p, "loja"); }
      atual = r; poePar(ATUAL, atual); pagar();
    } catch (e) { f.querySelectorAll("button").forEach(b => b.disabled = false); erro(explica(e)); }
  }
  f.onsubmit = e => { e.preventDefault(); pega("pix"); };
  if ($("#j-loja")) $("#j-loja").onclick = () => pega("loja");
}
const aviso = (r, jeito) => ({ nome: r.nome, recado: r.recado, valor: r.valor, jeito, txid: jeito === "pix" ? r.txid : "" });

function pagar() {
  const r = atual, p = porId[r.id], codigo = Pix.codigo(C.pix, r.valor, r.txid);
  mostra(`<div class="j pagar"><div class="vitrine">${figura(p)}</div><div class="corpo">
    <h2 id="j-nome">${p.livre ? esc(p.nome) : "É seu! Agora, o Pix"}</h2>
    <p>${p.livre ? "" : `Guardamos <b>${esc(p.nome)}</b>${p.partes > 1 ? ` (${r.partes.length} de ${p.partes} partes)` : ""} para você por ${C.reservaMinutos} minutos. `}Pague pelo app do seu banco e volte aqui para avisar.</p>
    <div class="qr">${Pix.qr(codigo)}<div class="copia"><p class="valor">${reais(r.valor)}</p><button type="button" class="botao" id="j-copia">Copiar código Pix</button><p class="dados">Quem recebe: <b>${esc(C.pix.titular)}</b>. Confira o nome no app antes de pagar.</p></div></div>
    <code class="so-leitor">${esc(codigo)}</code>
    ${C.previa ? '<p class="aviso-previa">Prévia: este código é de verdade e cai na conta do Daniel.</p>' : ""}
    <p class="erro" role="alert" hidden></p>
    <div class="acoes"><button type="button" class="botao" id="j-paguei">Já fiz o Pix</button><button type="button" class="liga" id="j-desiste">Desistir${p.livre ? "" : " e devolver para a lista"}</button></div>
  </div></div>`);
  $("#j-copia").onclick = async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(codigo); b.textContent = "Código copiado"; }
    catch { const c = J.querySelector("code"); c.className = ""; getSelection().selectAllChildren(c); b.textContent = "Segure o código para copiar"; }
    setTimeout(() => { b.textContent = "Copiar código Pix"; }, 4000);
  };
  $("#j-paguei").onclick = async e => {
    e.currentTarget.disabled = true;
    try { await Vivo.avisar(p.id, r.partes, "p", aviso(r, "pix")); solta(); obrigado(p, "pix"); }
    catch (x) { $("#j-paguei").disabled = false; erro(x.message === "ocupado" ? "O tempo da reserva acabou e outra pessoa ficou com este presente. Se você já pagou, fale com os noivos." : explica(x)); }
  };
  $("#j-desiste").onclick = async () => { try { if (r.partes.length) await Vivo.desistir(p.id, r.partes); } catch {} solta(); J.close(); };
}
function solta() { atual = null; poePar(ATUAL, null); pende(); }
function obrigado(p, jeito) {
  const inteiro = !(p.partes > 1) || situacao(p).s === "dado";
  mostra(`<div class="j"><div class="vitrine">${figura(p)}</div><div class="corpo"><h2 id="j-nome">Obrigado, de coração</h2>
  <p>${jeito === "loja" ? `Avisamos que você vai levar <b>${esc(p.nome)}</b>. ${p.modelo ? "O modelo que escolhemos está no link do presente. " : ""}Já saiu da lista, então ninguém dá repetido.` : p.livre ? "O seu presente e o seu recado já chegaram para nós." : inteiro ? `<b>${esc(p.nome)}</b> já saiu da lista e o seu aviso chegou para nós.` : `A sua parte de <b>${esc(p.nome)}</b> já entrou na conta e o seu aviso chegou para nós.`}</p>
  <p class="assina" style="color:var(--tijolo)"><b>Sarah &amp; Daniel</b></p><div class="acoes"><button type="button" class="botao" data-fecha>Voltar para a lista</button></div></div></div>`);
}
function pende() {
  const b = $("#pendente"); if (atual && !porId[atual.id].livre && Date.now() - atual.t > C.reservaMinutos * 60000 * 4) { atual = null; poePar(ATUAL, null); }
  b.hidden = !atual || J.open; if (atual) b.textContent = `Terminar o Pix de ${porId[atual.id].nome}`;
}
$("#pendente").onclick = () => { pagar(); pende(); };
J.addEventListener("close", pende);
atual = lePar(ATUAL); if (atual && !porId[atual.id]) atual = null;

// ---------- área dos noivos
const N = $("#noivos"); let quem = null, avisos = {};
async function pintaPainel() {
  if (!quem) return; try { avisos = await Vivo.noivos.avisos(); } catch { return; }
  const v = Object.entries(avisos).sort((a, b) => b[1].t - a[1].t), marca = a => { const x = Vivo.partesDe(a.item)[String(a.partes || "").split(",")[0]]; return porId[a.item]?.livre ? (a.jeito === "pix" ? "livre" : "") : x ? x.e : ""; };
  const fora = L.filter(p => situacao(p).s === "dado").length, pix = v.filter(([, a]) => a.jeito === "pix");
  $("#n-corpo").innerHTML = `<div class="somas"><div><b>${v.length}</b>${v.length === 1 ? "aviso" : "avisos"} de presente</div><div><b>${reais(pix.reduce((s, [, a]) => s + (+a.valor || 0), 0))}</b>avisados por Pix</div><div><b>${fora}</b>${fora === 1 ? "presente" : "presentes"} fora da lista</div></div>
  <p class="aviso-previa">O site não enxerga a conta do banco. Quando o Pix aparecer no extrato, toque em “Pix caiu”. Se não cair, devolva o presente para a lista.</p>
  <div>${v.length ? v.map(([k, a]) => { const p = porId[a.item] || { nome: a.item, img: "coracao" }, m = marca(a); return `<div class="recebido">${figura(p)}<div><p class="quem">${esc(a.nome)}</p><p>${esc(p.nome)}, ${reais(+a.valor || 0)} ${a.jeito === "loja" ? "(vai comprar e levar)" : `por Pix, código <b>${esc(a.txid)}</b>`} em ${new Date(a.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>${a.recado ? `<p><q>${esc(a.recado)}</q></p>` : ""}</div>
    <div class="bts">${m === "c" ? '<span class="pq ok" style="display:inline-grid;place-items:center">Conferido</span>' : m === "livre" ? "" : `<button type="button" class="pq ok" data-ok="${esc(k)}">${a.jeito === "loja" ? "Já recebemos" : "Pix caiu"}</button>`}${m === "c" ? "" : `<button type="button" class="pq" data-nao="${esc(k)}">${m === "livre" ? "Apagar aviso" : "Devolver para a lista"}</button>`}</div></div>`; }).join("") : '<p class="vazio">Nenhum presente ainda. Quando alguém avisar, aparece aqui.</p>'}</div>
  <div><h3 style="font:600 28px var(--serifa);margin:0 0 10px">Tirar ou devolver à mão</h3><div class="gerir">${L.filter(p => !p.livre).map(p => { const s = situacao(p).s; return `<div><span>${esc(p.nome)}</span><button type="button" class="pq" data-item="${p.id}" data-faz="${s === "dado" ? "" : "c"}">${s === "dado" ? "Devolver" : "Tirar"}</button></div>`; }).join("")}</div></div>`;
}
async function abrePainel() {
  N.hidden = false; document.body.style.overflow = "hidden"; site.inert = true;
  N.innerHTML = `<div class="cima"><h2>Área dos noivos</h2><button type="button" class="pq" id="n-sai">Voltar ao site</button></div><div class="painel" id="n-corpo"></div>`;
  $("#n-sai").onclick = () => { location.hash = "presentes"; };
  if (Vivo.real && !quem) {
    $("#n-corpo").innerHTML = '<p>Só vocês dois entram aqui, com a conta Google de vocês.</p><p class="erro" role="alert"></p><p><button type="button" class="botao" id="n-entra">Entrar com o Google</button></p>';
    $("#n-entra").onclick = async () => { try { quem = await Vivo.noivos.entrar(); pintaPainel(); } catch { N.querySelector(".erro").textContent = "Esta conta não tem acesso, ou a janela do Google foi fechada."; } };
  } else { quem = quem || "prévia"; pintaPainel(); }
}
function fechaPainel() { if (N.hidden) return; N.hidden = true; document.body.style.overflow = ""; site.inert = false; }
N.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const a = avisos[b.dataset.ok || b.dataset.nao];
  try {
    if (a) {
      const ps = String(a.partes || "").split(",").filter(Boolean), p = porId[a.item];
      if (b.dataset.ok) await Vivo.noivos.marcar(a.item, ps, "c");
      else { if (ps.length && p && !p.livre) await Vivo.noivos.marcar(a.item, ps, null); await Vivo.noivos.apagarAviso(b.dataset.nao); }
      pintaPainel();
    } else if (b.dataset.item) { await Vivo.noivos.marcar(b.dataset.item, nomes(porId[b.dataset.item]), b.dataset.faz || null); pintaPainel(); }
  } catch { alertaPainel("Não consegui salvar. Confira a internet e tente de novo."); }
});
const alertaPainel = t => { const p = document.createElement("p"); p.className = "erro"; p.textContent = t; $("#n-corpo").prepend(p); setTimeout(() => p.remove(), 6000); };
setInterval(() => { if (!N.hidden && !document.hidden) pintaPainel(); }, 20000);
const rota = () => location.hash === "#noivos" && !fechada ? abrePainel() : fechaPainel();
addEventListener("hashchange", rota);

desenha(); Vivo.ligar(); rota(); pende();
}
