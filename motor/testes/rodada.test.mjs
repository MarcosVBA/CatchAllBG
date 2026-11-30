import assert from "node:assert/strict";
import test from "node:test";
import { carregarCatalogo } from "../catalogo/arquivo.mjs";
import { ATAQUES, BLOQUEIOS, CONDICOES, danoSemEfeitos, forcaEfetiva, prepararMonstro } from "../regras/cartas.mjs";
import { criarRodada } from "../regras/rodada.mjs";

const catalogo = await carregarCatalogo();
const id = nome => [...catalogo.monstros.values()].find(monstro => monstro.nome.toLowerCase() === nome.toLowerCase()).id;
const ficha = (nome, melhorias = 0, treinadorId = 3) => ({ monstroId: id(nome), melhorias, treinadorId });

function jogo(a, b, valores = [], opcoes = {}) {
  const { doisDadosFoco = false, ...configuracao } = opcoes;
  const dados = [...valores];
  const rodada = criarRodada({
    catalogo, combatentes: [a, b], ...configuracao,
    d6({ motivo }) {
      if (motivo === "Foco (2º dado)" && !doisDadosFoco) return 1;
      assert.ok(dados.length, "Rolagem inesperada");
      return dados.shift();
    },
  });
  return { ...rodada, conferirDados: () => assert.deepEqual(dados, []) };
}

function catalogoComCurarI() {
  const monstros = new Map(catalogo.monstros);
  const owlzin = monstros.get(id("Owlzin"));
  monstros.set(owlzin.id, { ...owlzin, melhorias: owlzin.melhorias.map(m => m.tipo === "habilidade" && m.id === 63 ? { ...m, id: 14 } : m) });
  return { ...catalogo, monstros };
}

function turno(rodada, a, b) {
  const abertura = rodada.iniciarTurno();
  const visao = rodada.observar(0);
  if (visao.resultado) return abertura;
  const cartas = [a, b];
  for (const jogador of visao.ordemDeEscolha ?? [0, 1]) {
    abertura.push(...rodada.escolherCarta(jogador, cartas[jogador]));
  }
  return abertura;
}

function energias(rodada) {
  return rodada.observar(0).jogadores.map(jogador => jogador.energia);
}

test("ataque bloqueado consome o bônus de Foco", () => {
  const atacante = ficha("Krakon", 0, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [6, 4, 1]);
  assert.equal(rodada.observar(0).jogadores[0].bonusAtaqueTotal, 0);
  turno(rodada, 4, 2);
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 6);
  assert.equal(rodada.observar(0).jogadores[0].bonusAtaqueTotal, 6);
  const antes = energias(rodada)[1];
  turno(rodada, 1, 3); // Repetir usa Defesa novamente.
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 0);
  assert.equal(rodada.observar(0).jogadores[0].bonusAtaqueTotal, 0);
  assert.equal(energias(rodada)[1], antes);
  turno(rodada, 3, 4); // Repetir usa Atacar, agora sem Foco.
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("Desencaixe conserva Foco no primeiro ataque bloqueado e aplica Preso", () => {
  const atacante = ficha("Pinhisco", 0, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [6, 4, 2]);
  turno(rodada, 4, 3);
  turno(rodada, 1, 2);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(7));
  const antes = energias(rodada)[1];
  turno(rodada, 3, 4);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4, 0, 6);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("Foco e Repetir acumulam o maior de cada dupla de dados", () => {
  const atacante = ficha("Krakon", 0, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [1, 3, 4, 2, 2, 1, 6], { doisDadosFoco: true });
  const eventos = turno(rodada, 4, 2);
  assert.deepEqual(eventos.filter(e => e.tipo === "rolagem").map(e => e.valor), [1, 3]);
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 3);
  turno(rodada, 3, 3);
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 7);
  const antes = energias(rodada)[1];
  turno(rodada, 1, 4);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 2, 0, 7);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("Redemoinho aplica Fissurado mesmo quando o rival bloqueia", () => {
  const rodada = jogo(ficha("Jaturru", 2), ficha("Krakuron", 0, 1), [4, 2, 1]);
  const antes = energias(rodada)[1];
  turno(rodada, 49, 2);
  assert.equal(energias(rodada)[1], antes);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(3));
  turno(rodada, 1, 4);
  assert.equal(energias(rodada)[1], antes - 14);
  rodada.conferirDados();
});

test("Muda de Casca remove Incendiar antes de recuperar energia", () => {
  const rodada = jogo(ficha("Casulã", 2), ficha("Krakuron", 1, 1), [4, 1, 1]);
  turno(rodada, 3, 1);
  turno(rodada, 2, 13);
  assert.ok(rodada.observar(0).jogadores[0].condicoes.includes(1));
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 9, 4);
  assert.equal(energias(rodada)[0], antes + 1);
  assert.equal(eventos.find(e => e.tipo === "cura").valor, 2);
  assert.deepEqual(rodada.observar(0).jogadores[0].condicoes, []);
  rodada.conferirDados();
});

test("Abrigo de Felpa remove Incendiar e cura ao bloquear", () => {
  const rodada = jogo(ficha("Mofurim", 1), ficha("Krakuron", 1, 2), [4, 1]);
  turno(rodada, 3, 5);
  turno(rodada, 2, 13);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 51, 1);
  assert.ok(eventos.some(e => e.tipo === "bloqueio"));
  assert.ok(eventos.some(e => e.tipo === "cura" && e.valor === 3));
  assert.equal(energias(rodada)[0], antes + 2);
  assert.deepEqual(rodada.observar(0).jogadores[0].condicoes, []);
  rodada.conferirDados();
});

test("Raízes de Aterramento dissipa Sobrecarga e causa dano direto no bloqueio", () => {
  const rodada = jogo(ficha("Vesperaiz", 2), ficha("Estalume", 2));
  turno(rodada, 1, 36);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(5));
  const antes = energias(rodada);
  turno(rodada, 54, 1);
  assert.deepEqual(energias(rodada), [antes[0], antes[1] - 5]);
  assert.deepEqual(rodada.observar(0).jogadores[1].condicoes, []);
  rodada.conferirDados();
});

test("Segunda Onda recebe o bônus ao esgotar a mão", () => {
  const atacante = ficha("Pedrelho", 2);
  const defensor = ficha("Krakon", 4, 1);
  const rodada = jogo(atacante, defensor, [1, 6, 4]);
  turno(rodada, 2, 4);
  turno(rodada, 3, 1);
  turno(rodada, 1, 2);
  turno(rodada, 67, 13);
  const antes = energias(rodada)[1];
  turno(rodada, 50, 3);
  const ataque = prepararMonstro(catalogo, atacante.monstroId, atacante.melhorias).monstro;
  const alvo = prepararMonstro(catalogo, defensor.monstroId, defensor.melhorias).monstro;
  assert.equal(energias(rodada)[1], antes - danoSemEfeitos(ataque, alvo, 4, 0, 3));
  rodada.conferirDados();
});

test("renovar as duas mãos acumula uma ficha por turno e aumenta o dano dos dois monstros", () => {
  const combatente = ficha("Owlzin");
  const fichaBase = catalogo.monstros.get(combatente.monstroId);
  const rodada = jogo(combatente, combatente, [4, 4, 4, 4, 4, 4]);
  for (const fichas of [0, 1, 2]) {
    assert.deepEqual(rodada.observar(0).jogadores.map(p => p.ofensiva), Array(2).fill(fichaBase.ofensiva + fichas));
    assert.deepEqual(rodada.observar(0).jogadores.map(p => p.bonusAtaqueTotal), Array(2).fill(fichas));
    turno(rodada, 2, 2);
    turno(rodada, 3, 3);
    const antes = energias(rodada);
    const eventos = turno(rodada, 1, 1);
    const dano = danoSemEfeitos(fichaBase, fichaBase, 4, 0, fichas);
    assert.deepEqual(energias(rodada), antes.map(energia => energia - dano));
    assert.deepEqual(eventos.filter(e => e.tipo === "maos-renovadas").map(e => e.renovacoes), [fichas + 1]);
  }
  rodada.conferirDados();
  const seguinte = jogo(combatente, combatente);
  assert.equal(seguinte.observar(0).renovacoes, 0);
  assert.equal(seguinte.observar(0).jogadores[0].ofensiva, fichaBase.ofensiva);
});

test("renovações acumulam bônus de ofensiva 1, 2, 4, 6, 8 e 10", () => {
  const combatente = ficha("Owlzin", 0, 1);
  const monstros = new Map(catalogo.monstros);
  monstros.set(combatente.monstroId, { ...monstros.get(combatente.monstroId), energia: 1000 });
  const rodada = jogo(combatente, combatente, Array(24).fill(1), { catalogo: { ...catalogo, monstros } });
  const ofensiva = catalogo.monstros.get(combatente.monstroId).ofensiva;
  for (const [indice, bonus] of [1, 2, 4, 6, 8, 10].entries()) {
    turno(rodada, 2, 2);
    turno(rodada, 3, 3);
    turno(rodada, 4, 4);
    const eventos = turno(rodada, 1, 1);
    assert.equal(rodada.observar(0).renovacoes, indice + 1);
    assert.equal(rodada.observar(0).bonusOfensiva, bonus);
    assert.ok(rodada.observar(0).jogadores.every(p => p.ofensiva === ofensiva + bonus));
    assert.equal(eventos.find(e => e.tipo === "maos-renovadas").bonusOfensiva, bonus);
  }
  rodada.conferirDados();
});

