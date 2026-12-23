// Código Pix (copia e cola) no padrão BR Code do Banco Central, com valor e identificador do presente.
window.Pix = (() => {
  const limpo = (s, n) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 .\-]/g, "").trim().slice(0, n);
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  function codigo({ chave, nome, cidade }, valor, txid) {
    const s = campo("00", "01")
      + campo("26", campo("00", "br.gov.bcb.pix") + campo("01", chave))
      + campo("52", "0000") + campo("53", "986") + campo("54", valor.toFixed(2))
      + campo("58", "BR") + campo("59", limpo(nome, 25)) + campo("60", limpo(cidade, 15))
      + campo("62", campo("05", txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***")) + "6304";
    return s + crc16(s);
  }
  // identificador: nome do presente + 4 letras sorteadas, para achar no extrato
  const id = item => (item.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 18) + Array.from(crypto.getRandomValues(new Uint8Array(4)), b => "ABCDEFGHJKMNPQRSTVWXYZ23456789"[b % 30]).join(""));
  function qr(texto) {
    const q = qrcode(0, "M"); q.addData(texto); q.make();
    const n = q.getModuleCount(); let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code do Pix" shape-rendering="crispEdges"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="#1c110b"/></svg>`;
  }
  return { codigo, crc16, id, qr };
})();
