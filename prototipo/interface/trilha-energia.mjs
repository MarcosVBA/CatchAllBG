const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function caminhoEnergia(origem, destino) {
  const inicio = Math.max(0, Math.min(35, origem));
  const fim = Math.max(0, Math.min(35, destino));
  const caminho = [inicio];
  const passo = Math.sign(fim - inicio);
  for (let valor = inicio; valor !== fim;) {
    valor += passo;
    caminho.push(valor);
  }
  return caminho;
}

export function renderizarTrilhaEnergia(combatentes) {
  if (combatentes.length !== 2) return "";
  const casas = Array.from({ length: 36 }, (_, indice) => {
    const valor = 35 - indice;
    const coluna = Math.floor(indice / 12);
    const posicao = indice % 12;
    const linha = posicao + 1;
    const marcadores = combatentes.filter(c => Math.max(0, Math.min(35, c.energia)) === valor)
      .map(c => `<span class="energia-cubo ${c.seu ? "energia-cubo-azul" : "energia-cubo-vermelho"}" aria-hidden="true"></span>`).join("");
    return `<span class="energia-casa${valor === 0 ? " energia-ko" : ""}" data-energia="${valor}" style="grid-column:${coluna + 1};grid-row:${linha}"><span class="energia-numero">${valor === 0 ? "K.O." : valor}</span><span class="energia-marcadores">${marcadores}</span></span>`;
  }).join("");
  const legenda = combatentes.map(c => `<span class="energia-legenda-item"><span class="energia-cubo ${c.seu ? "energia-cubo-azul" : "energia-cubo-vermelho"}" aria-hidden="true"></span><span>${c.seu ? "Você" : "Rival"} · ${escapar(c.nome)}: <b>${c.energia} / ${c.maxima}</b></span></span>`).join("");
  return `<section class="trilha-energia" aria-label="Trilha de energia"><div class="energia-cabecalho"><b>Energia</b><span>35 → K.O.</span></div><div class="energia-legenda">${legenda}</div><div class="energia-casas" aria-hidden="true">${casas}</div></section>`;
}
