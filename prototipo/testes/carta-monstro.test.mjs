import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { renderizarCartaMonstro } from "../interface/carta-monstro.mjs";

test("a face da carta de revisão corresponde à usada na escolha do jogo", async () => {
  const catalogo = await carregarCatalogo();
  for (const monstro of catalogo.monstros.values()) {
    const escolha = renderizarCartaMonstro({ id: "escolha" }, monstro, null, catalogo);
    const revisao = renderizarCartaMonstro(null, monstro, null, catalogo);
    const conteudo = texto => texto.slice(texto.indexOf("\n"), texto.lastIndexOf("</span>") + "</span>".length);
    assert.equal(conteudo(revisao), conteudo(escolha), monstro.nome);
    assert.match(revisao, /tabindex="0"/);
    assert.match(escolha, /data-acao="escolha"/);
  }
});

test("a lista de melhorias se adapta à quantidade sem ocultar habilidades", async () => {
  const catalogo = await carregarCatalogo();
  const ecomare = catalogo.monstros.get(148);
  const uma = renderizarCartaMonstro(null, ecomare, null, catalogo);
  assert.match(uma, /<b>Melhoria<\/b>/);
  assert.match(uma, /<span>Marola<\/span>/);
  assert.doesNotMatch(uma, /1 · Marola/);
  const nenhuma = renderizarCartaMonstro(null, { ...ecomare, melhorias: [] }, null, catalogo);
  assert.doesNotMatch(nenhuma, /class="monstro-lista"/);
  assert.match(nenhuma, /class="monstro-fraqueza sem-melhorias"/);
  assert.match(uma, /class="monstro-fraqueza"/);
  const varias = renderizarCartaMonstro(null, catalogo.monstros.get(135), null, catalogo);
  assert.match(varias, /<b>Melhorias<\/b>/);
  assert.match(varias, /1 · /);
});
