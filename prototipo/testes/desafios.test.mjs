import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { renderizarRival } from "../interface/desafios.mjs";

test("rival apresenta equipe, melhorias e ação de desafio independente", async () => {
  const catalogo = await carregarCatalogo();
  const rival = { nome: "<Rival>", trofeus: 1, equipe: [{ monstroId: 1, formaId: 1, melhorias: 2 }] };
  const resultado = renderizarRival({ id: "desafio:1" }, rival, catalogo);
  assert.match(resultado, /&lt;Rival&gt;/);
  assert.match(resultado, /data-acao="desafio:1"/);
  assert.match(resultado, /data-monstro="1"/);
  assert.match(resultado, /2 pontos de melhoria aplicados/);
  assert.ok(resultado.indexOf("</button>") < resultado.indexOf("data-monstro=\"1\""));
});
