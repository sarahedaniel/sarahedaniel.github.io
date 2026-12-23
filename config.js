// AJUSTES DO SITE: tudo o que muda fica aqui.
window.CONFIG = {
  aberta: false,                      // false = os convidados veem tudo, mas ainda não escolhem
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
  // Esta chave é pública por natureza: quem protege a lista são as regras do banco.
  banco: { url: "https://sarahedaniel-93bb8-default-rtdb.firebaseio.com", apiKey: "AIzaSyDlQzX3cC8q_rbqkrGrEEe5s__kUpF_WoE", authDomain: "sarahedaniel-93bb8.firebaseapp.com" }
};

// Endereço com ?ver no fim: abre a escolha para os noivos antes de liberar para todo mundo.
if (new URLSearchParams(location.search).has("ver")) window.CONFIG.aberta = true;
