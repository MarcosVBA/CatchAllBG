import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { marcadoresMelhoria, renderizarCartaMonstro } from "../interface/carta-monstro.mjs";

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

test("marcadores indicam pontos aplicados também no tooltip da carta", async () => {
  const catalogo = await carregarCatalogo();
  const monstro = catalogo.monstros.get(1);
  const carta = renderizarCartaMonstro(null, monstro, { monstroId: 1, melhorias: 2 }, catalogo);
  assert.equal((marcadoresMelhoria(2).match(/class="melhoria-estrela"/g) ?? []).length, 2);
  assert.equal((carta.match(/aria-label="2 pontos de melhoria aplicados"/g) ?? []).length, 2);
  assert.doesNotMatch(marcadoresMelhoria(0), /melhoria-estrela|0 melhorias/);
  assert.match(marcadoresMelhoria(0), /aria-label="0 pontos de melhoria aplicados"/);
  assert.match(marcadoresMelhoria(15), /\+3/);
});

test("a lista de melhorias se adapta à quantidade sem ocultar habilidades", async () => {
  const catalogo = await carregarCatalogo();
  const ecomare = catalogo.monstros.get(148);
  const uma = renderizarCartaMonstro(null, ecomare, null, catalogo);
  assert.match(uma, /<b>Melhoria<\/b>/);
  assert.match(uma, /<span>Mergulho Restaurador<\/span>/);
  assert.doesNotMatch(uma, /1 · Mergulho Restaurador/);
  const nenhuma = renderizarCartaMonstro(null, { ...ecomare, melhorias: [] }, null, catalogo);
  assert.doesNotMatch(nenhuma, /class="monstro-lista"/);
  assert.match(nenhuma, /class="monstro-fraqueza sem-melhorias"/);
  assert.match(uma, /class="monstro-fraqueza"/);
  const varias = renderizarCartaMonstro(null, catalogo.monstros.get(135), null, catalogo);
  assert.match(varias, /<b>Melhorias<\/b>/);
  assert.match(varias, /1 · /);
});

test("evoluções mostram as habilidades herdadas da forma anterior", async () => {
  const catalogo = await carregarCatalogo();
  const carta = renderizarCartaMonstro(null, catalogo.monstros.get(152), null, catalogo);
  assert.match(carta, /Marola Cintilante <small>· herdada<\/small>/);
  assert.match(carta, /Seiva Clara <small>· herdada<\/small>/);
  assert.doesNotMatch(carta, /Bolha de água/);
  assert.match(carta, /Guarda de Âmbar <small>· melhoria<\/small>/);
});
