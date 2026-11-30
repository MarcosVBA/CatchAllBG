export function inserirHabilidade(passos, id) {
  const resultado = [...passos];
  const evolucao = resultado.findIndex(p => p.startsWith("evolucao:"));
  resultado.splice(evolucao < 0 ? resultado.length : evolucao, 0, `habilidade:${id}`);
  return resultado;
}

export function calcularInatas(monstro, monstros) {
  if (monstro.funcao_setup !== "evolucao") return [];
  const anterior = monstros.find(m => m.id_monstro === monstro.verso_monstro);
  if (!anterior) return [];
  const passos = anterior.melhorias_monstro.split("|");
  const pos = passos.indexOf(`evolucao:${monstro.id_monstro}`);
  if (pos < 0) return [];
  return [...new Set([...(anterior.habilidades_inatas || "").split("|"), ...passos.slice(0, pos).filter(p => p.startsWith("habilidade:")).map(p => p.slice(11))].filter(Boolean))];
}
import { passiva } from "../motor/catalogo/index.mjs";

export function passivasPendentes(base, atual) {
  const pendentes = [];
  for (const [categoria, campo, id, nome] of [
    ["monstros", "passiva_monstro", "id_monstro", "nome_monstro"],
    ["treinadores", "passiva_treinador", "id_treinador", "nome_treinador"],
  ]) {
    const originais = new Map(base[categoria].map(linha => [linha[id], linha]));
    for (const linha of atual[categoria]) {
      const texto = linha[campo];
      if (!texto) continue;
      let implementada;
      if (categoria === "monstros") {
        try { passiva(texto); implementada = true; } catch { implementada = false; }
      } else implementada = texto.startsWith("Sorte:");
      if (!implementada || texto !== originais.get(linha[id])?.[campo]) {
        pendentes.push({ categoria, id: linha[id], nome: linha[nome], campo });
      }
    }
  }
  return pendentes;
}

