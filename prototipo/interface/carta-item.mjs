import { arteDaCarta } from "./imagens.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderizarCartaItem(opcao, item) {
  const quando = [1, 2, 3].includes(item.id) ? "Combate" : "Preparação";
  const abertura = opcao
    ? `<button type="button" class="carta carta-item" data-acao="${html(opcao.id)}" aria-label="Usar item ${html(item.nome)}">`
    : `<div class="carta carta-item" tabindex="0" aria-label="Item ${html(item.nome)}">`;
  return `${abertura}<span class="item-topo"><span class="item-nome">${html(item.nome)}</span></span>
    <span class="item-arte">${arteDaCarta(item)}<span class="item-sem-arte">Arte ainda não disponível</span></span>
    <span class="item-faixa"><span>Item · ${quando}</span><span>#${html(item.id)}</span></span>
    <span class="item-face"><span class="item-rotulo">${item.unico ? "Uso único" : "Item"}</span><span class="item-efeito">${html(item.efeito)}</span></span>
    <span class="monstro-detalhes" hidden><span class="monstro-bloco"><b>Item · ${quando}</b><span>${html(item.efeito)}</span></span></span>
  </${opcao ? "button" : "div"}>`;
}
