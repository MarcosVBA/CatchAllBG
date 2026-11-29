import test from "node:test";
import assert from "node:assert/strict";
import { caminhoEnergia, renderizarTrilhaEnergia } from "../interface/trilha-energia.mjs";

test("trilha mostra todas as casas e os dois marcadores na mesma posição", () => {
  const trilha = renderizarTrilhaEnergia([
    { nome: "<Azul>", energia: 12, maxima: 30, seu: true },
    { nome: "Rival", energia: 12, maxima: 35, seu: false },
  ]);
  assert.equal((trilha.match(/class="energia-casa(?: energia-ko)?"/g) ?? []).length, 36);
  assert.match(trilha, /&lt;Azul&gt;: 12 de 30 de energia/);
  assert.doesNotMatch(trilha, /energia-legenda|35 → K\.O\./);
  assert.match(trilha, /energia-numero">12<\/span><span class="energia-marcadores"><span class="energia-cubo energia-cubo-azul"[^>]*><\/span><span class="energia-cubo energia-cubo-vermelho"/);
  assert.match(trilha, /energia-numero">K\.O\.<\/span>/);
});

test("percurso segue casas consecutivas nos dois sentidos", () => {
  assert.deepEqual(caminhoEnergia(25, 22), [25, 24, 23, 22]);
  assert.deepEqual(caminhoEnergia(22, 25), [22, 23, 24, 25]);
  assert.deepEqual(caminhoEnergia(13, 10), [13, 12, 11, 10]);
  assert.deepEqual(caminhoEnergia(4, 4), [4]);
});

test("todas as colunas mantêm os valores maiores acima", () => {
  const trilha = renderizarTrilhaEnergia([{ nome: "A", energia: 24, maxima: 30, seu: true }, { nome: "B", energia: 23, maxima: 30, seu: false }]);
  assert.match(trilha, /data-energia="24" style="grid-column:1;grid-row:12"/);
  assert.match(trilha, /data-energia="23" style="grid-column:2;grid-row:1"/);
  assert.match(trilha, /data-energia="12" style="grid-column:2;grid-row:12"/);
  assert.match(trilha, /data-energia="11" style="grid-column:3;grid-row:1"/);
});

test("zero coloca o marcador em K.O. e sem dois combatentes não mostra trilha", () => {
  assert.equal(renderizarTrilhaEnergia([]), "");
  const trilha = renderizarTrilhaEnergia([{ nome: "A", energia: 0, maxima: 24, seu: true }, { nome: "B", energia: 35, maxima: 35, seu: false }]);
  assert.match(trilha, /energia-numero">K\.O\.<\/span><span class="energia-marcadores"><span class="energia-cubo energia-cubo-azul"/);
});
