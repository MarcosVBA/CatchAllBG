import { test } from "node:test";
import assert from "node:assert/strict";
import { calcularInatas, inserirHabilidade } from "../modelo-catalogo.mjs";

test("habilidade nova entra antes da evolução e evolução herda somente as anteriores", () => {
  const anterior = { id_monstro:"1", funcao_setup:"inicial", habilidades_inatas:"", melhorias_monstro:"habilidade:12|evolucao:2|habilidade:30" };
  const evolucao = { id_monstro:"2", funcao_setup:"evolucao", verso_monstro:"1" };
  anterior.melhorias_monstro = inserirHabilidade(anterior.melhorias_monstro.split("|"), "75").join("|");
  assert.equal(anterior.melhorias_monstro, "habilidade:12|habilidade:75|evolucao:2|habilidade:30");
  assert.deepEqual(calcularInatas(evolucao, [anterior, evolucao]), ["12", "75"]);
  assert.deepEqual(calcularInatas(anterior, [anterior, evolucao]), []);
  assert.deepEqual(calcularInatas({ ...evolucao, verso_monstro:"99" }, [anterior]), []);
});

test("passivas novas ou com texto modificado exigem revisão sem marcar as originais", async () => {
  const { passivasPendentes } = await import("../modelo-catalogo.mjs");
  const base = {
    monstros: [{ id_monstro:"1", nome_monstro:"Um", passiva_monstro:"Rebrotar. Efeito atual." }, { id_monstro:"2", nome_monstro:"Dois", passiva_monstro:"" }],
    treinadores: [{ id_treinador:"1", nome_treinador:"Treinador", passiva_treinador:"Sorte: efeito atual." }],
  };
  assert.deepEqual(passivasPendentes(base, base), []);
  const editado = {
    monstros: [{ ...base.monstros[0], passiva_monstro:"Rebrotar. Outro efeito." }, { ...base.monstros[1], passiva_monstro:"Nova passiva. Algo acontece." }],
    treinadores: [{ ...base.treinadores[0], passiva_treinador:"Outra passiva." }],
  };
  assert.deepEqual(passivasPendentes(base, editado).map(p => `${p.categoria}:${p.id}`), ["monstros:1", "monstros:2", "treinadores:1"]);
  assert.deepEqual(passivasPendentes(base, { ...base, monstros: [{ ...base.monstros[0], passiva_monstro:"" }, base.monstros[1]] }), []);
});
