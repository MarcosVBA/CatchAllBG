const icones = {
  1: '<path d="M13 2c1 4-2 5-1 8 1-1 2-2 2-4 4 3 6 6 5 10a7 7 0 0 1-14 0c0-3 2-6 5-9 0 3 1 4 2 4-1-4 1-6 1-9Z"/><path d="M12 21c-2-2-2-4 1-7 0 2 2 3 2 5a3 3 0 0 1-3 2Z"/>',
  2: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
  3: '<path d="M12 2 4 5v6c0 5 3 9 8 11 5-2 8-6 8-11V5Z"/><path d="m14 4-4 6 3 2-3 6"/>',
  4: '<circle cx="7" cy="8" r="3"/><circle cx="16" cy="7" r="2"/><circle cx="15" cy="16" r="4"/><circle cx="5" cy="17" r="1"/><path d="M7 3v1M20 12v1M9 19v2"/>',
  5: '<path d="m13 2-8 12h6l-1 8 9-13h-6Z"/>',
  6: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  7: '<path d="m9 15-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0"/><path d="m15 9 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/><path d="m8 16 8-8"/>',
};

const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function marcadorCondicao(condicao) {
  const nome = escapar(condicao.nome);
  const descricao = escapar(condicao.descricao);
  const icone = icones[condicao.id] ?? '<circle cx="12" cy="12" r="2"/>';
  return `<span class="marcador-condicao marcador-condicao-${Number(condicao.id)}" tabindex="0" role="img" aria-label="Condição: ${nome}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icone}</svg><span class="monstro-detalhes" hidden><span class="monstro-bloco"><b>${nome}</b><span>${descricao}</span></span></span></span>`;
}
