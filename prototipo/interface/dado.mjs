const pontos = {
  1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};
const orientacoes = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
const faces = [["frente", 1], ["tras", 6], ["direita", 3], ["esquerda", 4], ["cima", 2], ["baixo", 5]];

export function renderizarDado(valor) {
  if (!Number.isInteger(valor) || valor < 1 || valor > 6) throw new RangeError("O resultado do dado deve ser de 1 a 6.");
  const [x, y] = orientacoes[valor];
  const lados = faces.map(([lado, numero]) => `<span class="dado-face dado-${lado}">${Array.from({ length: 9 }, (_, i) => `<span class="dado-ponto${pontos[numero].includes(i) ? " visivel" : ""}"></span>`).join("")}</span>`).join("");
  return `<span class="dado-cena" aria-hidden="true"><span class="dado-sombra"></span><span class="dado-queda"><span class="dado-cubo" style="--dado-x:${x}deg;--dado-y:${y}deg">${lados}</span></span></span>`;
}