test("bloqueio parcial arredonda a parcela bloqueada para baixo e mantém dano direto", () => {
  for (const dado of [2, 3]) {
    const atacante = ficha("Cinzarisco", 2, 1);
    const defensor = ficha("Owlzin", 1, 1);
    const rodada = jogo(atacante, defensor, [dado]);
    const antes = energias(rodada);
    const eventos = turno(rodada, 24, 15);
    const bruto = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), dado);
    assert.deepEqual(energias(rodada), [antes[0] - 4, antes[1] - (bruto - Math.floor(bruto / 2) + 2)]);
    assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
    rodada.conferirDados();
  }
});

test("Defesa e Repetir bloqueiam conforme a força de cada ataque", () => {
  const atacante = ficha("Brotozelo", 1, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [3]);
  const energia = energias(rodada)[1];
  const bloqueio = eventos => eventos.find(e => e.tipo === "bloqueio");
  const integral = bloqueio(turno(rodada, 1, 2));
  assert.equal(energias(rodada)[1], energia);
  assert.deepEqual([integral.forcaDefesa, integral.forcaAtaque, integral.parcial], [3, 3, false]);
  const parcial = bloqueio(turno(rodada, 27, 3));
  assert.equal(energias(rodada)[1], energia - 3);
  assert.deepEqual([parcial.carta, parcial.forcaDefesa, parcial.forcaAtaque, parcial.parcial], [3, 3, 5, true]);
  rodada.conferirDados();
});

test("defesa mais forte bloqueia completamente e ainda dispara seu efeito", () => {
  const rodada = jogo(ficha("Owlzin"), ficha("Musgale", 2));
  const antes = energias(rodada);
  const eventos = turno(rodada, 1, 28);
  const bloqueio = eventos.find(e => e.tipo === "bloqueio");
  assert.deepEqual([bloqueio.forcaDefesa, bloqueio.forcaAtaque, bloqueio.parcial], [4, 3, false]);
  assert.deepEqual(energias(rodada), antes);
  assert.equal(rodada.observar(1).jogadores[1].bonusProximoAtaque, 3);
  rodada.conferirDados();
});

test("ataque rápido mais fraco age primeiro e só o rival recebe bônus de força", () => {
  const atacante = ficha("Sardâmbar", 1);
  const rapido = ficha("Alapedra", 1);
  const rodada = jogo(atacante, rapido, [3, 3]);
  const antes = energias(rodada);
  const eventos = turno(rodada, 27, 21);
  const a = catalogo.monstros.get(atacante.monstroId), b = catalogo.monstros.get(rapido.monstroId);
  assert.deepEqual(eventos.filter(e => e.tipo === "rolagem").map(e => e.jogador), [1, 0]);
  assert.deepEqual(eventos.filter(e => e.tipo === "vantagem-de-forca"), [
    { tipo: "vantagem-de-forca", turno: 1, jogador: 0, forca: 5, forcaRival: 3 },
  ]);
  assert.deepEqual(energias(rodada), [antes[0] - danoSemEfeitos(b, a, 3), antes[1] - danoSemEfeitos(a, b, 3, 0, 1)]);
  rodada.conferirDados();
});

test("Repetir herda a força do ataque inicial e empates não dão bônus", () => {
  const rodada = jogo(ficha("Krakon", 0, 2), ficha("Owlzin"), [1, 1, 1, 1]);
  const empate = turno(rodada, 5, 1);
  assert.ok(empate.every(e => e.tipo !== "vantagem-de-forca"));
  const eventos = turno(rodada, 3, 3);
  assert.deepEqual(eventos.find(e => e.tipo === "cartas-reveladas").escolhas.map(e => e.efeito), [5, 1]);
  assert.ok(eventos.every(e => e.tipo !== "vantagem-de-forca"));
  rodada.conferirDados();
});

test("Finta de Flanco enfraquece a próxima defesa, inclusive via Repetir", () => {
  const rodada = jogo(ficha("Carambelo", 2), ficha("Owlzin"), [4]);
  const finta = turno(rodada, 71, 2);
  assert.ok(finta.some(e => e.tipo === "condicao-aplicada" && e.condicao === CONDICOES.DESEQUILIBRADO && e.jogador === 1));
  const eventos = turno(rodada, 1, 3);
  const bloqueio = eventos.find(e => e.tipo === "bloqueio");
  assert.deepEqual([bloqueio.forcaDefesa, bloqueio.forcaAtaque, bloqueio.parcial], [2, 3, true]);
  assert.ok(!rodada.observar(0).jogadores[1].condicoes.includes(CONDICOES.DESEQUILIBRADO));
  rodada.conferirDados();
  const parcial = jogo(ficha("Carambelo", 2), ficha("Owlzin", 1), [4]);
  turno(parcial, 71, 15);
  assert.ok(!parcial.observar(0).jogadores[1].condicoes.includes(CONDICOES.DESEQUILIBRADO));
  parcial.conferirDados();
});

test("Contrapeso fortalece a próxima defesa após o primeiro bloqueio parcial", () => {
  const rodada = jogo(ficha("Brumalha", 2), ficha("Carambelo", 1), [4, 4]);
  const eventos = turno(rodada, 16, 1);
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Contrapeso"));
  assert.ok(rodada.observar(0).jogadores[0].condicoes.includes(CONDICOES.FIRMEZA));
  const depois = turno(rodada, 2, 29);
  const bloqueio = depois.find(e => e.tipo === "bloqueio");
  assert.deepEqual([bloqueio.forcaDefesa, bloqueio.forcaAtaque, bloqueio.parcial], [4, 4, false]);
  assert.ok(!rodada.observar(0).jogadores[0].condicoes.includes(CONDICOES.FIRMEZA));
  turno(rodada, 3, 2);
  turno(rodada, 25, 3);
  const segundoParcial = turno(rodada, 16, 1);
  assert.ok(segundoParcial.some(e => e.tipo === "bloqueio" && e.parcial));
  assert.ok(!rodada.observar(0).jogadores[0].condicoes.includes(CONDICOES.FIRMEZA));
  rodada.conferirDados();
});

test("Corte Abrasivo reduz a Defesa além de dois turnos e Seiva pode restaurá-la", () => {
  const atacante = ficha("Tronquito", 3, 1);
  const alvo = ficha("Flouly", 1, 1);
  const rodada = jogo(atacante, alvo, [3, 2, 4, 1]);
  turno(rodada, 72, 1);
  const [p, q] = [atacante, alvo].map(f => catalogo.monstros.get(f.monstroId));
  assert.equal(rodada.observar(1).jogadores[1].defesa, q.defesa - 1);
  const eventos = turno(rodada, 1, 4);
  assert.ok(eventos.some(e => e.tipo === "dano" && e.jogador === 1 && e.valor === danoSemEfeitos(p, q, 4) + 1));
  turno(rodada, 2, 2);
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(CONDICOES.DESGASTADO));
  turno(rodada, 67, 64);
  assert.equal(rodada.observar(1).jogadores[1].defesa, q.defesa);
  rodada.conferirDados();
});

test("Ímpeto vale para ataque e defesa nos dois turnos seguintes e depois expira", () => {
  const rodada = jogo(ficha("Penaferro", 3), ficha("Owlzin", 0, 1), [4, 2]);
  turno(rodada, 73, 2);
  const ataque = turno(rodada, 1, 3).find(e => e.tipo === "bloqueio");
  assert.deepEqual([ataque.forcaDefesa, ataque.forcaAtaque, ataque.parcial], [3, 4, true]);
  const defesa = turno(rodada, 2, 1).find(e => e.tipo === "bloqueio");
  assert.deepEqual([defesa.forcaDefesa, defesa.forcaAtaque, defesa.parcial], [4, 3, false]);
  assert.ok(!rodada.observar(0).jogadores[0].condicoes.includes(CONDICOES.IMPETO));
  const repeticao = turno(rodada, 3, 4).find(e => e.tipo === "cartas-reveladas");
  assert.equal(repeticao.escolhas[0].forca, 3);
  rodada.conferirDados();
});

