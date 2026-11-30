import { ATAQUES, BLOQUEIOS, CONDICOES, CONDICOES_NEGATIVAS, CURAS, efetiva, forcaEfetiva, fraqueza, utilidadeSemCura } from "../motor/regras/cartas.mjs";

export function pontuarUtilidadeDeMonstro(efeito, proprio, rival, efeitoRival, bonusDeFraquezaRival = 0) {
  const perdida = proprio.energiaMaxima - proprio.energia;
  switch (efeito) {
    case 19: return 1.35 + Number(BLOQUEIOS.has(efeitoRival)) * 1.4;
    case 65: return 1.65 + Number(BLOQUEIOS.has(efeitoRival)) * 1.05 + Number(rival.energia <= 8) * 0.3;
    case 66: return 1.6 + Number(efeitoRival != null && !ATAQUES.has(efeitoRival)) * 1.1 + Number(rival.energia > 7) * 0.45;
    case 67: return 0.55 + Math.min(2, perdida) * 0.65 + Number(ATAQUES.has(efeitoRival)) * 0.8;
    case 68: return proprio.condicoes.includes(5) ? 1.1 : 1.55;
    case 69: return rival.condicoes.includes(3) ? 1.8 : 1.6;
    case 70: return 0.95 + Number(!rival.condicoes.includes(4)) * 0.55
      + Number(perdida > 0 && Number.isInteger(efeitoRival) && CURAS.has(efeitoRival)) * 1.15;
    case 73: return proprio.condicoes.includes(CONDICOES.IMPETO) ? 0.4 : BLOQUEIOS.has(efeitoRival) ? 2.65 : 1.75;
    case 74: return 0.45 + Math.min(perdida, 2) * 0.65 + bonusDeFraquezaRival * 0.95;
    default: return null;
  }
}

export function escolher(visao, jogador, catalogo, rng, defensiva) {
  const proprio = visao.jogadores[jogador];
  const rival = visao.jogadores[1 - jogador];
  const revelada = visao.efeitoRevelado;
  const houveRevelacao = visao.revelada !== null;
  const forcaRival = forcaEfetiva(catalogo.habilidades, revelada, rival.condicoes);
  const bonusDeFraquezaRival = fraqueza(catalogo.monstros.get(rival.monstroId), catalogo.monstros.get(proprio.monstroId), proprio.condicoes);
  let melhor = null;
  let maior = -Infinity;
  for (const carta of visao.mao) {
    const efeito = efetiva(carta, proprio.anterior, catalogo.habilidades);
    const forca = forcaEfetiva(catalogo.habilidades, efeito, proprio.condicoes);
    let peso = pontuarUtilidadeDeMonstro(efeito, proprio, rival, revelada, bonusDeFraquezaRival);
    if (peso !== null) {
      if ([67, 70, 74].includes(efeito) && proprio.condicoes.includes(4)) peso -= 0.65;
    } else if (ATAQUES.has(efeito)) {
      peso = 2.15 + Number(rival.energia <= 6) * 0.9 + Number(efeito !== 1) * 0.25;
      if ([35, 37, 38].includes(efeito)) peso -= 0.10;
      if (efeito === 55 && visao.renovacoes > 0) peso += 0.45;
      if (proprio.condicoes.includes(2)) peso -= 0.40;
      if (BLOQUEIOS.has(revelada)) {
        const preparaFinta = efeito === 71 && !rival.condicoes.includes(CONDICOES.DESEQUILIBRADO);
        peso -= forca > forcaRival || preparaFinta ? 0.7 : 2.1;
      }
      if (ATAQUES.has(revelada)) {
        peso += Math.sign(forca - forcaRival) * 0.25;
        if (efeito === 72 && !rival.condicoes.includes(CONDICOES.DESGASTADO)) peso += 0.5;
      }
      if (CURAS.has(revelada) && [30, 61].includes(efeito)) peso += 0.8;
      if (efeito === 52 && utilidadeSemCura(catalogo.habilidades, revelada)) peso += 0.8;
      if (revelada === 13) peso += 0.5;
    } else if (efeito === 4 || efeito === 57) {
      peso = rival.energia >= 5 ? 1.8 + Number(BLOQUEIOS.has(revelada)) * 0.8 : 0.5;
    } else if (efeito === 13) {
      peso = (!rival.condicoes.includes(1) && rival.energia >= 4 ? 2.05 : -0.2) + Number(BLOQUEIOS.has(revelada)) * 2;
    } else if (BLOQUEIOS.has(efeito)) {
      peso = 1.15 + Number(proprio.energia <= 6) * 0.65 + Number(efeito !== 2) * 0.45 + Number(defensiva) * 0.50;
      if ([15, 33, 48].includes(efeito) && !proprio.condicoes.includes(7)) {
        peso += houveRevelacao && ATAQUES.has(revelada) ? 0.6 : 0.2;
      }
      if (efeito === 16 && !proprio.condicoes.includes(7)) peso += 0.4;
      if (efeito === 20 && houveRevelacao && catalogo.habilidades.get(revelada)?.classe === "monstro") peso += 0.5;
      if (efeito === 54 && rival.condicoes.includes(5)) peso += 1;
      if (ATAQUES.has(revelada)) {
        const parcial = forca < forcaRival;
        peso += parcial ? 1.45 : 2.9;
      } else if (houveRevelacao) peso -= 2;
    } else if (efeito === 9) {
      peso = proprio.condicoes.some(id => id !== 6 && CONDICOES_NEGATIVAS.has(id)) ? 3.1 : Number(proprio.energia < proprio.energiaMaxima) * 0.8;
    } else if (efeito === 64 && proprio.condicoes.some(id => id !== 6 && CONDICOES_NEGATIVAS.has(id))) {
      peso = 3.1;
    } else if (efeito === 14 || efeito === 59) {
      const perdida = proprio.energiaMaxima - proprio.energia;
      peso = Math.min(perdida, 4) * 0.75 + Number(perdida >= 3 && BLOQUEIOS.has(revelada)) * 0.8
        - Number(proprio.condicoes.includes(4)) * 0.65;
    } else if (CURAS.has(efeito)) {
      peso = 0.90 * Math.min(proprio.energiaMaxima - proprio.energia, 2) - Number(proprio.condicoes.includes(4)) * 0.65;
    }
    const pontuacao = (peso ?? -1) + (rng.uniforme() * 2.5 - 1.25);
    if (pontuacao > maior) {
      melhor = carta;
      maior = pontuacao;
    }
  }
  return melhor;
}

export function rerrolagemAutomatica({ motivo, valor }) {
  const maximo = ["Sobrecarga", "Fio Cortante", "Curar"].includes(motivo) ? 4 : 3;
  return valor <= maximo;
}
