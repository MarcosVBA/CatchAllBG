const desenhos = {
  energia: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  ofensiva: '<path d="M12 2 9 5v9l3 3 3-3V5z"/><path d="M7 16h10M12 17v4M10 22h4"/>',
  defesa: '<path d="M12 2 20 5v6c0 5-3 8-8 11-5-3-8-6-8-11V5z"/><path d="M12 6v12"/>',
  habilidade: '<path d="M12 2l2.4 6.7L21 11l-6.6 2.3L12 20l-2.4-6.7L3 11l6.6-2.3z"/><path d="M19 17v4m-2-2h4"/>',
  evolucao: '<path d="M5 17 12 8l7 9M12 8v13M8 5h8"/>',
  agua: '<path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
};

export function iconeCarta(nome) {
  const desenho = desenhos[nome];
  if (!desenho) return "";
  return `<svg class="icone-carta icone-${nome}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${desenho}</svg>`;
}

const paletas = {
  Fogo: ["#9e352a", "#ffe5d6", "#e7b59c"],
  Água: ["#176a9b", "#e1f4fb", "#9fcddd"],
  Grama: ["#39733c", "#ebf5dc", "#a7c997"],
  Rocha: ["#79583b", "#f3e8d8", "#c7ac89"],
  Inseto: ["#677522", "#f0f3d5", "#bec988"],
  Normal: ["#59616a", "#eceef0", "#b0b7bd"],
  Noturno: ["#34305d", "#eae7f5", "#a8a0c9"],
  Psíquico: ["#923e7b", "#f8e5f0", "#d3a5c5"],
  Voador: ["#427889", "#e3f1f1", "#9ec6cc"],
  Fada: ["#a94e68", "#fce8e9", "#dfabb6"],
  Raio: ["#805e08", "#fcf1cb", "#d9c477"],
};

export function paletaCarta(tipo) {
  const [cor, fundo, borda] = paletas[tipo] ?? paletas.Normal;
  return `--cor-elemento:${cor};--fundo-elemento:${fundo};--borda-elemento:${borda}`;
}
