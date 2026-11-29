import { renderizarCartaMonstro } from "./carta-monstro.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderizarRival(opcao, rival, catalogo) {
  const equipe = rival.equipe.map(monstro => {
    const forma = catalogo.monstros.get(monstro.formaId);
    return forma ? `<li>${renderizarCartaMonstro(null, forma, monstro, catalogo)}</li>` : "";
  }).join("");
  return `<article class="opcao-rival"><div class="opcao-rival-cabecalho"><div><h3>${html(rival.nome)}</h3><span class="destaque">${rival.trofeus} ${rival.trofeus === 1 ? "troféu" : "troféus"}</span></div>
    <button type="button" class="botao-primario" data-acao="${html(opcao.id)}" aria-label="Desafiar ${html(rival.nome)}">Desafiar</button></div>
    ${equipe ? `<ul class="cartas-candidatos" aria-label="Equipe de ${html(rival.nome)}">${equipe}</ul>` : '<p class="opcao-rival-vazia">Nenhum monstro na equipe.</p>'}</article>`;
}
