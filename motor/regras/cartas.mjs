export const ATAQUES = new Set([1, 5, 6, 7, 10, 11, 12, 21, 23, 24, 25, 27, 29, 30, 31, 32, 34, 35, 37, 38, 40, 42, 44, 45, 46, 47, 49, 50, 52, 53, 55, 58, 60, 61, 62, 63, 71, 72]);
export const SUPER_CURA = "item:2";
export const SALVA_VIDAS = "item:3";
export const BLOQUEIOS = new Set([2, 8, 15, 16, 17, 20, 22, 28, 33, 36, 43, 48, 51, 54, 56]);
export const ATAQUES_RAPIDOS = new Set([5, 10, 21, 23, 25, 32, 44]);
export const CURAS = new Set([7, 9, 14, 17, 18, 22, 26, 39, 41, 43, 51, 56, 59, 60, 63, 64, 67, 70, 74, SUPER_CURA, SALVA_VIDAS]);
export const BASE = new Set([1, 2, 3]);
export const HABILIDADES_IMPLEMENTADAS = new Set([...ATAQUES, ...BLOQUEIOS, ...CURAS, 3, 4, 13, 16, 19, 20, 57, 65, 66, 68, 69, 73].filter(Number.isInteger));
export const ITENS_COMBATE = new Map([[1, "item:1"], [2, SUPER_CURA], [3, SALVA_VIDAS]]);
export const CONDICOES = { DESEQUILIBRADO: 8, FIRMEZA: 9, DESGASTADO: 10, IMPETO: 11, RESGUARDO: 12 };
export const CONDICOES_NEGATIVAS = new Set([1, 2, 3, 4, 6, 7, CONDICOES.DESEQUILIBRADO, CONDICOES.DESGASTADO]);
export const CONDICOES_IMPLEMENTADAS = new Set([1, 2, 3, 4, 5, 6, 7, ...Object.values(CONDICOES)]);

export function efetiva(carta, anterior, habilidades) {
  if (carta !== 3) return carta;
  const classe = habilidades.get(anterior)?.classe;
  const repetivel = (classe === "base" && anterior !== 3) || classe === "treinador";
  return repetivel ? anterior : null;
}

export function forcaEfetiva(habilidades, carta, condicoes = []) {
  const base = habilidades.get(carta)?.forca;
  if (base == null) return null;
  const delta = Number(condicoes.includes(CONDICOES.IMPETO))
    + Number(BLOQUEIOS.has(carta) && condicoes.includes(CONDICOES.FIRMEZA))
    - Number(condicoes.includes(CONDICOES.DESEQUILIBRADO));
  return Math.max(1, Math.min(5, base + delta));
}

export function defesaEfetiva(base, condicoes = []) {
  return Math.max(0, base - Number(condicoes.includes(CONDICOES.DESGASTADO)));
}

export function utilidadeSemCura(habilidades, efeito) {
  return habilidades.has(efeito) && efeito !== 3 && !ATAQUES.has(efeito) && !BLOQUEIOS.has(efeito) && !CURAS.has(efeito);
}

export function fraqueza(atacante, alvo, condicoesAlvo = []) {
  return Number(!condicoesAlvo.includes(CONDICOES.RESGUARDO) && atacante.tipos.some(tipo => alvo.fraquezas.includes(tipo)));
}

export function danoSemEfeitos(atacante, alvo, dado, piso = 0, bonus = 0, condicoesAlvo = []) {
  const defesa = defesaEfetiva(alvo.defesa, condicoesAlvo);
  return Math.max(piso, atacante.ofensiva - defesa + dado + fraqueza(atacante, alvo, condicoesAlvo) + bonus);
}

export function prepararMonstro(catalogo, id, pontos, evoluir = true) {
  if (!Number.isSafeInteger(pontos) || pontos < 0) {
    throw new RangeError("Melhorias precisam ser um inteiro não negativo.");
  }
  let monstro = catalogo.monstros.get(id);
  if (!monstro) throw new Error(`Monstro desconhecido: ${id}.`);
  const visitados = new Set();
  const cartas = new Set();
  while (true) {
    if (visitados.has(monstro.id)) throw new Error("Ciclo na cadeia de evolução.");
    visitados.add(monstro.id);
    const indice = monstro.melhorias.findIndex(melhoria => melhoria.tipo === "evolucao");
    for (const carta of monstro.inatas) cartas.add(carta);
    const limite = indice >= 0 && evoluir ? Math.min(pontos, indice) : pontos;
    for (const melhoria of monstro.melhorias.slice(0, limite)) {
      if (melhoria.tipo === "habilidade") cartas.add(melhoria.id);
    }
    if (indice < 0 || pontos <= indice || !evoluir) {
      return { monstro, cartas: [...cartas] };
    }
    pontos -= indice + 1;
    monstro = catalogo.monstros.get(monstro.melhorias[indice].id);
  }
}
