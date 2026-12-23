// Área dos noivos: fica numa página separada de propósito. Só aqui aparece texto escrito por convidado,
// e só aqui entra código do Google (o login). A página do Pix não tem nenhum dos dois.
{
const L = window.PRESENTES, $ = s => document.querySelector(s), N = $("#noivos");
const porId = new Map(L.map(p => [p.id, p]));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const reais = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: v % 1 ? 2 : 0 });
const figura = p => `<img src="itens/${esc(p.img)}.webp" width="420" height="420" alt="">`;
const nomes = p => Array.from({ length: p.partes || 1 }, (_, i) => "p" + (i + 1));
const dado = p => !p.livre && nomes(p).every(n => { const c = Vivo.partesDe(p.id)[n]; return c && c.e !== "r"; });
// partes que são mesmo deste aviso: quem diz é o banco (campo a), não o texto que o convidado mandou
const partesDo = k => porId.has(avisos[k]?.item) ? Object.entries(Vivo.partesDe(avisos[k].item)).filter(([, c]) => c && c.a === k && c.e !== "r") : [];
let quem = null, avisos = {};

async function pinta() {
  if (!quem || document.hidden) return;
  try { avisos = await Vivo.noivos.avisos(); } catch { return; }
  const v = Object.entries(avisos).sort((a, b) => b[1].t - a[1].t), pix = v.filter(([, a]) => a.jeito === "pix"), fora = L.filter(dado).length;
  const porPessoa = {}; v.forEach(([, a]) => { porPessoa[a.u] = (porPessoa[a.u] || 0) + 1; });
  $("#n-corpo").innerHTML = `<div class="somas"><div><b>${v.length}</b>${v.length === 1 ? "aviso" : "avisos"} de presente</div><div><b>${reais(pix.reduce((s, [, a]) => s + (+a.valor || 0), 0))}</b>avisados por Pix</div><div><b>${fora}</b>${fora === 1 ? "presente" : "presentes"} fora da lista</div></div>
  <p class="aviso-previa">O site não enxerga a conta do banco. Quando o Pix aparecer no extrato, toque em “Pix caiu”. Se não cair, devolva o presente para a lista.</p>
  <div>${v.length ? v.map(([k, a]) => {
    const p = porId.get(a.item) || { nome: a.item, img: "coracao" }, ps = partesDo(k), ok = ps.length && ps.every(([, c]) => c.e === "c"), n = porPessoa[a.u];
    return `<div class="recebido">${figura(p)}<div><p class="quem">${esc(a.nome)}</p><p>${esc(p.nome)}${p.partes > 1 && ps.length ? ` (${ps.length} de ${p.partes} partes)` : ""}, ${reais(+a.valor || 0)} ${a.jeito === "loja" ? "(vai comprar e levar)" : `por Pix, código <b>${esc(a.txid)}</b>`} em ${new Date(+a.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>${a.recado ? `<p><q>${esc(a.recado)}</q></p>` : ""}${!p.livre && !ps.length ? "<p>Este aviso não está segurando nenhum presente.</p>" : ""}</div>
    <div class="bts">${ok ? '<span class="pq ok" style="display:inline-grid;place-items:center">Conferido</span>' : ps.length ? `<button type="button" class="pq ok" data-ok="${esc(k)}">${a.jeito === "loja" ? "Já recebemos" : "Pix caiu"}</button>` : ""}${ok ? "" : `<button type="button" class="pq" data-nao="${esc(k)}">${ps.length ? "Devolver para a lista" : "Apagar aviso"}</button>`}${n >= 4 && !ok ? `<button type="button" class="pq" data-todos="${esc(k)}">Desfazer os ${n} desta pessoa</button>` : ""}</div></div>`; }).join("") : '<p class="vazio">Nenhum presente ainda. Quando alguém avisar, aparece aqui.</p>'}</div>
  <div><h3 style="font:600 28px var(--serifa);margin:0 0 10px">Tirar ou devolver à mão</h3><div class="gerir">${L.filter(p => !p.livre).map(p => `<div><span>${esc(p.nome)}</span><button type="button" class="pq" data-item="${p.id}" data-faz="${dado(p) ? "" : "c"}">${dado(p) ? "Devolver" : "Tirar"}</button></div>`).join("")}</div></div>`;
}
const diz = t => { const p = document.createElement("p"); p.className = "erro"; p.textContent = t; $("#n-corpo").prepend(p); setTimeout(() => p.remove(), 6000); };
async function desfaz(k) { // devolve só o que é deste aviso e ainda não foi conferido
  const ps = partesDo(k).filter(([, c]) => c.e !== "c").map(([n]) => n);
  if (ps.length) await Vivo.noivos.marcar(avisos[k].item, ps, null);
  await Vivo.noivos.apagarAviso(k);
}
N.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return; const { ok, nao, todos, item, faz } = b.dataset;
  try {
    if (ok) await Vivo.noivos.marcar(avisos[ok].item, partesDo(ok).map(([n]) => n), "c", ok);
    else if (nao) await desfaz(nao);
    else if (todos) {
      if (b.dataset.certeza !== "1") { b.dataset.certeza = "1"; b.textContent = "Tem certeza? Toque de novo"; return; }
      const u = avisos[todos].u; for (const k of Object.keys(avisos)) if (avisos[k].u === u && !partesDo(k).some(([, c]) => c.e === "c")) await desfaz(k);
    }
    else if (item) await Vivo.noivos.marcar(item, nomes(porId.get(item)), faz || null);
    else return;
    pinta();
  } catch { diz("Não consegui salvar. Confira a internet e tente de novo."); }
});

document.body.style.overflow = "hidden";
N.innerHTML = '<div class="cima"><h2>Área dos noivos</h2><button type="button" class="pq" id="n-sai">Voltar ao site</button></div><div class="painel" id="n-corpo"></div>';
$("#n-sai").onclick = async () => { try { if (quem) await Vivo.noivos.sair(); } catch {} location.href = "./#presentes"; };
if (Vivo.real) {
  $("#n-corpo").innerHTML = '<p>Só vocês dois entram aqui, com a conta Google de vocês.</p><p class="erro" role="alert"></p><p><button type="button" class="botao" id="n-entra">Entrar com o Google</button></p>';
  Vivo.noivos.prepara().catch(() => {});
  $("#n-entra").onclick = async () => { try { quem = await Vivo.noivos.entrar(); $("#n-sai").textContent = "Sair"; pinta(); } catch { N.querySelector(".erro").textContent = "Esta conta não tem acesso, ou a janela do Google foi fechada."; } };
} else { quem = "prévia"; pinta(); }
Vivo.ouvir(() => { if (quem && !N.querySelector("[data-certeza]")) pinta(); });
setInterval(() => { if (!N.querySelector("[data-certeza]")) pinta(); }, 20000);
Vivo.ligar();
}