test("Tomar Posição concede Firmeza contra ataque, e força efetiva tem limites", () => {
  const rodada = jogo(ficha("Penaferro", 3), ficha("Owlzin"), [4]);
  turno(rodada, 73, 1);
  assert.deepEqual(rodada.observar(0).jogadores[0].condicoes, [CONDICOES.FIRMEZA]);
  assert.equal(forcaEfetiva(catalogo.habilidades, 15, [CONDICOES.DESEQUILIBRADO]), 1);
  assert.equal(forcaEfetiva(catalogo.habilidades, 2, [CONDICOES.FIRMEZA, CONDICOES.IMPETO]), 5);
  assert.equal(forcaEfetiva(catalogo.habilidades, 54, [CONDICOES.FIRMEZA, CONDICOES.IMPETO]), 5);
  rodada.conferirDados();
});

test("Resguardo anula a fraqueza de tipo e o bônus de Foco", () => {
  const atacante = ficha("Owlzin", 0, 1);
  const alvo = ficha("Alapedra", 3);
  const rodada = jogo(atacante, alvo, [3, 4]);
  turno(rodada, 4, 74);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(CONDICOES.RESGUARDO));
  const antes = energias(rodada)[1];
  const ataque = turno(rodada, 1, 3);
  const [p, q] = [atacante, alvo].map(f => catalogo.monstros.get(f.monstroId));
  assert.equal(energias(rodada)[1], antes - (danoSemEfeitos(p, q, 4) - 1));
  assert.ok(ataque.some(e => e.tipo === "efeito-ativado" && e.efeito === "Resguardo"));
  turno(rodada, 3, 2);
  assert.ok(!rodada.observar(0).jogadores[1].condicoes.includes(CONDICOES.RESGUARDO));
  rodada.conferirDados();
});

test("Véu de Cinza causa dano direto e aplica Ofuscado ao bloquear", () => {
  const rodada = jogo(ficha("Cinzarisco", 1, 1), ficha("Krakon", 0, 1), [2]);
  const antes = energias(rodada);
  const eventos = turno(rodada, 33, 1);
  assert.equal(energias(rodada)[1], antes[1] - 3);
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(2));
  rodada.conferirDados();
});

test("Cinza Sufocante bloqueia parcialmente e aplica dano e Ofuscado", () => {
  const defensor = ficha("Brumalha", 1, 1);
  const atacante = ficha("Krakon", 0, 1);
  const rodada = jogo(defensor, atacante, [4]);
  const antes = energias(rodada);
  const eventos = turno(rodada, 16, 1);
  const bruto = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4);
  assert.deepEqual(energias(rodada), [antes[0] - Math.ceil(bruto / 2), antes[1] - 2]);
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(2));
  rodada.conferirDados();
});

test("Sussurro Hipnótico bloqueia ataques e rastreia habilidades de monstro", () => {
  for (const [rival, escolha, rastreia] of [[ficha("Krakon", 0, 1), 1, false], [ficha("Cinzarisco", 2, 1), 24, true]]) {
    const rodada = jogo(ficha("Sussural", 2, 1), rival);
    const antes = energias(rodada)[0];
    const eventos = turno(rodada, 20, escolha);
    assert.equal(energias(rodada)[0], antes - (escolha === 24 ? 2 : 0));
    assert.ok(eventos.some(e => e.tipo === "bloqueio" && !e.parcial));
    assert.equal(rodada.observar(0).jogadores[1].condicoes.includes(6), rastreia);
    rodada.conferirDados();
  }
  const rodada = jogo(ficha("Sussural", 2, 1), ficha("Krakuron", 1, 1));
  const eventos = turno(rodada, 20, 13);
  assert.equal(eventos.some(e => e.tipo === "bloqueio"), false);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(6));
  rodada.conferirDados();
});

test("Preso mantém a defesa parcial de Cinza Sufocante e suprime seus efeitos extras", () => {
  const rodada = jogo(ficha("Lamatim", 1, 1), ficha("Brumalha", 1, 1), [4, 1, 4]);
  turno(rodada, 38, 4);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(7));
  const antes = energias(rodada);
  const eventos = turno(rodada, 1, 16);
  assert.equal(energias(rodada)[0], antes[0]);
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
  assert.equal(rodada.observar(0).jogadores[0].condicoes.includes(2), false);
  assert.equal(rodada.observar(0).jogadores[1].condicoes.includes(7), false);
  rodada.conferirDados();
});

test("Sardâmbar preserva o bônus após bloqueios integral e parcial", () => {
  const atacante = ficha("Sardâmbar", 0, 1);
  const defensor = ficha("Owlzin", 1, 1);
  const rodada = jogo(atacante, defensor, [4, 6, 1, 4, 1]);
  turno(rodada, 1, 2);
  turno(rodada, 3, 15);
  turno(rodada, 4, 3);
  turno(rodada, 2, 4);
  const antes = energias(rodada)[1];
  const eventos = turno(rodada, 1, 1);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4, 0, 13);
  assert.equal(energias(rodada)[1], Math.max(0, antes - dano));
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Primeiro Atacar"));
  rodada.conferirDados();
});

test("Marca de Penumbra rastreia com um de dano e volta a funcionar após renovação", () => {
  const monstros = new Map(catalogo.monstros);
  const atacante = monstros.get(id("Rastrelva"));
  const defensor = monstros.get(id("Owlzin"));
  monstros.set(atacante.id, { ...atacante, ofensiva: defensor.defesa, energia: 1000 });
  monstros.set(defensor.id, { ...defensor, energia: 1000 });
  const rodada = jogo(ficha("Rastrelva", 1, 1), ficha("Owlzin", 0, 1), Array(10).fill(1), { catalogo: { ...catalogo, monstros } });
  turno(rodada, 37, 4);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(6));
  turno(rodada, 2, 2);
  turno(rodada, 3, 3);
  turno(rodada, 4, 1);
  turno(rodada, 1, 4);
  turno(rodada, 37, 3);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(6));
});

