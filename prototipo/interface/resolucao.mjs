import { descrever, forcasDoBloqueio, nomeJogada } from "./textos.mjs";
import { renderizarCartaJogada } from "./jogadas.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function destacarJogadores(texto, participantes) {
  const nomes = participantes.map((p, i) => ({ nome: p.nome, id: Number.isInteger(p.id) ? p.id : i }))
    .filter(p => typeof p.nome === "string" && p.nome.length > 0 && p.id >= 0 && p.id < 4)
    .sort((a, b) => b.nome.length - a.nome.length);
  if (!nomes.length) return html(texto);
  const alternativas = [...new Set(nomes.map(p => p.nome))].map(nome => nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const padrao = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternativas})(?![\\p{L}\\p{N}])`, "gu");
  let resultado = "", inicio = 0;
  for (const trecho of texto.matchAll(padrao)) {
    const jogador = nomes.find(p => p.nome === trecho[0]);
    resultado += html(texto.slice(inicio, trecho.index)) + `<strong class="jogador-${jogador.id}">${html(trecho[0])}</strong>`;
    inicio = trecho.index + trecho[0].length;
  }
  return resultado + html(texto.slice(inicio));
}

function nomeJogador(visao, id) {
  return visao.participantes[id]?.nome ?? "Jogador";
}

function monstroJogador(visao, id, catalogo) {
  const duelo = visao.duelo;
  const lado = duelo?.participantes?.indexOf(id) ?? -1;
  const nome = lado >= 0 ? catalogo.monstros.get(duelo.jogadores?.[lado]?.monstroId)?.nome : null;
  return nome ? `${nome} (${nomeJogador(visao, id)})` : nomeJogador(visao, id);
}

export function anunciarRolagem(evento, visao, catalogo) {
  const jogador = nomeJogador(visao, evento.jogador);
  const verbo = evento.rerrolagem || evento.repetida ? "está rerrolando" : "está rolando";
  if (evento.tipo === "dado-captura") {
    const monstro = catalogo.monstros.get(evento.monstroId)?.nome ?? "o monstro";
    return `${jogador} ${verbo} o dado para capturar ${monstro}.`;
  }
  const motivo = evento.motivo === "ataque" ? "ataque" : evento.motivo || "habilidade";
  return `${jogador} ${verbo} o dado de ${motivo} para ${monstroJogador(visao, evento.jogador, catalogo)}.`;
}

export function descreverResolucao(evento, visao, catalogo) {
  const jogador = nomeJogador(visao, evento.jogador);
  const alvo = monstroJogador(visao, evento.jogador, catalogo);
  if (evento.tipo === "cartas-reveladas") return evento.escolhas.map((escolha, i) =>
    `${nomeJogador(visao, evento.participantes[i])} escolheu ${nomeJogada(catalogo, escolha) ?? "uma ação indisponível"}`).join("; ") + ".";
  if (evento.tipo === "dado-captura") return `${jogador} tirou ${evento.valor} ${evento.rerrolagem ? "na rerrolagem" : "na tentativa"} de capturar ${catalogo.monstros.get(evento.monstroId)?.nome ?? "o monstro"}.`;
  if (evento.tipo === "rolagem") return `${jogador} tirou ${evento.valor} ${evento.repetida ? "na rerrolagem" : "no dado"} de ${evento.motivo || "habilidade"} para ${alvo}.`;
  if (evento.tipo === "dano") {
    const rival = evento.participantes?.find(id => id !== evento.jogador);
    if (evento.origem === "acao" && rival !== undefined) {
      const lado = visao.duelo?.participantes?.indexOf(evento.jogador) ?? -1;
      const monstro = lado >= 0 ? catalogo.monstros.get(visao.duelo.jogadores?.[lado]?.monstroId)?.nome : null;
      return `${jogador} recebeu ${evento.valor} de dano${monstro ? ` em ${monstro}` : ""}, causado por ${nomeJogador(visao, rival)}.`;
    }
    return `${alvo} perdeu ${evento.valor} de energia${evento.origem && evento.origem !== "dano direto" ? ` por ${evento.origem}` : ""}.`;
  }
  if (evento.tipo === "cura") return `${alvo} recuperou ${evento.valor} de energia.`;
  if (evento.tipo === "bloqueio") return `${alvo} bloqueou ${evento.parcial ? "parte do ataque" : "o ataque"} de ${nomeJogador(visao, evento.participantes?.find(id => id !== evento.jogador))}${forcasDoBloqueio(evento)}.`;
  return descrever(evento, visao, catalogo);
}

export function cartasReveladasResolucao(evento, visao, catalogo) {
  if (evento.tipo !== "cartas-reveladas" || !evento.participantes?.includes(0)) return null;
  const seu = evento.participantes.indexOf(0);
  const rival = 1 - seu;
  return [seu, rival].map(lado => renderizarCartaJogada(evento.escolhas[lado], visao.participantes[evento.participantes[lado]], lado === seu, catalogo));
}

export function renderizarReacaoItem(visao, catalogo) {
  const duelo = visao.duelo;
  const seu = duelo.lado;
  const rival = 1 - seu;
  const itemId = duelo.reacaoItem ?? 1;
  const nome = catalogo.itens.get(itemId).nome;
  const efeito = itemId === 3 ? "negar o dano do ataque e recuperar até 4 de energia" : "ignorar a habilidade rival";
  const carta = lado => {
    const jogador = duelo.participantes[lado];
    return `<div class="sequencia-carta" data-jogador="${jogador}">${renderizarCartaJogada(duelo.escolhasReveladas[lado], visao.participantes[jogador], lado === seu, catalogo)}</div>`;
  };
  return `<section class="sequencia-combate sequencia-reacao" aria-labelledby="reacao-titulo">
    ${carta(seu)}
    <div class="sequencia-centro"><div class="sequencia-painel"><div class="sequencia-cabecalho"><span>Resolução</span></div>
      <div class="sequencia-evento"><span id="reacao-titulo">Usar ${html(nome)} para ${efeito}?</span></div></div>
      <div class="reacao-botoes"><button type="button" class="botao-primario" data-acao="reacao:usar">Usar ${html(nome)}</button>
      <button type="button" class="botao-secundario" data-acao="reacao:passar">Não usar</button></div></div>
    ${carta(rival)}
  </section>`;
}

export function opcoesMaoEmEspera(duelo, escolhida) {
  return [...(duelo.mao ?? []).map(id => ({ tipo: "carta", valor: id, id: `carta:${id}` })),
    ...(duelo.itens ?? []).filter(id => id !== 3).map(id => ({ tipo: "item", valor: id, id: `item:${id}` }))]
    .filter(opcao => opcao.id !== escolhida);
}
