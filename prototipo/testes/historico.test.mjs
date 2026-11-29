import test from "node:test";
import assert from "node:assert/strict";
import { apresentacaoEvento, destacarEvento } from "../interface/historico.mjs";

const participantes = ["Você", "Brasa", "Muralha", "Faísca"].map(nome => ({ nome }));

test("identifica jogadores pelos IDs globais em eventos individuais e duelos", () => {
  const dano = apresentacaoEvento({ tipo: "dano", jogador: 3, participantes: [0, 3] }, participantes);
  assert.equal(dano.rotulo, "Dano");
  assert.deepEqual(dano.jogadores, [{ id: 3, nome: "Faísca" }]);
  const duelo = apresentacaoEvento({ tipo: "cartas-reveladas", participantes: [3, 1] }, participantes);
  assert.deepEqual(duelo.jogadores.map(j => j.nome), ["Faísca", "Brasa"]);
  assert.deepEqual(apresentacaoEvento({ tipo: "captura-sem-monstros" }, participantes).jogadores, []);
});

test("destaca monstros e ações sem inserir HTML recebido no texto", () => {
  const catalogo = { monstros: new Map([[1, { nome: "Krakon" }], [2, { nome: "Krakur" }]]) };
  assert.equal(destacarEvento("<Ana> capturou Krakon.", { tipo: "captura", monstroId: 1 }, catalogo),
    "&lt;Ana&gt; <strong>capturou</strong> <strong>Krakon</strong>.");
  assert.equal(destacarEvento("Krakon evoluiu para Krakur.", { tipo: "evolucao", antes: 1, monstroId: 2 }, catalogo),
    "<strong>Krakon</strong> <strong>evoluiu para</strong> <strong>Krakur</strong>.");
  assert.equal(destacarEvento("Krakonzinho fugiu.", { tipo: "fuga", monstroId: 1 }, catalogo),
    "Krakonzinho <strong>fugiu</strong>.");
});
