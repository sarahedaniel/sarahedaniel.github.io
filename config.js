// AJUSTES DO SITE: tudo o que muda fica aqui.
window.CONFIG = {
  previa: false,                      // true mostra os avisos da prévia; vira false quando o site for ao ar
  data: "2027-10-03",
  hora: "15h30",
  pix: {
    chave: "+5531975537486",          // celular com +55. Aceita também chave aleatória, e-mail ou CPF
    nome: "DANIEL CESAR DE PAULA",    // até 25 letras, sem acento
    titular: "Daniel César de Paula", // como o nome aparece para o convidado
    cidade: "BETIM"                   // até 15 letras, sem acento
  },
  reservaMinutos: 30,                 // tempo que o presente fica guardado para quem está pagando
  // Banco de dados ao vivo (Firebase, plano grátis). Vazio = modo prévia, só neste navegador.
  banco: { url: "", apiKey: "", authDomain: "" }
};

// Endereço com ?ver no fim: mostra a escolha e o Pix só para os noivos testarem, sem reservar para ninguém.
if (new URLSearchParams(location.search).has("ver")) window.CONFIG.previa = true;