test("Carapaça Fechada concede três de Foco após bloquear", () => {
  const atacante = ficha("Musgale", 2, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [4, 1]);
  turno(rodada, 28, 1);
  const antes = energias(rodada)[1];
  turno(rodada, 1, 4);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4, 0, 3);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("Eco Mental acrescenta dois de dano contra carta base", () => {
  const atacante = ficha("Ondívago", 2, 1);
  const defensor = ficha("Owlzin", 0, 1);
  const rodada = jogo(atacante, defensor, [4]);
  const antes = energias(rodada)[1];
  turno(rodada, 31, 3);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4, 0, 2);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("Bote na Penumbra acrescenta três de dano contra rival com metade da energia", () => {
  const monstros = new Map(catalogo.monstros);
  const atacante = monstros.get(id("Grotufo"));
  const defensor = monstros.get(id("Owlzin"));
  monstros.set(atacante.id, { ...atacante, ofensiva: 7 });
  monstros.set(defensor.id, { ...defensor, energia: 20 });
  const rodada = jogo(ficha("Grotufo", 2, 1), ficha("Owlzin", 0, 1), [6, 1, 1, 1], { catalogo: { ...catalogo, monstros } });
  turno(rodada, 1, 4);
  const antes = energias(rodada)[1];
  assert.equal(antes, 10);
  turno(rodada, 25, 3);
  assert.equal(energias(rodada)[1], antes - danoSemEfeitos(monstros.get(atacante.id), monstros.get(defensor.id), 1, 0, 3));
  rodada.conferirDados();
});

test("bloqueio parcial ativa o efeito mesmo quando o ataque causa zero de dano", () => {
  const monstros = new Map(catalogo.monstros);
  const atacante = monstros.get(id("Krakon"));
  monstros.set(atacante.id, { ...atacante, ofensiva: 1 });
  const rodada = jogo(ficha("Cinzarisco", 1, 1), ficha("Krakon", 0, 1), [1], { catalogo: { ...catalogo, monstros } });
  const antes = energias(rodada);
  turno(rodada, 33, 1);
  assert.deepEqual(energias(rodada), [antes[0], antes[1] - 3]);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(2));
  rodada.conferirDados();
});

test("ataque rápido letal cancela o efeito adicional do bloqueio parcial", () => {
  const monstros = new Map(catalogo.monstros);
  const defensor = monstros.get(id("Cinzarisco"));
  monstros.set(defensor.id, { ...defensor, energia: 1 });
  const rodada = jogo(ficha("Cinzarisco", 1, 1), ficha("Krakon", 0, 2), [6], { catalogo: { ...catalogo, monstros } });
  const energiaRival = energias(rodada)[1];
  const eventos = turno(rodada, 33, 5);
  assert.equal(energias(rodada)[1], energiaRival);
  assert.ok(eventos.some(e => e.tipo === "acao-cancelada" && e.jogador === 0));
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
  rodada.conferirDados();
});

test("Névoa de Fuga concede foco ao bloquear e ao enfrentar uma ação sem ataque", () => {
  for (const ataque of [true, false]) {
    const lanterno = ficha("Lanterno", 1, 1);
    const rival = ficha("Owlzin", 0, 1);
    const rodada = jogo(lanterno, rival, [1, 4, 1]);
    turno(rodada, 48, ataque ? 1 : 4);
    const antes = energias(rodada)[1];
    turno(rodada, 1, ataque ? 4 : 3);
    const dano = danoSemEfeitos(catalogo.monstros.get(lanterno.monstroId), catalogo.monstros.get(rival.monstroId), 4, 0, 3);
    assert.equal(energias(rodada)[1], antes - dano);
    rodada.conferirDados();
  }
});

test("iniciais evoluem com três pontos e compram a terceira habilidade quando existe", () => {
  for (const [nome, evolucao, primeira, segunda, terceira] of [
    ["Krakon", "Krakuron", 12, 13, 16], ["Owlzin", "Owlsel", 15, 63, 14], ["Flouly", "Flourosa", 64, 60],
  ]) {
    const origem = id(nome);
    assert.deepEqual(prepararMonstro(catalogo, origem, 0).cartas, []);
    assert.deepEqual(prepararMonstro(catalogo, origem, 1).cartas, [primeira]);
    const antes = prepararMonstro(catalogo, origem, 2);
    assert.equal(antes.monstro.id, origem);
    assert.deepEqual(antes.cartas, [primeira, segunda]);
    const apos = prepararMonstro(catalogo, origem, 3);
    assert.equal(apos.monstro.nome, evolucao);
    assert.deepEqual(apos.cartas, [primeira, segunda]);
    assert.equal(prepararMonstro(catalogo, origem, 3, false).monstro.id, origem);
    const cartas = terceira ? [primeira, segunda, terceira] : [primeira, segunda];
    assert.deepEqual(prepararMonstro(catalogo, origem, 4).cartas, cartas);
    const rodada = jogo(ficha(nome, 4), ficha("Owlzin"));
    assert.deepEqual(rodada.observar(0).mao, [1, 2, 3, ...cartas].sort((a, b) => a - b));
  }
});

test("Ritmo de Caça ativa após o segundo ataque seguido do rival mesmo se Coroâmbar bloqueou o primeiro", () => {
  const rodada = jogo(ficha("Sardâmbar", 3), ficha("Owlzin"), [4, 4]);
  const antes = energias(rodada)[1];
  turno(rodada, 2, 1);
  const eventos = turno(rodada, 1, 3);
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Ritmo de Caça"));
  const dano = danoSemEfeitos(catalogo.monstros.get(id("Coroâmbar")), catalogo.monstros.get(id("Owlzin")), 4, 0, 4);
  assert.equal(energias(rodada)[1], antes - dano);
  rodada.conferirDados();
});

test("habilidades inatas das evoluções são herdadas da forma anterior", () => {
  for (const origem of catalogo.monstros.values()) {
    const indice = origem.melhorias.findIndex(m => m.tipo === "evolucao");
    if (indice < 0) continue;
    const anterior = prepararMonstro(catalogo, origem.id, indice);
    const evoluido = prepararMonstro(catalogo, origem.id, indice + 1);
    const novaForma = evoluido.monstro;
    const cartas = new Set(anterior.cartas);
    assert.deepEqual(new Set(novaForma.inatas), cartas, novaForma.nome);
    assert.deepEqual(new Set(evoluido.cartas), cartas, novaForma.nome);
    for (const habilidade of novaForma.melhorias.filter(m => m.tipo === "habilidade").map(m => m.id)) {
      assert.ok(!cartas.has(habilidade), `${novaForma.nome}: habilidade ${habilidade} repetida`);
      cartas.add(habilidade);
    }
  }
});

test("formas de trilha têm kits mistos e a terceira carta exige um ponto próprio", () => {
  for (const monstro of catalogo.monstros.values()) {
    if (monstro.id < 100) continue;
    const forma = prepararMonstro(catalogo, monstro.id, monstro.melhorias.length, false);
    const tipos = new Set(forma.cartas.map(id => ATAQUES.has(id) ? "ataque" : BLOQUEIOS.has(id) ? "defesa" : "utilidade"));
    assert.ok(tipos.size >= 2, monstro.nome);
    assert.ok(forma.cartas.length <= 3, monstro.nome);

    const evolucao = monstro.melhorias.find(m => m.tipo === "evolucao");
    if (evolucao || monstro.trilha) {
      assert.equal(prepararMonstro(catalogo, monstro.id, 0).cartas.length, 0, monstro.nome);
      assert.equal(prepararMonstro(catalogo, monstro.id, 2).cartas.length, 2, monstro.nome);
    }
    if (evolucao) {
      const evoluido = prepararMonstro(catalogo, monstro.id, 3);
      assert.equal(evoluido.monstro.id, evolucao.id, monstro.nome);
      assert.equal(evoluido.cartas.length, 2, monstro.nome);
      assert.equal(prepararMonstro(catalogo, monstro.id, 4).cartas.length, 2 + evoluido.monstro.melhorias.length, monstro.nome);
    } else if (monstro.trilha && forma.cartas.length === 2) {
      assert.ok(monstro.passiva, monstro.nome);
    }
  }
});

test("Leitura de Trilha antecipa a jogada rival e ganha foco contra defesa", () => {
  const rodada = jogo(ficha("Quartzebra", 3), ficha("Owlzin"));
  turno(rodada, 65, 2);
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 2);
  rodada.iniciarTurno();
  assert.deepEqual(rodada.observar(0).ordemDeEscolha, [1, 0]);
  rodada.escolherCarta(1, 1);
  assert.equal(rodada.observar(0).efeitoRevelado, 1);
});

test("Preparar Investida e Fio de Seda têm retorno mesmo se o rival atacar", () => {
  for (const [nome, pontos, carta, resposta, bonus] of [
    ["Fornalhito", 3, 66, 1, 3], ["Fornalhito", 3, 66, 2, 5],
    ["Vinhabril", 2, 19, 1, 6], ["Vinhabril", 2, 19, 2, 6],
  ]) {
    const rodada = jogo(ficha(nome, pontos), ficha("Owlzin"), resposta === 1 ? [4] : []);
    turno(rodada, carta, resposta);
    const [p, q] = rodada.observar(0).jogadores;
    assert.equal(p.bonusProximoAtaque, bonus);
    assert.equal(q.condicoes.includes(7), carta === 19 && resposta === 2);
    rodada.conferirDados();
  }
});

test("Fôlego Guardado cura antes do dano e amortece o ataque sem acionar um bloqueio", () => {
  const atacante = ficha("Krakon");
  const alvo = ficha("Grotufo", 3);
  const rodada = jogo(atacante, alvo, [4, 4]);
  turno(rodada, 1, 3);
  const antes = energias(rodada)[1];
  const eventos = turno(rodada, 3, 67);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(alvo.monstroId), 4);
  assert.equal(energias(rodada)[1], antes + 2 - (dano - 4));
  assert.deepEqual(eventos.filter(e => e.jogador === 1 && ["cura", "dano", "bloqueio"].includes(e.tipo)).map(e => e.tipo), ["cura", "dano"]);
  rodada.conferirDados();
});

test("Condutor e Abrir Fenda aproveitam uma condição que já está ativa", () => {
  const carga = jogo(ficha("Voltilim", 2), ficha("Owlzin"));
  turno(carga, 68, 2);
  assert.ok(carga.observar(0).jogadores[0].condicoes.includes(5));
  const carregado = jogo(ficha("Estalume", 3), ficha("Owlzin"));
  turno(carregado, 36, 1);
  turno(carregado, 68, 2);
  assert.equal(carregado.observar(0).jogadores[0].bonusProximoAtaque, 2);
  assert.ok(carregado.observar(0).jogadores[0].condicoes.includes(5));

  const fenda = jogo(ficha("Lajauro", 2), ficha("Owlzin"));
  turno(fenda, 69, 2);
  assert.ok(fenda.observar(0).jogadores[1].condicoes.includes(3));
  const fissurado = jogo(ficha("Cascalhote", 4), ficha("Owlzin", 0, 1), [5, 1]);
  turno(fissurado, 34, 4);
  turno(fissurado, 69, 2);
  assert.equal(fissurado.observar(0).jogadores[0].bonusProximoAtaque, 8);
  assert.ok(fissurado.observar(0).jogadores[1].condicoes.includes(3));
  fissurado.conferirDados();
});

test("Espalhar Esporos aplica a condição depois da ação de cura rival", () => {
  const rodada = jogo(ficha("Vesperaiz", 3), ficha("Flouly", 1), [4]);
  turno(rodada, 3, 1);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 70, 64);
  assert.equal(energias(rodada)[0], antes + 2);
  assert.ok(eventos.some(e => e.tipo === "condicao-aplicada" && e.condicao === 4 && e.jogador === 1));
  rodada.conferirDados();
  const semCura = jogo(ficha("Vesperaiz", 3), ficha("Owlzin"));
  turno(semCura, 70, 2);
  assert.equal(semCura.observar(0).jogadores[0].bonusProximoAtaque, 2);
});

