import { test } from "node:test";
import { strict as assert } from "node:assert";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { renderizarCartaItem } from "../interface/carta-item.mjs";

test("cartas de itens exibem arte, efeito e momento de uso", async () => {
  const catalogo = await carregarCatalogo();
  const cura = renderizarCartaItem({ id: "item:2" }, catalogo.itens.get(2));
  assert.match(cura, /data-acao="item:2"/);
  assert.match(cura, /Super Cura/);
  assert.match(cura, /Item · Combate/);
  assert.match(cura, /itens\/2\.png/);
  assert.match(cura, /gasta o seu turno/);
  const mapa = renderizarCartaItem(null, catalogo.itens.get(4));
  assert.match(mapa, /Item · Preparação/);
  assert.match(mapa, /tabindex="0"/);
});
