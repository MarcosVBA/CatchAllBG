import test from "node:test";
import assert from "node:assert/strict";
import { anunciarRolagem, descreverResolucao, cartasReveladasResolucao, destacarJogadores, opcoesMaoEmEspera, renderizarReacaoItem } from "../interface/resolucao.mjs";

const catalogo = {
  monstros: new Map([[1, { nome: "Krakon" }], [3, { nome: "Owlzin" }]]),
  habilidades: new Map([[1, { id: 1, nome: "Atacar", classe: "base", efeito: "Ataque." }]]),
  itens: new Map([[2, { nome: "Super Cura", efeito: "Recupere energia." }]]),
};
const visao = { participantes: [{ nome: "Você" }, { nome: "Brasa" }], duelo: { participantes: [1, 0], jogadores: [{ monstroId: 1 }, { monstroId: 3 }] } };

test("rolagens identificam quem joga, por quê e o resultado", () => {
  const ataque = { tipo: "rolagem", jogador: 1, participantes: [1, 0], motivo: "ataque", valor: 4 };
  assert.match(anunciarRolagem(ataque, visao, catalogo), /Brasa está rolando o dado de ataque para Krakon/);
  assert.match(descreverResolucao(ataque, visao, catalogo), /Brasa tirou 4 no dado de ataque para Krakon/);
  assert.match(anunciarRolagem({ tipo: "dado-captura", jogador: 0, monstroId: 1, rerrolagem: true }, visao, catalogo), /Você está rerrolando o dado para capturar Krakon/);
});

test("mão em espera mantém as demais cartas e itens sem a jogada selecionada", () => {
  const duelo = { mao: [1, 2, 3], itens: [2] };
  assert.deepEqual(opcoesMaoEmEspera(duelo, "carta:2").map(o => o.id), ["carta:1", "carta:3", "item:2"]);
  assert.deepEqual(opcoesMaoEmEspera(duelo, "item:2").map(o => o.id), ["carta:1", "carta:2", "carta:3"]);
  assert.deepEqual(opcoesMaoEmEspera({ mao: [1], itens: [] }, "carta:1"), []);
});

test("destaca nomes de jogadores sem interpretar HTML", () => {
  const participantes = [{ nome: "Você" }, { nome: "Faísca 1" }, { nome: "Faísca 2" }];
  assert.equal(destacarJogadores("Faísca 2 atacou Você <teste>.", participantes),
    '<strong class="jogador-2">Faísca 2</strong> atacou <strong class="jogador-0">Você</strong> &lt;teste&gt;.');
});

test("dano e bloqueio distinguem quem age e quem recebe o efeito", () => {
  const dano = { tipo: "dano", jogador: 0, participantes: [1, 0], valor: 5, origem: "acao" };
  assert.equal(descreverResolucao(dano, visao, catalogo), "Você recebeu 5 de dano em Owlzin, causado por Brasa.");
  assert.equal(descreverResolucao({ ...dano, origem: "Incendiar" }, visao, catalogo), "Owlzin (Você) perdeu 5 de energia por Incendiar.");
  assert.equal(descreverResolucao({ tipo: "bloqueio", jogador: 1, participantes: [1, 0], parcial: true }, visao, catalogo), "Krakon (Brasa) bloqueou parte do ataque de Você.");
});

test("cartas só aparecem na revelação e são ordenadas pelo jogador, incluindo itens", () => {
  assert.equal(cartasReveladasResolucao({ tipo: "carta-revelada", participantes: [1, 0] }, visao, catalogo), null);
  const evento = { tipo: "cartas-reveladas", participantes: [1, 0], escolhas: [{ carta: 1 }, { carta: null, itemId: 2 }] };
  const cartas = cartasReveladasResolucao(evento, visao, catalogo);
  assert.match(cartas[0], /Você[\s\S]*Super Cura/);
  assert.match(cartas[1], /Brasa[\s\S]*Atacar/);
  assert.equal(descreverResolucao(evento, visao, catalogo), "Brasa escolheu Atacar; Você escolheu Super Cura.");
});

test("reação mostra cartas reveladas e decisões no painel central", () => {
  const dados = { ...catalogo, itens: new Map([[1, { nome: "Armadilha Paralisante" }]]) };
  const partida = { ...visao, duelo: { ...visao.duelo, lado: 1, escolhasReveladas: [{ carta: 1 }, { carta: 1 }] } };
  const painel = renderizarReacaoItem(partida, dados);
  assert.match(painel, /class="sequencia-combate sequencia-reacao"/);
  assert.match(painel, /data-jogador="0"[\s\S]*Você[\s\S]*data-acao="reacao:usar"[\s\S]*data-acao="reacao:passar"[\s\S]*data-jogador="1"[\s\S]*Brasa/);
  assert.match(painel, /Usar Armadilha Paralisante/);
});

test("painel de reação identifica o Escudo e explica seu efeito", () => {
  const dados = { ...catalogo, itens: new Map([[3, { nome: "Escudo Instantâneo" }]]) };
  const partida = { ...visao, duelo: { ...visao.duelo, lado: 1, reacaoItem: 3, escolhasReveladas: [{ carta: 1 }, { carta: 1 }] } };
  const painel = renderizarReacaoItem(partida, dados);
  assert.match(painel, /Usar Escudo Instantâneo para negar o dano do ataque e recuperar até 4 de energia/);
  assert.match(painel, /data-acao="reacao:usar"/);
  assert.match(painel, /data-acao="reacao:passar"/);
});