test("Emboscada de Folhas ameaça utilidade sem cura em vez de repetir o efeito de Marola", () => {
  const atacante = ficha("Folhocelo", 3);
  const rival = ficha("Flouly", 1, 1);
  for (const [resposta, bonus] of [[4, 3], [64, 0]]) {
    const rodada = jogo(atacante, rival, resposta === 4 ? [4, 1] : [4]);
    const antes = energias(rodada)[1];
    turno(rodada, 52, resposta);
    assert.equal(energias(rodada)[1], antes - danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(rival.monstroId), 4, 0, bonus));
    rodada.conferirDados();
  }
});

test("novas evoluções herdam habilidades e ativam suas passivas", () => {
  const casos = [
    ["Pumicão", "Cascalho em Órbita", 2, 1, []],
    ["Agulhio", "Mergulho Oportuno", 1, 63, [4, 4]],
    ["Borbulim", "Bolha Errante", 2, 1, []],
    ["Voltilim", "Corrente de Retorno", 1, 1, [4, 4]],
  ];
  for (const [nome, passiva, escolha, rival, dados] of casos) {
    const rodada = jogo(ficha(nome, 3, 1), ficha("Owlsel", 0, 1), dados);
    const preparado = prepararMonstro(catalogo, id(nome), 3);
    assert.equal(preparado.monstro.passiva, passiva);
    const eventos = turno(rodada, escolha, rival);
    assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === passiva), passiva);
    if (passiva === "Bolha Errante") assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(6));
    if (passiva === "Corrente de Retorno") assert.ok(rodada.observar(0).jogadores[0].condicoes.includes(5));
    rodada.conferirDados();
  }
  const rodada = jogo(ficha("Brotozelo", 3, 1), ficha("Krakon", 0, 1), [6, 1]);
  turno(rodada, 3, 1);
  const ferido = energias(rodada)[0];
  const eventos = turno(rodada, 26, 2);
  assert.equal(energias(rodada)[0], ferido + 5);
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Jardim de Retorno"));
  rodada.conferirDados();
});

test("novas habilidades de cura e bloqueio recuperam os valores descritos", () => {
  for (const [nome, pontos, habilidade, dados, cura] of [
    ["Cascalhote", 2, 22, [6], 2],
    ["Borbulim", 4, 43, [6], 3],
  ]) {
    const rodada = jogo(ficha(nome, pontos, 1), ficha("Owlzin", 0, 1), dados);
    turno(rodada, 3, 1);
    const ferido = energias(rodada)[0];
    turno(rodada, habilidade, [22, 43].includes(habilidade) ? 3 : 2);
    assert.equal(energias(rodada)[0], ferido + cura, nome);
    rodada.conferirDados();
  }
});

test("novos ataques aplicam bônus apenas quando suas condições são atendidas", () => {
  for (const [habilidade, defesa, bonus] of [[6, 3, 5], [40, 3, 0], [44, 3, 0], [45, 3, 1]]) {
    const monstros = new Map(catalogo.monstros);
    const atacante = monstros.get(id("Krakon"));
    const defensor = monstros.get(id("Owlzin"));
    monstros.set(atacante.id, { ...atacante, inatas: [habilidade], defesa: 3 });
    monstros.set(defensor.id, { ...defensor, defesa, energia: 24 });
    const rodada = jogo(ficha("Krakon", 0, 1), ficha("Owlzin", 0, 1), [4, 1], { catalogo: { ...catalogo, monstros } });
    const antes = energias(rodada)[1];
    turno(rodada, habilidade, 4);
    const esperado = danoSemEfeitos(monstros.get(atacante.id), monstros.get(defensor.id), 4, 0, bonus);
    assert.equal(energias(rodada)[1], antes - esperado, `habilidade ${habilidade}`);
    rodada.conferirDados();
  }
});

test("escolha comum fica oculta até a segunda carta e rejeita jogadas inválidas", () => {
  const rodada = jogo(ficha("Flouly"), ficha("Owlzin"));
  assert.throws(() => rodada.escolherCarta(0, 2), /não pode escolher/);
  rodada.iniciarTurno();
  assert.throws(() => rodada.escolherCarta(0, 13), /não está na mão/);
  assert.deepEqual(rodada.escolherCarta(0, 2), []);
  assert.equal(rodada.observar(1).revelada, null);
  assert.equal(rodada.observar(1).jogadores[0].anterior, null);
  assert.throws(() => rodada.escolherCarta(0, 1), /não pode escolher/);
  const eventos = rodada.escolherCarta(1, 1);
  assert.equal(eventos[0].tipo, "cartas-reveladas");
  assert.deepEqual(eventos[0].escolhas.map(escolha => escolha.carta), [2, 1]);
  assert.equal(eventos.some(evento => evento.tipo === "bloqueio"), true);
  assert.equal(rodada.observar(0).jogadores[0].anterior, 2);
});

test("Rastreado mostra só a carta do jogador rastreado antes da escolha adversária", () => {
  const rodada = jogo(ficha("Rastrelva", 1), ficha("Krakuron", 0, 1), [6, 4]);
  turno(rodada, 37, 4);
  rodada.iniciarTurno();
  assert.deepEqual(rodada.observar(0).ordemDeEscolha, [1, 0]);
  assert.throws(() => rodada.escolherCarta(0, 1), /não pode escolher/);
  assert.deepEqual(rodada.escolherCarta(1, 2), [{ tipo: "carta-revelada", turno: 2, jogador: 1, carta: 2 }]);
  assert.equal(rodada.observar(0).revelada, 2);
  rodada.escolherCarta(0, 1);
  assert.deepEqual(rodada.observar(0).jogadores[1].condicoes, []);
  rodada.conferirDados();
});

test("quando ambos estão Rastreados, as escolhas voltam a ser simultâneas", () => {
  const rodada = jogo(ficha("Rastrelva", 1), ficha("Rastrelva", 1), [5, 5]);
  turno(rodada, 37, 37);
  rodada.iniciarTurno();
  assert.equal(rodada.observar(0).ordemDeEscolha, null);
  assert.deepEqual(rodada.escolherCarta(1, 2), []);
  assert.equal(rodada.observar(0).revelada, null);
  rodada.escolherCarta(0, 2);
  assert.ok(rodada.observar(0).jogadores.every(jogador => jogador.condicoes.length === 0));
  rodada.conferirDados();
});

test("Preso mantém o bloqueio parcial de Bolha de Água e suprime o contra-ataque", () => {
  const rodada = jogo(ficha("Lamatim", 1), ficha("Owlzin", 2, 1), [4, 2, 4]);
  turno(rodada, 38, 4);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(7));
  const antes = energias(rodada);
  const eventos = turno(rodada, 1, 15);
  assert.deepEqual(energias(rodada), [antes[0], antes[1] - 4]);
  assert.ok(eventos.some(evento => evento.tipo === "efeito-ativado" && evento.efeito === "Preso"));
  assert.equal(rodada.observar(0).jogadores[1].condicoes.includes(7), false);
  rodada.conferirDados();
});

test("Ofuscado diminui dano com face baixa e é consumido no primeiro acerto", () => {
  const rodada = jogo(ficha("Cinzarisco", 2), ficha("Krakuron"), [1, 5, 3]);
  turno(rodada, 33, 1);
  const antes = energias(rodada);
  turno(rodada, 3, 3);
  assert.equal(energias(rodada)[0], antes[0] - 5);
  assert.equal(rodada.observar(0).jogadores[1].condicoes.includes(2), false);
  rodada.conferirDados();
});

test("Fissurado continua ativo após bloqueio e acrescenta dano com face baixa", () => {
  const rodada = jogo(ficha("Cascalhote", 1), ficha("Owlzin", 2, 1), [5, 2, 4, 3, 5], { catalogo: catalogoComCurarI() });
  turno(rodada, 34, 4);
  turno(rodada, 1, 2);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(3));
  const antes = energias(rodada);
  const eventos = turno(rodada, 3, 14);
  assert.ok(eventos.some(evento => evento.tipo === "dano" && evento.jogador === 1 && evento.valor === 10));
  assert.equal(energias(rodada)[1], antes[1] + 5 - 10);
  rodada.conferirDados();
});

test("uma condição sem gatilho vence no fim do segundo turno seguinte", () => {
  const rodada = jogo(ficha("Cinzarisco", 2), ficha("Krakuron"), [1]);
  turno(rodada, 33, 1);
  turno(rodada, 2, 3);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(2));
  const eventos = turno(rodada, 3, 2);
  assert.ok(eventos.some(evento => evento.tipo === "condicao-removida" && evento.condicao === 2 && evento.motivo === "prazo"));
  rodada.conferirDados();
});

