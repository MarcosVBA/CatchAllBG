import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { marcadorCondicao } from "../interface/condicoes.mjs";

test("cada condição possui marcador próprio com nome e descrição acessíveis", async () => {
  const catalogo = await carregarCatalogo();
  const icones = new Set();
  for (const condicao of catalogo.condicoes.values()) {
    const marcador = marcadorCondicao(condicao);
    assert.match(marcador, new RegExp(`marcador-condicao-${condicao.id}`));
    assert.ok(marcador.includes(condicao.nome));
    assert.match(marcador, /tabindex="0" role="img" aria-label=/);
    icones.add(marcador.match(/<svg[\s\S]*<\/svg>/)[0]);
  }
  assert.equal(icones.size, catalogo.condicoes.size);
});
