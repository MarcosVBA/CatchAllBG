import { lerCatalogo, TABELAS } from "../motor/catalogo/index.mjs";
import { renderizarCartaMonstro } from "../prototipo/interface/carta-monstro.mjs";
import { revelarArteCarregada } from "../prototipo/interface/imagens.mjs";

document.addEventListener("load", revelarArteCarregada, true);
try {
  const textos = await Promise.all(TABELAS.map(async nome => {
    const resposta = await fetch(`../cartas/${nome}.csv`);
    if (!resposta.ok) throw new Error(`Não foi possível carregar ${nome}.csv.`);
    return [nome, await resposta.text()];
  }));
  const catalogo = lerCatalogo(Object.fromEntries(textos));
  document.getElementById("cartas").innerHTML = [...catalogo.monstros.values()]
    .map(monstro => `<div class="escala">${renderizarCartaMonstro(null, monstro, null, catalogo)}</div>`).join("");
} catch (erro) {
  document.getElementById("erro").textContent = erro.message;
}
