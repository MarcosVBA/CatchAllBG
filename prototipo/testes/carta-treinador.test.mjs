import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { renderizarCartaTreinador } from "../interface/carta-treinador.mjs";

test("cartas de treinador apresentam o benefício correto e podem ser selecionadas", async () => {
  const catalogo = await carregarCatalogo();
  for (const treinador of catalogo.treinadores.values()) {
    const carta = renderizarCartaTreinador({ id: `treinador:${treinador.id}` }, treinador, catalogo);
    const lateral = renderizarCartaTreinador(null, treinador, catalogo);
    assert.match(carta, new RegExp(`data-acao="treinador:${treinador.id}"`));
    assert.ok(carta.includes(treinador.nome));
    assert.match(lateral, /^<div class="carta carta-treinador"/);
    assert.match(lateral, /tabindex="0"/);
    assert.doesNotMatch(lateral, /data-acao=/);
    assert.doesNotMatch(carta, /treinador-emblema/);
    assert.match(carta, /class="monstro-detalhes" hidden/);
    if (treinador.descricao) assert.ok(carta.includes(treinador.descricao));
    assert.equal(lateral.slice(lateral.indexOf("\n")), carta.slice(carta.indexOf("\n")).replace(/<\/button>$/, "</div>"));
    if (treinador.sorte) assert.match(carta, /Sorte[\s\S]*rerrolagem/);
    else for (const id of treinador.cartas) assert.ok(carta.includes(catalogo.habilidades.get(id).nome));
  }
});