test("Esporos pune 3 e deixa a cura inteira com 4", () => {
  for (const resultado of [3, 4]) {
    const rodada = jogo(ficha("Vinhabril", 1), ficha("Owlzin", 3, 1), [4, 2, 6, resultado], { catalogo: catalogoComCurarI() });
    turno(rodada, 35, 4);
    const antes = energias(rodada)[1];
    turno(rodada, 2, 14);
    assert.equal(energias(rodada)[1], antes + (resultado === 4 ? 5 : 2));
    assert.equal(rodada.observar(0).jogadores[1].condicoes.includes(4), false);
    rodada.conferirDados();
  }
});

test("Sobrecarga diferencia o risco da face 1 e o bônus da face 5", () => {
  for (const resultado of [1, 5]) {
    const rodada = jogo(ficha("Estalume", 2), ficha("Owlzin", 3), [4, resultado, 2], { catalogo: catalogoComCurarI() });
    turno(rodada, 36, 1);
    const antes = energias(rodada);
    turno(rodada, 1, 14);
    assert.deepEqual(energias(rodada), [antes[0] - (resultado === 1 ? 2 : 0),
      antes[1] - (resultado === 5 ? 12 : 7)]);
    rodada.conferirDados();
  }
});

test("Incinerar pune Defesa e o incêndio dura três testes, inclusive após renovação", () => {
  const rodada = jogo(ficha("Krakuron", 1), ficha("Owlzin"), [1, 2, 3]);
  const antes = energias(rodada);
  const abertura = turno(rodada, 13, 2);
  assert.ok(abertura.some(e => e.tipo === "dano" && e.jogador === 1 && e.valor === 3 && e.origem === "dano direto"));
  turno(rodada, 2, 3);
  const eventos = turno(rodada, 3, 1);
  assert.ok(eventos.some(evento => evento.tipo === "maos-renovadas"));
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(1));
  turno(rodada, 2, 2);
  assert.equal(energias(rodada)[1], antes[1] - 6);
  assert.deepEqual(rodada.observar(0).jogadores[1].condicoes, []);
  rodada.conferirDados();
});

test("Incinerar usa a ação efetiva e aplica incêndio mesmo sem o bônus de dano", () => {
  for (const [resposta, dano, dados] of [[3, 3, []], [4, 0, [4]]]) {
    const rodada = jogo(ficha("Krakon", 2, 1), ficha("Owlzin", 0, 1), dados);
    turno(rodada, 12, 2);
    const antes = energias(rodada)[1];
    turno(rodada, 13, resposta);
    assert.equal(energias(rodada)[1], antes - dano);
    assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(1));
    rodada.conferirDados();
  }
});

test("Owlsel pode rerrolar Curar com a própria passiva", () => {
  for (const [rerrolar, dados, cura] of [[false, [6, 4], 3], [true, [6, 4, 6], 5]]) {
    const rodada = jogo(ficha("Owlzin", 4, 1), ficha("Krakon", 0, 1), dados, {
      rerrolar: ({ jogador, motivo }) => rerrolar && jogador === 0 && motivo === "Curar",
    });
    turno(rodada, 3, 1);
    const antes = energias(rodada)[0];
    const eventos = turno(rodada, 14, 2);
    assert.equal(energias(rodada)[0], antes + cura);
    assert.equal(eventos.filter(e => e.tipo === "rolagem" && e.repetida).length, Number(rerrolar));
    rodada.conferirDados();
  }
});

test("Seiva Purificante remove Ofuscado e recupera três de energia", () => {
  const rodada = jogo(ficha("Flouly", 1, 1), ficha("Cinzarisco", 1, 1), [4]);
  turno(rodada, 1, 33);
  assert.ok(rodada.observar(0).jogadores[0].condicoes.includes(2));
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 64, 2);
  assert.equal(energias(rodada)[0], antes + 3);
  assert.ok(eventos.some(e => e.tipo === "condicao-removida" && e.condicao === 2 && e.jogador === 0));
  rodada.conferirDados();
});

test("Flourosa cura seis com Seiva sem condição e evita Rebrotar acima do limiar", () => {
  const rodada = jogo(ficha("Flouly", 4, 1), ficha("Krakon", 0, 1), [6, 6]);
  turno(rodada, 3, 1);
  const eventos = turno(rodada, 64, 3);
  assert.deepEqual(eventos.filter(e => e.tipo === "cura" && e.jogador === 0).map(e => e.valor), [6]);
  assert.ok(!eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Rebrotar"));
  rodada.conferirDados();
});

test("renovação repõe ambas as mãos e preserva o gasto de Fio Cortante", () => {
  const rodada = jogo(ficha("Fendavento"), ficha("Owlzin", 1, 2), [3]);
  const antes = energias(rodada);
  turno(rodada, 1, 2);
  assert.equal(energias(rodada)[1], antes[1] - 7);
  turno(rodada, 2, 1);
  turno(rodada, 3, 3);
  assert.equal(rodada.observar(0).renovacoes, 1);
  assert.deepEqual(rodada.observar(0).mao, [1, 2, 3]);
  assert.deepEqual(rodada.observar(1).mao, [1, 2, 3, 5, 15]);
  turno(rodada, 1, 2);
  assert.equal(energias(rodada)[1], antes[1] - 7);
  rodada.conferirDados();
});

function baixaEnergia(...nomes) {
  const monstros = new Map(catalogo.monstros);
  for (const nome of nomes) {
    const monstroId = id(nome);
    monstros.set(monstroId, { ...monstros.get(monstroId), energia: 3 });
  }
  return { ...catalogo, monstros };
}

test("Proteção Compartilhada cura 2 ao bloquear integralmente, inclusive via Repetir", () => {
  const rodada = jogo(ficha("Owlzin", 0, 5), ficha("Krakon", 0, 2), [4, 4]);
  turno(rodada, 1, 5);
  const ferido = energias(rodada)[0];
  turno(rodada, 56, 2);
  assert.equal(energias(rodada)[0], ferido);
  const eventos = turno(rodada, 3, 1);
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.jogador === 0));
  assert.equal(energias(rodada)[0], ferido + 2);
  rodada.conferirDados();
});

test("Proteção Compartilhada cura apenas 1 no bloqueio parcial", () => {
  const rodada = jogo(ficha("Owlzin", 0, 5), ficha("Carambelo", 1), [4, 4]);
  turno(rodada, 3, 1);
  const eventos = turno(rodada, 56, 29);
  assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.jogador === 0 && e.parcial));
  assert.equal(eventos.find(e => e.tipo === "cura" && e.jogador === 0).valor, 1);
  rodada.conferirDados();
});

test("Investida Coordenada recebe mais dois de dano após a primeira renovação", () => {
  const atacante = ficha("Owlzin", 0, 4), alvo = ficha("Flouly");
  const rodada = jogo(atacante, alvo, [4, 4, 4]);
  const bruto = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(alvo.monstroId), 4);
  const antes = energias(rodada)[1];
  turno(rodada, 55, 3);
  assert.equal(energias(rodada)[1], antes - bruto);
  turno(rodada, 2, 2);
  turno(rodada, 3, 1);
  assert.equal(rodada.observar(0).renovacoes, 1);
  turno(rodada, 55, 3);
  assert.equal(energias(rodada)[1], antes - 2 * bruto - 3);
  rodada.conferirDados();
});

test("Plano de Campo adiciona 5 ao próximo ataque e Primeiros Cuidados cura 5", () => {
  const atacante = ficha("Krakon", 0, 6);
  const alvo = ficha("Owlzin", 0, 8);
  const rodada = jogo(atacante, alvo, [4]);
  turno(rodada, 57, 2);
  const antes = energias(rodada)[1];
  turno(rodada, 1, 59);
  const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(alvo.monstroId), 4, 0, 5);
  assert.equal(energias(rodada)[1], antes - dano);
  turno(rodada, 2, 3);
  assert.equal(energias(rodada)[1], antes - dano + 5);
  rodada.conferirDados();
});

test("habilidades de treinador não ativam os bônus contra habilidades de monstro", () => {
  const rodada = jogo(ficha("Grotufo", 0, 1), ficha("Krakon", 0, 4), [4]);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 3, 55);
  assert.ok(eventos.some(e => e.tipo === "dano" && e.jogador === 0));
  assert.ok(energias(rodada)[0] < antes);
  rodada.conferirDados();
  const bloqueio = jogo(ficha("Penaferro", 1), ficha("Krakon", 0, 4), []);
  const vida = energias(bloqueio)[1];
  turno(bloqueio, 8, 55);
  assert.equal(energias(bloqueio)[1], vida);
  bloqueio.conferirDados();
});

test("Rasante letal cancela ataque normal, e dois ataques rápidos são simultâneos", () => {
  const catalogoBaixaEnergia = baixaEnergia("Agulhio", "Grotufo");
  const rapido = jogo(ficha("Agulhio", 1), ficha("Grotufo", 2), [6], { catalogo: catalogoBaixaEnergia });
  const eventos = turno(rapido, 23, 1);
  assert.ok(eventos.some(e => e.tipo === "acao-cancelada" && e.jogador === 1));
  rapido.conferirDados();
  const ambos = jogo(ficha("Agulhio", 1), ficha("Agulhio", 1), [6, 6], { catalogo: catalogoBaixaEnergia });
  const simultaneo = turno(ambos, 23, 23);
  assert.ok(!simultaneo.some(e => e.tipo === "acao-cancelada"));
  assert.equal(ambos.observar(0).resultado.tipo, "nocaute-simultaneo");
  ambos.conferirDados();
});

