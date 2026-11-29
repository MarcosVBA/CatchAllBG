import test from "node:test";
import assert from "node:assert/strict";
import { renderizarDado } from "../interface/dado.mjs";

test("dado tridimensional contém seis faces e orientação para cada resultado", () => {
  const orientacoes = ["0deg;--dado-y:0deg", "-90deg;--dado-y:0deg", "0deg;--dado-y:-90deg", "0deg;--dado-y:90deg", "90deg;--dado-y:0deg", "0deg;--dado-y:180deg"];
  for (let resultado = 1; resultado <= 6; resultado++) {
    const dado = renderizarDado(resultado);
    assert.equal((dado.match(/class="dado-face /g) ?? []).length, 6);
    assert.ok(dado.includes(`--dado-x:${orientacoes[resultado - 1]}`));
    assert.equal((dado.match(/dado-ponto visivel/g) ?? []).length, 21);
  }
  assert.throws(() => renderizarDado(7), RangeError);
});
