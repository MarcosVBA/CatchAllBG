import { arteDaCarta } from "./imagens.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderizarCartaTreinador(opcao, treinador, catalogo) {
  const habilidades = treinador.cartas.map(id => catalogo.habilidades.get(id)).filter(Boolean);
  const blocos = treinador.sorte
    ? `<span class="treinador-beneficio"><span class="treinador-beneficio-titulo"><span aria-hidden="true">✦</span> Sorte</span><span class="treinador-efeito">Uma rerrolagem por tentativa de captura ou dado de habilidade. Não vale para ataques, condições ou passivas.</span></span>`
    : habilidades.map(h => `<span class="treinador-beneficio"><span class="treinador-beneficio-titulo"><span aria-hidden="true">✦</span> ${html(h.nome)}</span><span class="treinador-efeito">${html(h.efeito)}</span></span>`).join("");
  const abertura = opcao
    ? `<button type="button" class="carta carta-treinador" data-acao="${html(opcao.id)}" aria-label="Escolher treinador ${html(treinador.nome)}">`
    : `<div class="carta carta-treinador" tabindex="0" aria-label="Treinador ${html(treinador.nome)}">`;
  return `${abertura}
    <span class="treinador-topo"><span class="treinador-nome">${html(treinador.nome)}</span></span>
    <span class="treinador-arte">${arteDaCarta(treinador)}<span class="treinador-sem-arte">Arte ainda não disponível</span></span>
    <span class="treinador-faixa"><span>Treinador</span><span>#${html(treinador.id)}</span></span>
    <span class="treinador-face"><span class="treinador-rotulo">${treinador.sorte ? "Passiva" : "Habilidade inicial"}</span>${blocos}</span>
    <span class="monstro-detalhes" hidden>
      <span class="monstro-bloco"><b>${treinador.sorte ? "Passiva" : "Habilidade inicial"}</b>${treinador.sorte
        ? '<span class="tooltip-habilidade"><b>Sorte</b><span>Uma rerrolagem por tentativa de captura ou dado de habilidade. Não vale para ataques, condições ou passivas.</span></span>'
        : habilidades.map(h => `<span class="tooltip-habilidade"><b>${html(h.nome)}</b><span>${html(h.efeito)}</span></span>`).join("")}</span>
      ${treinador.descricao ? `<span class="carta-descricao">${html(treinador.descricao)}</span>` : ""}
    </span>
  </${opcao ? "button" : "div"}>`;
}