test("Ataque Rápido letal cancela a ação adversária antes de outra rolagem", () => {
  const rodada = jogo(ficha("Flouly"), ficha("Krakuron", 0, 2), [6], { catalogo: baixaEnergia("Flouly") });
  const eventos = turno(rodada, 1, 5);
  assert.equal(eventos.find(evento => evento.tipo === "acao-cancelada").jogador, 0);
  assert.deepEqual(rodada.observar(0).resultado, { tipo: "nocaute", vencedor: 1 });
  rodada.conferirDados();
});

test("nocaute simultâneo é exposto ao chamador sem decidir vencedor", () => {
  const rodada = jogo(ficha("Flouly"), ficha("Owlzin"), [6, 6], { catalogo: baixaEnergia("Flouly", "Owlzin") });
  turno(rodada, 1, 1);
  assert.deepEqual(rodada.observar(0).resultado, { tipo: "nocaute-simultaneo", vencedor: null });
  assert.throws(() => rodada.iniciarTurno(), /não pode ser iniciado/);
  rodada.conferirDados();
});

test("Gustavo não rerrola ataque nem condição de Sobrecarga", () => {
  const rodada = jogo(ficha("Estalume", 2), ficha("Owlzin", 3), [3, 1, 2], {
    catalogo: catalogoComCurarI(), rerrolar: ({ jogador }) => jogador === 0,
  });
  turno(rodada, 36, 1);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 1, 14);
  assert.equal(eventos.filter(evento => evento.jogador === 0 && evento.repetida).length, 0);
  assert.equal(energias(rodada)[0], antes - 2);
  rodada.conferirDados();
});

test("Gustavo pode rerrolar o dado de uma habilidade de cura", () => {
  const rodada = jogo(ficha("Owlzin", 2, 3), ficha("Krakon", 0, 1), [4, 1, 6], {
    catalogo: catalogoComCurarI(), rerrolar: ({ jogador, motivo }) => jogador === 0 && motivo === "Curar",
  });
  turno(rodada, 3, 1);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 14, 2);
  assert.equal(energias(rodada)[0], antes + 5);
  assert.equal(eventos.filter(e => e.tipo === "rolagem" && e.repetida).length, 1);
  rodada.conferirDados();
});

test("Cipó Revigorante e Mergulho Restaurador curam apenas ao atingir o limiar", () => {
  for (const [nome, carta, limiar] of [["Flouly", 60, 5], ["Owlzin", 63, 2]]) {
    for (const acertou of [false, true]) {
      const monstros = new Map(catalogo.monstros);
      const original = monstros.get(id(nome));
      const rival = monstros.get(id("Krakon"));
      monstros.set(original.id, { ...original, ofensiva: 3 });
      monstros.set(rival.id, { ...rival, defesa: 4, ofensiva: 7 });
      const rodada = jogo(ficha(nome, 2, 1), ficha("Krakon", 0, 1), [6, acertou ? limiar + 1 : 1, ...(carta === 60 && acertou ? [4] : []), 1], { catalogo: { ...catalogo, monstros } });
      turno(rodada, 3, 1);
      const antes = energias(rodada)[0];
      const eventos = turno(rodada, carta, 4);
      assert.equal(energias(rodada)[0], antes + (acertou ? (carta === 60 ? 4 : 3) : 0), nome);
      assert.equal(eventos.some(e => e.tipo === "cura" && e.jogador === 0), acertou);
      rodada.conferirDados();
    }
  }
});

test("Marola Cintilante e Eco Luminoso aplicam os bônus conforme a carta rival", () => {
  for (const [nome, carta, treinador, escolha, bonus] of [["Borbulim", 61, 8, 59, 4], ["Borbulim", 61, 1, 4, 1], ["Ecolume", 62, 1, 3, 3], ["Ecolume", 62, 1, 4, 0]]) {
    const atacante = ficha(nome, 1, 1), defensor = ficha("Krakon", 0, treinador);
    const dados = escolha === 4 ? [2, 1] : [2];
    const rodada = jogo(atacante, defensor, dados);
    const antes = energias(rodada)[1];
    turno(rodada, carta, escolha);
    assert.equal(energias(rodada)[1], antes - danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 2, 0, bonus));
    rodada.conferirDados();
  }
});

test("Seiva Clara recupera 1d6+2 e Flor Revigorante recupera 5", () => {
  const monstros = new Map(catalogo.monstros);
  const flourosa = monstros.get(id("Flourosa"));
  monstros.set(flourosa.id, { ...flourosa, inatas: [...flourosa.inatas, 41] });
  for (const [nome, pontos, carta, cura] of [["Borbulim", 2, 26, 5], ["Flouly", 4, 41, 5]]) {
    const rodada = jogo(ficha(nome, pontos, 1), ficha("Krakon", 0, 1), carta === 26 ? [6, 3] : [6], { catalogo: { ...catalogo, monstros } });
    turno(rodada, 3, 1);
    const antes = energias(rodada)[0];
    const eventos = turno(rodada, carta, 2);
    assert.equal(energias(rodada)[0], antes + cura);
    assert.equal(eventos.find(e => e.tipo === "cura").valor, cura);
    rodada.conferirDados();
  }
});

test("Cipó Revigorante cede a vantagem de força ao ataque mais forte", () => {
  for (const escolha of [1, 4]) {
    const atacante = ficha("Flouly", 2, 1), defensor = ficha("Krakon", 0, 1);
    const rodada = jogo(atacante, defensor, escolha === 1 ? [4, 2, 3] : [4, 3, 2]);
    const antes = energias(rodada)[1];
    const eventos = turno(rodada, 60, escolha);
    assert.equal(energias(rodada)[1], antes - danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 4));
    assert.deepEqual(eventos.filter(e => e.tipo === "vantagem-de-forca").map(e => e.jogador), escolha === 1 ? [1] : []);
    rodada.conferirDados();
  }
});

test("Mergulho Restaurador não cura quando é bloqueado integralmente", () => {
  const rodada = jogo(ficha("Owlzin", 2, 1), ficha("Krakon", 0, 1), [6]);
  turno(rodada, 3, 1);
  const antes = energias(rodada)[0];
  const eventos = turno(rodada, 63, 2);
  assert.equal(energias(rodada)[0], antes);
  assert.ok(!eventos.some(e => e.tipo === "cura" && e.jogador === 0));
  rodada.conferirDados();
});

test("Preso não consome nem impede a cura do item Salva Vidas", () => {
  const rodada = jogo(ficha("Lamatim", 1, 1), { ...ficha("Owlzin", 0, 1), itens: [3] }, [3, 3, 3]);
  turno(rodada, 38, 3);
  rodada.responderReacao(1, false);
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(7));
  const antes = energias(rodada)[1];
  rodada.iniciarTurno();
  rodada.escolherCarta(0, 1);
  rodada.escolherCarta(1, 1);
  const eventos = rodada.responderReacao(1, true);
  assert.equal(energias(rodada)[1], antes + 4);
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(7));
  assert.ok(eventos.some(e => e.tipo === "item-consumido" && e.itemId === 3));
  turno(rodada, 3, 2);
  assert.ok(!rodada.observar(1).jogadores[1].condicoes.includes(7));
  rodada.conferirDados();
});

test("Esporos não afeta a cura de Super Cura nem consome a condição", () => {
  const rodada = jogo(ficha("Vinhabril", 1, 1), { ...ficha("Owlzin", 0, 1), itens: [2] }, [3]);
  turno(rodada, 35, 3);
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(4));
  rodada.iniciarTurno();
  rodada.escolherCarta(0, 2);
  const eventos = rodada.escolherItem(1, 2);
  assert.equal(energias(rodada)[1], 30);
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(4));
  assert.ok(!eventos.some(e => e.tipo === "rolagem" && e.motivo === "Esporos"));
  rodada.conferirDados();
});

test("Salva Vidas nega o dano do ataque sem impedir seus outros efeitos", () => {
  const rodada = jogo(ficha("Jaturru", 2, 1), { ...ficha("Owlzin", 0, 1), itens: [3] }, []);
  rodada.iniciarTurno();
  rodada.escolherCarta(0, 49);
  rodada.escolherCarta(1, 2);
  const eventos = rodada.responderReacao(1, true);
  assert.equal(energias(rodada)[1], 30);
  assert.ok(eventos.some(e => e.tipo === "dano-negado" && e.jogador === 1));
  assert.ok(rodada.observar(1).jogadores[1].condicoes.includes(3));
  rodada.conferirDados();
});

