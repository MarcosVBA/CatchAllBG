import test from "node:test";
import assert from "node:assert/strict";
import { carregarCatalogo } from "../../motor/catalogo/arquivo.mjs";
import { renderizarCartaHabilidade, tiposDaHabilidade } from "../interface/carta-habilidade.mjs";

test("habilidades mostram efeito completo, condição e contexto sem perder a seleção", async () => {
  const catalogo = await carregarCatalogo();
  for (const habilidade of catalogo.habilidades.values()) {
    const selecionavel = renderizarCartaHabilidade({ id: `carta:${habilidade.id}` }, habilidade, catalogo);
    const exibicao = renderizarCartaHabilidade(null, habilidade, catalogo);
    assert.match(selecionavel, new RegExp(`data-acao="carta:${habilidade.id}"`));
    assert.match(exibicao, /tabindex="0"/);
    assert.match(selecionavel, /class="monstro-detalhes" hidden/);
    assert.ok(selecionavel.includes(habilidade.nome));
    if (habilidade.condicao) assert.ok(selecionavel.includes(catalogo.condicoes.get(habilidade.condicao).nome));
  }
  const repeticao = renderizarCartaHabilidade({ id: "carta:3" }, catalogo.habilidades.get(3), catalogo, "Repete Atacar.", 3);
  assert.match(repeticao, /Repetição · Força 3/);
  assert.match(repeticao, /Repete Atacar\./);
  assert.doesNotMatch(repeticao.split('<span class="monstro-detalhes"')[0], /Repete Atacar\./);
  assert.match(repeticao, /Repita o efeito da sua ação/);
});

test("tipos distinguem ataque, defesa, cura condicional e repetição", async () => {
  const catalogo = await carregarCatalogo();
  const tipos = id => tiposDaHabilidade(catalogo.habilidades.get(id));
  assert.deepEqual(tipos(1), ["Ataque"]);
  assert.deepEqual(tipos(5), ["Ataque rápido"]);
  assert.deepEqual(tipos(15), ["Defesa"]);
  assert.deepEqual(tipos(17), ["Defesa", "Cura possível"]);
  assert.deepEqual(tipos(7), ["Ataque", "Cura possível"]);
  assert.deepEqual(tipos(3), ["Repetição"]);
  assert.deepEqual(tipos(13), ["Condição"]);
});
