const categorias = {
  iniciativa: ["✦", "Preparação"], "ciclo-iniciado": ["◷", "Novo ciclo"],
  "dado-captura": ["⚄", "Dado de captura"], fuga: ["↗", "Fuga"],
  captura: ["✦", "Captura"], "trilha-esgotada": ["⌁", "Trilha esgotada"],
  "captura-sem-monstros": ["⌁", "Trilhas esgotadas"], melhoria: ["✧", "Melhoria"],
  evolucao: ["↑", "Evolução"], "item-comprado": ["◆", "Item adquirido"],
  "item-consumido": ["◆", "Item usado"], "monstro-removido": ["↗", "Equipe"],
  "duelo-iniciado": ["⚔", "Duelo"], "rodada-iniciada": ["⚔", "Rodada"],
  "cartas-reveladas": ["▣", "Jogadas reveladas"], rolagem: ["⚄", "Rolagem"],
  dano: ["−", "Dano"], cura: ["✚", "Recuperação"], bloqueio: ["⬡", "Bloqueio"], "dano-negado": ["⬡", "Dano negado"],
  "vantagem-de-forca": ["⚔", "Vantagem de força"],
  "condicao-aplicada": ["✹", "Condição aplicada"], "condicao-removida": ["✧", "Condição encerrada"],
  "efeito-ativado": ["✦", "Efeito"], "acao-cancelada": ["⊘", "Ação cancelada"],
  "maos-renovadas": ["↻", "Mãos renovadas"], "rodada-vencida": ["★", "Rodada vencida"],
  "repetir-rodada": ["↻", "Empate"], "dados-de-desempate": ["⚄", "Desempate"],
  "limite-da-rodada": ["◷", "Limite da rodada"], "equipe-esgotada": ["★", "Equipe esgotada"],
  "duelo-encerrado": ["★", "Duelo vencido"], "desempate-iniciado": ["⚔", "Desempate"],
  "partida-encerrada": ["★", "Fim de partida"],
};

export function apresentacaoEvento(evento, participantes) {
  const [icone, rotulo] = categorias[evento.tipo] ?? ["•", "Acontecimento"];
  // Os eventos de duelo já carregam IDs globais; não confundir com lados 0 e 1.
  const ids = Number.isInteger(evento.jogador) ? [evento.jogador] : (evento.participantes ?? []);
  const jogadores = [...new Set(ids)].filter(id => Number.isInteger(id) && id >= 0 && id < 4 && participantes[id])
    .map(id => ({ id, nome: participantes[id].nome }));
  return { icone, rotulo, jogadores };
}

const acoes = {
  captura: ["capturou"], fuga: ["fugiu"], melhoria: ["aplicou"], evolucao: ["evoluiu para"],
  "item-comprado": ["comprou"], "item-consumido": ["usou"], "monstro-removido": ["saiu da equipe"],
  dano: ["perdeu"], cura: ["recuperou"], bloqueio: ["bloqueou"],
  "condicao-aplicada": ["foi aplicada"], "condicao-removida": ["saiu de"],
  "efeito-ativado": ["ativou"], "acao-cancelada": ["cancelou a ação"],
  "rodada-vencida": ["venceu a rodada"], "duelo-encerrado": ["venceu o duelo", "ganhou um troféu"],
  "equipe-esgotada": ["venceu"], "partida-encerrada": ["venceu a partida"],
};
const escapar = valor => String(valor).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function destacarEvento(texto, evento, catalogo) {
  const ids = [evento.monstroId, ...(evento.tipo === "evolucao" ? [evento.antes] : []), ...(evento.monstros ?? [])];
  const termos = [...ids.map(id => catalogo.monstros.get(id)?.nome), ...(acoes[evento.tipo] ?? [])]
    .filter(termo => typeof termo === "string" && termo.length > 0);
  if (!termos.length) return escapar(texto);
  const alternativas = [...new Set(termos)].sort((a, b) => b.length - a.length)
    .map(termo => termo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const padrao = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternativas})(?![\\p{L}\\p{N}])`, "gu");
  let resultado = "", inicio = 0;
  for (const trecho of texto.matchAll(padrao)) {
    resultado += escapar(texto.slice(inicio, trecho.index)) + `<strong>${escapar(trecho[0])}</strong>`;
    inicio = trecho.index + trecho[0].length;
  }
  return resultado + escapar(texto.slice(inicio));
}