test("Esporos distingue a cura do item da cura da passiva Facho na Névoa", () => {
  const rodada = jogo(ficha("Vinhabril", 1, 1), { ...ficha("Lanterno", 0, 1), itens: [3] }, [6, 3]);
  turno(rodada, 35, 3);
  rodada.responderReacao(1, false);
  const antes = energias(rodada)[1];
  rodada.iniciarTurno();
  rodada.escolherCarta(0, 1);
  rodada.escolherCarta(1, 2);
  const eventos = rodada.responderReacao(1, true);
  assert.equal(energias(rodada)[1], antes + 4);
  assert.ok(eventos.some(e => e.tipo === "rolagem" && e.motivo === "Esporos"));
  assert.ok(!rodada.observar(1).jogadores[1].condicoes.includes(4));
  rodada.conferirDados();
});

test("Marola e Marola Cintilante não tratam Super Cura como habilidade", () => {
  for (const [nome, carta, bonus] of [["Jaturru", 30, 0], ["Borbulim", 61, 1]]) {
    const atacante = ficha(nome, 1, 1), defensor = { ...ficha("Owlzin", 0, 1), itens: [2] };
    const rodada = jogo(atacante, defensor, [3, 3]);
    turno(rodada, 1, 3);
    rodada.iniciarTurno();
    rodada.escolherCarta(0, carta);
    const eventos = rodada.escolherItem(1, 2);
    const dano = danoSemEfeitos(catalogo.monstros.get(atacante.monstroId), catalogo.monstros.get(defensor.monstroId), 3, 0, bonus);
    assert.ok(eventos.some(e => e.tipo === "dano" && e.jogador === 1 && e.valor === dano), nome);
    rodada.conferirDados();
  }
});

test("Sibilume rastreia o rival ao atingir metade da energia uma única vez na rodada", () => {
  const monstros = new Map(catalogo.monstros);
  const krakon = monstros.get(id("Krakon"));
  monstros.set(krakon.id, { ...krakon, ofensiva: 10 });
  const rodada = jogo(ficha("Sibilume", 0, 1), ficha("Krakon", 0, 1), [3, 1, 1], { catalogo: { ...catalogo, monstros } });
  const eventos = turno(rodada, 3, 1);
  assert.equal(energias(rodada)[0], 10);
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Rastreio de Sibilume"));
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(6));
  const seguinte = turno(rodada, 4, 3);
  assert.ok(!seguinte.some(e => e.tipo === "efeito-ativado" && e.efeito === "Rastreio de Sibilume"));
  assert.ok(!rodada.observar(0).jogadores[1].condicoes.includes(6));
  rodada.conferirDados();
});

test("Resguardo preserva o bônus de renovação da mão", () => {
  const atacante = ficha("Owlzin", 0, 3), alvo = ficha("Alapedra", 3, 1);
  const rodada = jogo(atacante, alvo, [4]);
  turno(rodada, 1, 2);
  turno(rodada, 2, 3);
  turno(rodada, 3, 74);
  assert.equal(rodada.observar(0).bonusOfensiva, 1);
  assert.ok(rodada.observar(0).jogadores[1].condicoes.includes(CONDICOES.RESGUARDO));
  const antes = energias(rodada)[1];
  turno(rodada, 1, 3);
  const [p, q] = [atacante, alvo].map(f => catalogo.monstros.get(f.monstroId));
  assert.equal(energias(rodada)[1], antes - (danoSemEfeitos(p, q, 4, 0, 1) - 1));
  rodada.conferirDados();
});

test("Pó de Esporos não aplica Esporos com bloqueio parcial", () => {
  for (const bloqueou of [false, true]) {
    const monstros = new Map(catalogo.monstros), krakon = monstros.get(id("Krakon"));
    monstros.set(krakon.id, { ...krakon, ofensiva: 10, inatas: [35] });
    const rodada = jogo(ficha("Krakon", 0, 1), ficha("Cinzarisco", 1, 1), bloqueou ? [4] : [4, 1], { catalogo: { ...catalogo, monstros } });
    const eventos = turno(rodada, 35, bloqueou ? 33 : 4);
    assert.equal(eventos.some(e => e.tipo === "condicao-aplicada" && e.jogador === 1 && e.condicao === 4), !bloqueou);
    if (bloqueou) assert.ok(eventos.some(e => e.tipo === "bloqueio" && e.parcial));
    rodada.conferirDados();
  }
});

test("Investida Oportunista é ataque rápido e cancela ação rival após nocaute", () => {
  const monstros = new Map(catalogo.monstros), krakon = monstros.get(id("Krakon")), owlzin = monstros.get(id("Owlzin"));
  monstros.set(krakon.id, { ...krakon, ofensiva: 20, inatas: [44] });
  monstros.set(owlzin.id, { ...owlzin, energia: 5 });
  const rodada = jogo(ficha("Krakon", 0, 1), ficha("Owlzin", 0, 1), [4], { catalogo: { ...catalogo, monstros } });
  const eventos = turno(rodada, 44, 1);
  assert.ok(eventos.some(e => e.tipo === "acao-cancelada" && e.jogador === 1 && e.motivo === "Ataque Rápido"));
  rodada.conferirDados();
});

test("Resguardo suprime os bônus da carta e de Foco sem guardar Foco para depois", () => {
  const monstros = new Map(catalogo.monstros), atacante = monstros.get(id("Krakon")), alvo = monstros.get(id("Alapedra"));
  monstros.set(atacante.id, { ...atacante, inatas: [12] });
  monstros.set(alvo.id, { ...alvo, fraquezas: ["Fogo"] });
  const rodada = jogo(ficha("Krakon", 0, 1), ficha("Alapedra", 3, 1), [3, 4], { catalogo: { ...catalogo, monstros } });
  turno(rodada, 4, 74);
  const antes = energias(rodada)[1];
  turno(rodada, 12, 3);
  assert.equal(energias(rodada)[1], antes - danoSemEfeitos(monstros.get(atacante.id), monstros.get(alvo.id), 4, 0, 0, [CONDICOES.RESGUARDO]));
  assert.equal(rodada.observar(0).jogadores[0].bonusProximoAtaque, 0);
  rodada.conferirDados();
});

test("a passiva de Sibilume também reage ao dano de Incendiar", () => {
  const monstros = new Map(catalogo.monstros), sibilume = monstros.get(id("Sibilume"));
  monstros.set(sibilume.id, { ...sibilume, energia: 2 });
  const rodada = jogo(ficha("Sibilume", 0, 1), ficha("Krakon", 2, 1), [1, 1], { catalogo: { ...catalogo, monstros } });
  turno(rodada, 4, 13);
  const eventos = rodada.iniciarTurno();
  assert.equal(energias(rodada)[0], 1);
  assert.ok(eventos.some(e => e.tipo === "efeito-ativado" && e.efeito === "Rastreio de Sibilume"));
  assert.deepEqual(rodada.observar(0).ordemDeEscolha, [1, 0]);
  rodada.conferirDados();
});

test("Escudo de Seixos recupera seis ao bloquear ataque de tipo ao qual é vulnerável", () => {
  const monstros = new Map(catalogo.monstros), alvo = monstros.get(id("Alapedra"));
  monstros.set(alvo.id, { ...alvo, fraquezas: ["Fogo"] });
  const rodada = jogo(ficha("Krakon", 0, 1), ficha("Alapedra", 2, 1), [6], { catalogo: { ...catalogo, monstros } });
  turno(rodada, 1, 3);
  const antes = energias(rodada)[1];
  const eventos = turno(rodada, 3, 17);
  assert.equal(energias(rodada)[1], antes + 6);
  assert.ok(eventos.some(e => e.tipo === "cura" && e.jogador === 1 && e.valor === 6));
  rodada.conferirDados();
});

test("Resguardo impede bônus de Fissurado e Sobrecarga sem impedir seu consumo", () => {
  for (const condicao of [3, 5]) {
    const monstros = new Map(catalogo.monstros), krakon = monstros.get(id("Krakon")), alvo = monstros.get(id("Alapedra"));
    monstros.set(krakon.id, { ...krakon, inatas: [condicao === 3 ? 34 : 68] });
    const rodada = jogo(ficha("Krakon", 0, 1), ficha("Alapedra", 3, 1), condicao === 3 ? [2, 4, 1] : [4, 6], { catalogo: { ...catalogo, monstros } });
    turno(rodada, condicao === 3 ? 34 : 68, 74);
    assert.ok(rodada.observar(0).jogadores[condicao === 3 ? 1 : 0].condicoes.includes(condicao));
    const antes = energias(rodada)[1];
    turno(rodada, 1, 3);
    assert.equal(energias(rodada)[1], antes - danoSemEfeitos(monstros.get(krakon.id), alvo, 4, 0, 0, [CONDICOES.RESGUARDO]));
    assert.ok(!rodada.observar(0).jogadores[condicao === 3 ? 1 : 0].condicoes.includes(condicao));
    rodada.conferirDados();
  }
});
