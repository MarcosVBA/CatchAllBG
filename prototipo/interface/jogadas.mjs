import { arteDaCarta } from "./imagens.mjs";
import { renderizarCartaHabilidade } from "./carta-habilidade.mjs";
import { renderizarCartaItem } from "./carta-item.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function eventosDaRodada(eventos, ciclo, duelo) {
  const mesmosParticipantes = evento => evento.participantes?.length === duelo.participantes.length
    && evento.participantes.every((id, i) => id === duelo.participantes[i]);
  const inicio = eventos.findLastIndex(evento => evento.tipo === "rodada-iniciada" && evento.ciclo === ciclo
    && evento.numeroRodada === duelo.numeroRodada && mesmosParticipantes(evento));
  if (inicio < 0) return [];
  return eventos.slice(inicio + 1).filter(evento => evento.ciclo === ciclo
    && evento.numeroRodada === duelo.numeroRodada && mesmosParticipantes(evento));
}

export function jogadasDaRodada(eventos, ciclo, duelo) {
  return eventosDaRodada(eventos, ciclo, duelo).filter(evento => evento.tipo === "cartas-reveladas");
}

export function renderizarCartaJogada(escolha, jogador, seuLado, catalogo) {
  const item = escolha?.itemId != null;
  const carta = item ? catalogo.itens.get(escolha.itemId) : catalogo.habilidades.get(escolha?.carta);
  if (item && carta) return `<article class="jogada-habilidade ${seuLado ? "jogada-sua" : "jogada-rival"}"><span class="jogada-jogador">${seuLado ? "Você" : html(jogador.nome)}</span>${renderizarCartaItem(null, carta)}</article>`;
  if (!item && carta) {
    const repetida = carta.id === 3 ? catalogo.habilidades.get(escolha.efeito) : null;
    const contexto = repetida ? `Repete ${repetida.nome}.` : "";
    return `<article class="jogada-habilidade ${seuLado ? "jogada-sua" : "jogada-rival"}"><span class="jogada-jogador">${seuLado ? "Você" : html(jogador.nome)}</span>${renderizarCartaHabilidade(null, carta, catalogo, contexto, escolha.forca ?? repetida?.forca)}</article>`;
  }
  const nome = carta?.nome ?? "Jogada indisponível";
  const classe = item ? "Item" : carta?.classe ?? "Habilidade";
  return `<article class="jogada-carta ${seuLado ? "jogada-sua" : "jogada-rival"}">
    <span class="jogada-jogador">${seuLado ? "Você" : html(jogador.nome)}</span>
    ${carta ? arteDaCarta(carta, "jogada-arte") : ""}<strong>${html(nome)}</strong><span class="jogada-tipo">${html(classe)}</span>
    ${carta?.efeito ? `<span class="jogada-efeito">${html(carta.efeito)}</span>` : ""}</article>`;
}

export function renderizarJogadas(eventos, visao, catalogo) {
  const duelo = visao.duelo;
  const eventosRodada = eventosDaRodada(eventos, visao.ciclo, duelo);
  const ultimaRenovacao = eventosRodada.findLastIndex(evento => evento.tipo === "maos-renovadas");
  const jogadas = eventosRodada.flatMap((evento, indice) => evento.tipo === "cartas-reveladas"
    ? [{ evento, anterior: indice < ultimaRenovacao }] : []);
  if (!jogadas.length) return `<section class="jogadas-rodada" aria-label="Cartas jogadas"><h3>Cartas jogadas</h3><p>As jogadas aparecerão aqui após o primeiro turno.</p></section>`;
  const seu = duelo.lado;
  const rival = 1 - seu;
  return `<section class="jogadas-rodada" aria-labelledby="titulo-jogadas"><h3 id="titulo-jogadas">Cartas jogadas</h3><p>Suas jogadas e as do rival, em cada turno desta rodada.</p><ol class="jogadas-pares">${jogadas.map(({ evento, anterior }) => `<li class="jogada-par${anterior ? " mao-anterior" : ""}"><span class="jogada-turno">Turno ${html(evento.turno)}${anterior ? ' <span class="sr">· mão anterior</span>' : ""}</span>${renderizarCartaJogada(evento.escolhas[seu], visao.participantes[duelo.participantes[seu]], true, catalogo)}${renderizarCartaJogada(evento.escolhas[rival], visao.participantes[duelo.participantes[rival]], false, catalogo)}</li>`).join("")}</ol></section>`;
}
