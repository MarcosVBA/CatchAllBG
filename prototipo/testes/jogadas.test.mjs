import test from "node:test";
import assert from "node:assert/strict";
import { jogadasDaRodada, renderizarJogadas } from "../interface/jogadas.mjs";

const duelo = { participantes: [2, 0], lado: 1, numeroRodada: 1 };
const visao = { ciclo: 2, duelo, participantes: [{ nome: "Você" }, {}, { nome: "<Rival>" }] };
const catalogo = {
  habilidades: new Map([[1, { nome: "Atacar", classe: "base", efeito: "Ataca." }]]),
  itens: new Map([[2, { nome: "Cura", efeito: "Cura." }]]),
};
const evento = (tipo, extra = {}) => ({ tipo, ciclo: 2, numeroRodada: 1, participantes: [2, 0], ...extra });

test("jogadas ficam em pares por turno e continuam após renovação da mão", () => {
  const eventos = [evento("rodada-iniciada"), evento("cartas-reveladas", { turno: 1, escolhas: [{ carta: 1 }, { carta: null, itemId: 2 }] }), evento("maos-renovadas"), evento("cartas-reveladas", { turno: 2, escolhas: [{ carta: 1 }, { carta: 1 }] })];
  assert.equal(jogadasDaRodada(eventos, 2, duelo).length, 2);
  const resultado = renderizarJogadas(eventos, visao, catalogo);
  assert.match(resultado, /Turno 1/);
  assert.match(resultado, /Turno 2/);
  assert.match(resultado, /class="jogada-par mao-anterior"><span class="jogada-turno">Turno 1/);
  assert.match(resultado, /class="jogada-par"><span class="jogada-turno">Turno 2/);
  assert.match(resultado, /jogada-sua[\s\S]*?Cura[\s\S]*?jogada-rival[\s\S]*?&lt;Rival&gt;[\s\S]*?Atacar/);
});

test("renovação de outro duelo ou rodada anterior não torna jogadas atuais cinzas", () => {
  const escolha = { turno: 1, escolhas: [{ carta: 1 }, { carta: 1 }] };
  const eventos = [evento("rodada-iniciada"), evento("maos-renovadas", { participantes: [3, 0] }), evento("cartas-reveladas", escolha)];
  const resultado = renderizarJogadas(eventos, visao, catalogo);
  assert.doesNotMatch(resultado, /mao-anterior/);
});

test("histórico considera somente a rodada iniciada mais recente do duelo", () => {
  const escolha = { turno: 1, escolhas: [{ carta: 1 }, { carta: 1 }] };
  const eventos = [evento("rodada-iniciada"), evento("cartas-reveladas", escolha), evento("rodada-iniciada"), evento("cartas-reveladas", { ...escolha, turno: 2 }), evento("cartas-reveladas", { ...escolha, participantes: [3, 0] })];
  assert.deepEqual(jogadasDaRodada(eventos, 2, duelo).map(e => e.turno), [2]);
  assert.equal(jogadasDaRodada(eventos, 3, duelo).length, 0);
});
