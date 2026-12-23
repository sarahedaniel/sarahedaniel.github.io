// Lista ao vivo: guarda quem reservou o quê e avisa todo mundo que está com o site aberto.
// Com o banco configurado em config.js usa o Firebase; sem ele, funciona só neste navegador (prévia).
// Marcas de cada parte de um presente: r = reservado (pagando), p = pago segundo o convidado,
// l = vai comprar e levar, c = conferido pelos noivos.
window.Vivo = (() => {
  const B = window.CONFIG.banco, ESPERA = window.CONFIG.reservaMinutos * 60000;
  const ouvintes = [], AGORA = { ".sv": "timestamp" }, MAIS1 = { ".sv": { increment: 1 } };
  let itens = {}, ligado = false;
  const avisa = mudou => ouvintes.forEach(f => f(itens, mudou, ligado));
  const vale = c => c && (c.e !== "r" || Date.now() - c.t < ESPERA);
  function aplica(caminho, dado, junta) { // devolve o presente que mudou, ou null se mudou mais de um
    if (junta) { // o Firebase junta várias mudanças num aviso só, com chaves como "sofa/p1"
      const ids = new Set(Object.entries(dado || {}).map(([k, v]) => aplica(caminho + "/" + k, v)));
      return ids.size === 1 ? [...ids][0] : null;
    }
    const p = caminho.split("/").filter(Boolean); if (p.includes("__proto__")) return undefined;
    if (!p.length) { itens = dado || {}; return null; }
    let o = itens;
    p.slice(0, -1).forEach(k => { o = o[k] = o[k] || {}; });
    const k = p[p.length - 1];
    dado === null ? delete o[k] : o[k] = dado;
    return p[0];
  }

  // ---------- prévia: neste navegador, com as abas conversando entre si
  function Local() {
    let mem = {}, meu = "eu";
    const le = k => { try { return JSON.parse(localStorage.getItem("sd-" + k)) || mem[k] || {}; } catch { return mem[k] || {}; } };
    const poe = (k, v) => { mem[k] = v; try { localStorage.setItem("sd-" + k, JSON.stringify(v)); } catch {} };
    const canal = "BroadcastChannel" in window ? new BroadcastChannel("sd-lista") : { postMessage() {} };
    const recarrega = () => { itens = le("itens"); ligado = true; avisa(null); };
    canal.onmessage = recarrega;
    const grava = (itensNovos) => { poe("itens", itensNovos); canal.postMessage(1); recarrega(); };
    try { meu = sessionStorage.getItem("sd-eu") || String(Math.random()).slice(2); sessionStorage.setItem("sd-eu", meu); } catch {}
    return {
      ligar: recarrega,
      eu: async () => meu,
      async reservar(id, partes) {
        const a = le("itens"), x = a[id] = a[id] || {};
        if (partes.some(n => vale(x[n]))) throw new Error("ocupado");
        partes.forEach(n => { x[n] = { e: "r", u: meu, t: Date.now() }; }); grava(a);
      },
      async desistir(id, partes) { const a = le("itens"); partes.forEach(n => { if (a[id]) delete a[id][n]; }); grava(a); },
      async avisar(id, partes, marca, dados) {
        const a = le("itens"), v = le("avisos"), k = Date.now() + String(Math.random()).slice(2, 6); partes.forEach(n => { (a[id] = a[id] || {})[n] = { e: marca, u: meu, t: Date.now(), a: k }; });
        v[k] = { ...dados, item: id, partes: partes.join(","), u: meu, t: Date.now() }; poe("avisos", v); grava(a);
      },
      noivos: { prepara: async () => {}, entrar: async () => "prévia", sair: async () => {}, avisos: async () => le("avisos"),
        async marcar(id, partes, marca, aviso) { const a = le("itens"); a[id] = a[id] || {}; partes.forEach(n => { marca ? a[id][n] = { e: marca, u: "noivos", t: Date.now(), ...(aviso ? { a: aviso } : {}) } : delete a[id][n]; }); grava(a); },
        async apagarAviso(k) { const v = le("avisos"); delete v[k]; poe("avisos", v); } }
    };
  }

  // ---------- no ar: Firebase Realtime Database
  function Firebase() {
    let ficha = null, uid = null, vence = 0, admin = null, login = null, pronto = null, fonte = null;
    const url = (c, f) => `${B.url.replace(/\/$/, "")}/${c}.json${f ? "?auth=" + f : ""}`;
    async function entrarAnonimo() {
      if (ficha && Date.now() < vence) return ficha;
      let r = null; try { r = localStorage.getItem("sd-ficha"); } catch {}
      if (r) {
        const x = await fetch(`https://securetoken.googleapis.com/v1/token?key=${B.apiKey}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=refresh_token&refresh_token=" + encodeURIComponent(r) });
        if (x.ok) { const j = await x.json(); ficha = j.id_token; uid = j.user_id; vence = Date.now() + 3e6; return ficha; }
      }
      const x = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${B.apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"returnSecureToken":true}' });
      if (!x.ok) throw new Error("rede");
      const j = await x.json(); ficha = j.idToken; uid = j.localId; vence = Date.now() + 3e6;
      try { localStorage.setItem("sd-ficha", j.refreshToken); } catch {}
      return ficha;
    }
    async function manda(caminho, corpo, f) {
      const r = await fetch(url(caminho, f), { method: "PATCH", body: JSON.stringify(corpo) });
      if (r.status === 401 || r.status === 403) throw new Error("ocupado");
      if (!r.ok) throw new Error("rede");
    }
    function escuta() {
      if (fonte) fonte.close();
      fonte = new EventSource(url("itens"));
      const chega = junta => e => { const m = JSON.parse(e.data); ligado = true; avisa(aplica(m.path, m.data, junta)); };
      fonte.addEventListener("put", chega(false)); fonte.addEventListener("patch", chega(true));
      fonte.onerror = () => { ligado = false; avisa(undefined); };
    }
    const ficha2 = async () => admin.currentUser.getIdToken();
    return {
      ligar() {
        escuta(); let tm;
        document.addEventListener("visibilitychange", () => { // libera a conexão de quem deixou a aba esquecida
          clearTimeout(tm);
          if (document.hidden) tm = setTimeout(() => { fonte.close(); fonte = null; }, 120000); else if (!fonte || fonte.readyState === 2) escuta();
        });
      },
      eu: async () => { await entrarAnonimo(); return uid; },
      // toda gravação de convidado soma 1 em uso/<ele>; as regras exigem isso e param em 40
      async reservar(id, partes) { const f = await entrarAnonimo(); await manda("", { ...Object.fromEntries(partes.map(n => [`itens/${id}/${n}`, { e: "r", u: uid, t: AGORA }])), ["uso/" + uid]: MAIS1 }, f); },
      async desistir(id, partes) { const f = await entrarAnonimo(); await manda("", { ...Object.fromEntries(partes.map(n => [`itens/${id}/${n}`, null])), ["uso/" + uid]: MAIS1 }, f); },
      async avisar(id, partes, marca, dados) {
        const f = await entrarAnonimo(), k = Date.now().toString(36) + Math.random().toString(36).slice(2, 10), c = {};
        partes.forEach(n => { c[`itens/${id}/${n}`] = { e: marca, u: uid, t: AGORA, a: k }; }); c["uso/" + uid] = MAIS1;
        c["avisos/" + k] = { ...dados, item: id, partes: partes.join(","), u: uid, t: AGORA };
        await manda("", c, f);
      },
      noivos: {
        // carrega o login antes do toque: o iPhone só abre a janela do Google se ela vier direto do toque
        prepara: () => pronto = pronto || (async () => {
          const o = "https://www.gstatic.com/firebasejs/10.12.2/";
          const [{ initializeApp }, A] = await Promise.all([import(o + "firebase-app.js"), import(o + "firebase-auth.js")]);
          admin = A.getAuth(initializeApp({ apiKey: B.apiKey, authDomain: B.authDomain }));
          await A.setPersistence(admin, A.browserSessionPersistence); // fechou a aba, saiu da conta
          login = A;
        })().catch(e => { pronto = null; throw e; }),
        async entrar() {
          if (!login) await this.prepara();
          const g = new login.GoogleAuthProvider(); g.setCustomParameters({ prompt: "select_account" });
          await login.signInWithPopup(admin, g);
          const cat = {}; window.PRESENTES.forEach(p => { cat[p.id] = {}; if (p.livre) cat[p.id].livre = true; else { for (let n = 1; n <= (p.partes || 1); n++) cat[p.id]["p" + n] = true; } });
          const r = await fetch(url("catalogo", await ficha2()), { method: "PUT", body: JSON.stringify(cat) });
          if (!r.ok) { await login.signOut(admin); throw new Error("sem acesso"); } // conta de fora: sai na hora
          return admin.currentUser.email;
        },
        async sair() { if (login) await login.signOut(admin); },
        async avisos() { const r = await fetch(url("avisos", await ficha2())); if (!r.ok) throw new Error("sem acesso"); return (await r.json()) || {}; },
        async marcar(id, partes, marca, aviso) { await manda("itens/" + encodeURIComponent(id), Object.fromEntries(partes.map(n => [n, marca ? { e: marca, u: "noivos", t: AGORA, ...(aviso ? { a: aviso } : {}) } : null])), await ficha2()); },
        async apagarAviso(k) { await manda("avisos", { [k]: null }, await ficha2()); }
      }
    };
  }
  const real = !!(B.url && B.apiKey), dono = real ? Firebase() : Local();
  return { ...dono, real, vale, ouvir: f => ouvintes.push(f), partesDe: id => itens[id] || {} };
})();
