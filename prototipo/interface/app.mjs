import { lerCatalogo, TABELAS } from "../../motor/catalogo/index.mjs";
import { efetiva, forcaEfetiva } from "../../motor/regras/cartas.mjs";
import { gerador } from "../../simulacao/sorteio.mjs";
import { avancarIas } from "../partida/ia.mjs";
import { criarPartida } from "../partida/partida.mjs";
import { FASES, descrever } from "./textos.mjs";
import { arteDaCarta, revelarArteCarregada, urlDaImagem } from "./imagens.mjs";
import { iconeCarta } from "./simbolos-carta.mjs";
import { marcadorCondicao } from "./condicoes.mjs";
import { renderizarCartaMonstro } from "./carta-monstro.mjs";
import { apresentacaoEvento, destacarEvento } from "./historico.mjs";
import { renderizarTrilhaEnergia, caminhoEnergia } from "./trilha-energia.mjs";
import { renderizarDado } from "./dado.mjs";
import { renderizarJogadas } from "./jogadas.mjs";
import { renderizarRival } from "./desafios.mjs";
import { renderizarCartaTreinador } from "./carta-treinador.mjs";
import { renderizarCartaHabilidade } from "./carta-habilidade.mjs";
import { renderizarCartaItem } from "./carta-item.mjs";
import { anunciarRolagem, descreverResolucao, cartasReveladasResolucao, destacarJogadores, opcoesMaoEmEspera, renderizarReacaoItem } from "./resolucao.mjs";

document.addEventListener("load", revelarArteCarregada, true);

const $ = id => document.getElementById(id);
const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const PERFIL = { humano: "Humano", agressiva: "Agressiva", defensiva: "Defensiva", oportunista: "Oportunista" };
const SIMBOLO = ["●", "▲", "◆", "✦"];
const TIPO = { Fogo: "▲", Grama: "✿", Água: "≋", Rocha: "◆", Inseto: "✦", Normal: "▪",
  Noturno: "◐", Psíquico: "◉", Voador: "◈", Fada: "✶", Raio: "ϟ" };
const SIMBOLO_TRILHA = { Montanha: "▲", Floresta: "✿", Riacho: "≈" };
const CLASSE_TRILHA = { Montanha: "montanha", Floresta: "floresta", Riacho: "riacho" };

let catalogo;
let partida;
let rngIa;
let semente;
let novosEventos = [];
let versao = 0;
let ultimoAnuncio = "";
let abaHistorico = "duelo";
let emDueloHumano = false;
let animando = false;
let escolhaEmEspera = null;
let origemCartaJogada = null;

const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function apresentarEventos(antes, eventos, token) {
  const relevantes = eventos.filter(e => e.tipo === "dado-captura" && e.jogador === 0
    || e.participantes?.includes(0) && ["cartas-reveladas", "rolagem", "dano", "cura", "bloqueio", "dano-negado", "acao-cancelada", "fim-da-rodada"].includes(e.tipo));
  if (!relevantes.length) return;
  animando = true;
  const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const duelo = antes.duelo;
  const participantes = duelo?.jogadores && duelo.participantes;
  const energia = participantes ? Object.fromEntries(duelo.jogadores.map((j, i) =>
    [participantes[i], { atual: j.energia, maxima: j.energiaMaxima, nome: catalogo.monstros.get(j.monstroId).nome }])) : {};
  const palco = document.createElement("section");
  palco.className = "sequencia-combate sem-cartas";
  palco.setAttribute("aria-label", "Resolução das ações");
  palco.innerHTML = `<div class="sequencia-carta sequencia-carta-sua" hidden></div><div class="sequencia-painel"><div class="sequencia-cabecalho"><span>Resolução</span></div>
    <div class="sequencia-evento" role="status" aria-live="polite"></div></div><div class="sequencia-carta sequencia-carta-rival" hidden></div>`;
  $("area-jogo").append(palco);
  const combatentes = $("area-jogo").querySelector(".combatentes");
  if (combatentes && participantes) combatentes.scrollIntoView({ block: "center", behavior: reduzido ? "instant" : "smooth" });
  const atualizarTrilha = (alteracao = null) => {
    let trilha = combatentes?.querySelector(".trilha-energia");
    if (!trilha) return 0;
    const cores = ["azul", "vermelho"];
    const posicoes = Object.fromEntries(cores.map(cor => [cor, trilha.querySelector(`.energia-marcadores .energia-cubo-${cor}`)?.getBoundingClientRect()]));
    trilha.outerHTML = renderizarTrilhaEnergia(Object.entries(energia).map(([id, e]) => ({ nome: e.nome, energia: e.atual, maxima: e.maxima, seu: Number(id) === 0 })));
    trilha = combatentes.querySelector(".trilha-energia");
    if (reduzido || !alteracao) return 0;
    let duracaoMaxima = 0;
    for (const cor of cores) {
      const cubo = trilha.querySelector(`.energia-marcadores .energia-cubo-${cor}`);
      const anterior = posicoes[cor];
      if (!cubo || !anterior) continue;
      const atual = cubo.getBoundingClientRect();
      const x = anterior.left - atual.left, y = anterior.top - atual.top;
      if (!x && !y) continue;
      const transformacao = getComputedStyle(cubo).transform;
      const caminho = cor === alteracao.cor ? caminhoEnergia(alteracao.antes, alteracao.depois) : [];
      const quadros = [{ transform: `translate(${x}px, ${y}px) ${transformacao}` }];
      for (const valor of caminho.slice(1, -1)) {
        const casa = trilha.querySelector(`[data-energia="${valor}"]`).getBoundingClientRect();
        const dx = casa.left + casa.width / 2 - (atual.left + atual.width / 2);
        const dy = casa.top + casa.height / 2 - (atual.top + atual.height / 2);
        quadros.push({ transform: `translate(${dx}px, ${dy}px) ${transformacao}` });
      }
      quadros.push({ transform: transformacao });
      const duracao = (quadros.length - 1) * 180;
      duracaoMaxima = Math.max(duracaoMaxima, duracao);
      cubo.animate(quadros, { duration: duracao, easing: "linear" });
    }
    return duracaoMaxima;
  };
  atualizarTrilha();
  const eventoEl = palco.querySelector(".sequencia-evento");
  try {
    for (const e of relevantes) {
      if (token !== versao) break;
      const mensagem = descreverResolucao(e, antes, catalogo);
      if (e.tipo === "cartas-reveladas") {
        const cartas = cartasReveladasResolucao(e, antes, catalogo);
        if (cartas) {
          for (const [i, seletor] of [".sequencia-carta-sua", ".sequencia-carta-rival"].entries()) {
            const espaco = palco.querySelector(seletor);
            espaco.innerHTML = cartas[i];
            const seu = e.participantes.indexOf(0);
            espaco.dataset.jogador = String(e.participantes[i === 0 ? seu : 1 - seu]);
            espaco.hidden = false;
          }
          palco.classList.remove("sem-cartas");
          if (!reduzido) {
            for (const [i, seletor] of [".sequencia-carta-sua", ".sequencia-carta-rival"].entries()) {
              const carta = palco.querySelector(seletor).firstElementChild;
              if (!carta) continue;
              const destino = carta.getBoundingClientRect();
              const origem = i === 0 ? origemCartaJogada : null;
              const dx = origem ? origem.left - destino.left : 0;
              const dy = origem ? origem.top - destino.top : (i === 0 ? window.innerHeight - destino.top : -destino.bottom);
              const escala = origem ? Math.min(1, origem.width / destino.width) : .85;
              carta.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${escala})`, opacity: .35 }, { transform: "translate(0, 0) scale(1)", opacity: 1 }], { duration: 750, easing: "cubic-bezier(.2,.7,.2,1)" });
            }
          }
          origemCartaJogada = null;
        }
      }
      let duracaoMovimento = 0;
      if (["rolagem", "dano", "cura"].includes(e.tipo) && !palco.classList.contains("sem-cartas")
        && !palco.classList.contains("cartas-desvanecendo")) {
        palco.classList.add("cartas-desvanecendo");
        if (e.tipo !== "rolagem" && !reduzido) await esperar(1200);
        if (token !== versao) break;
      }
      if (e.tipo === "rolagem" || e.tipo === "dado-captura") {
        eventoEl.innerHTML = `${renderizarDado(e.valor)}<span class="dado-mensagem">${destacarJogadores(anunciarRolagem(e, antes, catalogo), antes.participantes)}</span>`;
        await esperar(reduzido ? 80 : 1500);
        if (token !== versao) break;
        eventoEl.querySelector(".dado-mensagem").innerHTML = destacarJogadores(mensagem, antes.participantes);
      } else if (e.tipo === "fim-da-rodada") {
        const derrotados = Object.entries(energia).filter(([, valor]) => valor.atual <= 0);
        for (const [id] of derrotados) combatentes?.querySelector(`[data-jogador="${id}"] .carta-monstro`)?.classList.add("carta-nocauteada");
        eventoEl.innerHTML = derrotados.length ? '<strong class="ko">NOCAUTE!</strong>' : "";
      } else {
        eventoEl.innerHTML = `<span class="sequencia-mensagem">${destacarJogadores(mensagem ?? "", antes.participantes)}</span>`;
        if ((e.tipo === "dano" || e.tipo === "cura") && energia[e.jogador]) {
          const alvo = energia[e.jogador];
          const energiaAnterior = alvo.atual;
          alvo.atual = Math.max(0, Math.min(alvo.maxima, alvo.atual + (e.tipo === "cura" ? e.valor : -e.valor)));
          const card = combatentes?.querySelector(`[data-jogador="${e.jogador}"]`);
          duracaoMovimento = atualizarTrilha({ cor: e.jogador === 0 ? "azul" : "vermelho", antes: energiaAnterior, depois: alvo.atual });
          if (card) {
            card.classList.remove("recebeu-dano", "recebeu-cura");
            void card.offsetWidth;
            card.classList.add(e.tipo === "dano" ? "recebeu-dano" : "recebeu-cura");
          }
        }
      }
      await esperar(reduzido ? 80 : Math.max(duracaoMovimento + 350, e.tipo === "fim-da-rodada" ? 1650 : 1200));
    }
  } finally {
    palco.remove();
    if (token === versao) animando = false;
  }
}

async function executarAcao(acao, token) {
  const antes = partida.observar();
  const ultimo = partida.acontecimentos().at(-1)?.sequencia ?? 0;
  acao();
  const eventos = partida.acontecimentos(ultimo);
  await apresentarEventos(antes, eventos, token);
  if (token !== versao || !partida) return false;
  render();
  for (const evento of eventos.filter(e => e.tipo === "item-comprado" && e.jogador === 0)) {
    const item = catalogo.itens.get(evento.itemId);
    if (!item) continue;
    $("item-recebido-efeito").textContent = `${item.nome}. ${item.efeito}`;
    $("item-recebido-arte").innerHTML = renderizarCartaItem(null, item);
    prepararAmpliacao($("item-recebido-arte"));
    const modal = $("item-recebido");
    const fechado = new Promise(resolve => modal.addEventListener("close", resolve, { once: true }));
    modal.showModal();
    await fechado;
    if (token !== versao || !partida) return false;
  }
  return true;
}

function avisar(mensagem) {
  $("aviso").hidden = !mensagem;
  $("aviso").textContent = mensagem ?? "";
}

function tipos(monstro) {
  return monstro.tipos.map(t => `<span class="tipo tipo-${html(t)}">${simboloTipo(t)} ${html(t)}</span>`).join(" ");
}

function simboloTipo(tipo) {
  return tipo === "Água" ? iconeCarta("agua") : `<span class="simbolo-elemento" aria-hidden="true">${TIPO[tipo] ?? "•"}</span>`;
}

function atributos(m) {
  return `<span class="atributos"><span><b>${m.energia}</b> ENE</span><span><b>${m.ofensiva}</b> OFE</span><span><b>${m.defesa}</b> DEF</span></span>`;
}

function resumoMonstro(m) {
  return `<span class="tipos">${tipos(m)}</span>${atributos(m)}
    <span class="fraqueza">Fraqueza · ${html(m.fraquezas.join(", "))}</span>`;
}

function opcaoDoJogador(opcao, titulo, corpo, classe = "") {
  return `<button type="button" class="carta ${classe}" data-acao="${html(opcao.id)}">
    <span class="carta-nome">${html(titulo)}</span>${corpo}</button>`;
}

function cartaMonstro(opcao, m, equipe) {
  return renderizarCartaMonstro(opcao, m, equipe, catalogo);
}

const tooltipMonstro = document.createElement("div");
tooltipMonstro.id = "tooltip-monstro";
tooltipMonstro.className = "tooltip-monstro";
tooltipMonstro.setAttribute("role", "tooltip");
tooltipMonstro.hidden = true;
document.body.append(tooltipMonstro);
let cartaComTooltip = null;
let fecharTooltip;
let abrirTooltip;
let tooltipSuspenso = false;

function posicionarTooltip(carta) {
  const caixa = carta.getBoundingClientRect();
  const margem = 12;
  const largura = tooltipMonstro.offsetWidth;
  const altura = tooltipMonstro.offsetHeight;
  let esquerda = caixa.right + margem;
  if (esquerda + largura > window.innerWidth - margem) esquerda = caixa.left - largura - margem;
  if (esquerda < margem) esquerda = Math.max(margem, Math.min(window.innerWidth - largura - margem, caixa.left));
  const topo = Math.max(margem, Math.min(caixa.top, window.innerHeight - altura - margem));
  tooltipMonstro.style.left = `${esquerda}px`;
  tooltipMonstro.style.top = `${topo}px`;
}

function mostrarTooltip(carta) {
  clearTimeout(abrirTooltip);
  if (tooltipSuspenso || animando) return;
  clearTimeout(fecharTooltip);
  const detalhes = carta.querySelector(".monstro-detalhes");
  if (!detalhes?.textContent.trim()) return;
  if (cartaComTooltip && cartaComTooltip !== carta) cartaComTooltip.removeAttribute("aria-describedby");
  cartaComTooltip = carta;
  tooltipMonstro.innerHTML = detalhes.innerHTML;
  tooltipMonstro.hidden = false;
  carta.setAttribute("aria-describedby", tooltipMonstro.id);
  posicionarTooltip(carta);
}

function esconderTooltip(carta) {
  if (cartaComTooltip !== carta) return;
  carta.removeAttribute("aria-describedby");
  cartaComTooltip = null;
  tooltipMonstro.hidden = true;
}

function prepararAmpliacao(raiz) {
  const seletor = ".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item";
  for (const carta of raiz.querySelectorAll(seletor)) {
    if (carta.closest(".carta-ampliavel, #carta-ampliada")) continue;
    const envoltorio = document.createElement("div");
    envoltorio.className = "carta-ampliavel";
    carta.before(envoltorio);
    envoltorio.append(carta);
    const nome = carta.querySelector(".carta-nome, .treinador-nome, .habilidade-nome, .item-nome")?.textContent?.trim() || "carta";
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "botao-ampliar-carta";
    botao.setAttribute("aria-label", `Ampliar carta de ${nome}`);
    botao.title = `Ampliar carta de ${nome}`;
    botao.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="6"></circle><path d="M14.5 14.5 20 20M7 10h6M10 7v6"></path></svg>';
    botao.addEventListener("click", evento => {
      evento.stopPropagation();
      clearTimeout(abrirTooltip);
      if (cartaComTooltip) esconderTooltip(cartaComTooltip);
      const copia = carta.cloneNode(true);
      const exibicao = document.createElement("div");
      exibicao.className = copia.className;
      exibicao.style.cssText = copia.style.cssText;
      for (const propriedade of ["--giro-x", "--giro-y", "--deslocamento-x", "--deslocamento-y"]) exibicao.style.removeProperty(propriedade);
      exibicao.setAttribute("aria-label", nome);
      while (copia.firstChild) exibicao.append(copia.firstChild);
      exibicao.querySelector(".monstro-detalhes")?.remove();
      $("ampliacao-carta").replaceChildren(exibicao);
      $("carta-ampliada-titulo").textContent = `Carta de ${nome}`;
      $("carta-ampliada").showModal();
    });
    envoltorio.append(botao);
  }
}

document.addEventListener("pointerover", evento => {
  if (evento.pointerType === "touch") return;
  const carta = evento.target.closest(".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item, .marcador-condicao");
  if (carta?.closest("#carta-ampliada")) return;
  if (carta && !carta.contains(evento.relatedTarget)) {
    clearTimeout(abrirTooltip);
    if (cartaComTooltip && cartaComTooltip !== carta) esconderTooltip(cartaComTooltip);
    abrirTooltip = setTimeout(() => {
      if (carta.isConnected && carta.matches(":hover")) mostrarTooltip(carta);
    }, 600);
  }
});
document.addEventListener("pointermove", evento => {
  if (evento.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const carta = evento.target.closest(".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item");
  if (!carta) return;
  const caixa = carta.getBoundingClientRect();
  const x = Math.max(-1, Math.min(1, (evento.clientX - caixa.left) / caixa.width * 2 - 1));
  const y = Math.max(-1, Math.min(1, (evento.clientY - caixa.top) / caixa.height * 2 - 1));
  carta.style.setProperty("--giro-x", `${-y * 10}deg`);
  carta.style.setProperty("--giro-y", `${x * 10}deg`);
  carta.style.setProperty("--deslocamento-x", `${x * 4}px`);
  carta.style.setProperty("--deslocamento-y", `${y * 4}px`);
});
document.addEventListener("pointerout", evento => {
  const carta = evento.target.closest(".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item, .marcador-condicao");
  if (carta && !carta.contains(evento.relatedTarget)) {
    clearTimeout(abrirTooltip);
    for (const propriedade of ["--giro-x", "--giro-y", "--deslocamento-x", "--deslocamento-y"]) carta.style.removeProperty(propriedade);
    if (document.activeElement !== carta) fecharTooltip = setTimeout(() => esconderTooltip(carta), 250);
  }
});
tooltipMonstro.addEventListener("pointerenter", () => clearTimeout(fecharTooltip));
tooltipMonstro.addEventListener("pointerleave", () => {
  if (cartaComTooltip && document.activeElement !== cartaComTooltip) esconderTooltip(cartaComTooltip);
});
document.addEventListener("focusin", evento => {
  const carta = evento.target.closest(".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item, .marcador-condicao");
  if (carta && carta.matches(":focus-visible")) mostrarTooltip(carta);
});
document.addEventListener("focusout", evento => {
  const carta = evento.target.closest(".carta-monstro, .carta-treinador, .carta-habilidade, .carta-item, .marcador-condicao");
  if (carta && !carta.matches(":hover")) esconderTooltip(carta);
});
document.addEventListener("keydown", evento => {
  if (evento.key === "Escape") {
    clearTimeout(abrirTooltip);
    if (cartaComTooltip) esconderTooltip(cartaComTooltip);
  }
});
window.addEventListener("scroll", () => { if (cartaComTooltip) posicionarTooltip(cartaComTooltip); }, true);
window.addEventListener("resize", () => { if (cartaComTooltip) posicionarTooltip(cartaComTooltip); });

function escolhas(visao) {
  const p = visao.participantes[0];
  return visao.opcoes.map(opcao => {
    const { tipo, valor } = opcao;
    if (tipo === "treinador") {
      const treinador = catalogo.treinadores.get(valor);
      return renderizarCartaTreinador(opcao, treinador, catalogo);
    }
    if (tipo === "inicial" || tipo === "captura") return cartaMonstro(opcao, catalogo.monstros.get(valor));
    if (["melhoria", "alvo-item", "combatente", "dispensar"].includes(tipo)) {
      const m = p.equipe.find(m => m.chave === valor);
      return cartaMonstro(opcao, catalogo.monstros.get(m.formaId), m);
    }
    if (tipo === "trilha") {
      const { restantes } = visao.trilhas.find(t => t.trilha === valor);
      const tiposDaTrilha = [...new Set([...catalogo.monstros.values()].filter(m => m.trilha === valor).flatMap(m => m.tipos))];
      return `<button type="button" class="carta carta-trilha trilha-${CLASSE_TRILHA[valor]}" data-acao="${html(opcao.id)}">
        <span class="trilha-imagem" aria-hidden="true"></span>
        <span class="trilha-conteudo"><span class="trilha-cabecalho"><span class="carta-nome">${html(valor)}</span><span class="terreno" aria-hidden="true">${SIMBOLO_TRILHA[valor]}</span></span>
        <span class="carta-texto">${html(tiposDaTrilha.join(" · "))}</span><span class="destaque">${restantes} cartas</span></span></button>`;
    }
    if (tipo === "carta") {
      const h = catalogo.habilidades.get(valor);
      const jogador = visao.duelo.jogadores[visao.duelo.lado];
      const efeito = efetiva(valor, jogador.anterior, catalogo.habilidades);
      const forca = forcaEfetiva(catalogo.habilidades, efeito, jogador.condicoes);
      if (valor !== 3) return renderizarCartaHabilidade(opcao, h, catalogo, "", forca);
      const repetida = catalogo.habilidades.get(efeito);
      const contexto = repetida ? `Repete ${repetida.nome}.` : "Sem ação válida para repetir neste turno.";
      return renderizarCartaHabilidade(opcao, h, catalogo, contexto, forca);
    }
    if (tipo === "item" || tipo === "preparacao") {
      const item = catalogo.itens.get(valor);
      return renderizarCartaItem(opcao, item);
    }
    if (tipo === "reacao" && valor === "usar") return renderizarCartaItem(opcao, catalogo.itens.get(1));
    if (tipo === "desafio") {
      const rival = visao.participantes[valor];
      return renderizarRival(opcao, rival, catalogo);
    }
    const rotulos = {
      "recompensa:melhoria": ["Ponto extra", "Aplique mais uma melhoria a um monstro da equipe."],
      "recompensa:item": ["Comprar um item", "Pegue a próxima carta do baralho de itens."],
      "continuar:ciclo": ["Concluir minha vez", "Avance para a vez do próximo jogador."],
      "reacao:passar": [`Não usar ${catalogo.itens.get(1).nome}`, "Resolva as habilidades normalmente."],
      "sorte:rerrolar": ["Rerrolar d6", "O novo resultado vale para esta captura."],
      "sorte:aceitar": ["Aceitar a fuga", "Descarte essa opção e tente outro monstro."],
    };
    const [titulo, descricao] = rotulos[opcao.id];
    return opcaoDoJogador(opcao, titulo, `<span class="carta-texto">${html(descricao)}</span>`);
  }).join("");
}

function itensDeReacaoNaMao(visao) {
  const itens = [...(visao.duelo?.armadilhaDisponivel ? [1] : []), ...(visao.duelo?.itens?.includes(3) ? [3] : [])];
  return itens.map(id => `<div class="item-em-espera">${renderizarCartaItem(null, catalogo.itens.get(id))}<span class="item-momento">Usar após a revelação</span></div>`).join("");
}

function renderPlacar(visao) {
  $("placar").innerHTML = visao.participantes.map((p, i) => {
    const treinador = catalogo.treinadores.get(p.treinadorId);
    const atual = visao.vez === p.id;
    return `<article class="assento assento-${i} ${atual ? "na-vez" : ""}">
      <span class="assento-icone" aria-hidden="true">${SIMBOLO[i]}</span>
      <div><h2>${html(p.nome)}</h2><p>${PERFIL[p.perfil]}${treinador ? ` · ${html(treinador.nome)}` : ""}</p></div>
      <div class="trofeus" aria-label="${p.trofeus} troféu(s)"><b>${p.trofeus}</b><span>troféus</span></div>
    </article>`;
  }).join("");
}

function combatente(p, e, seuLado) {
  const m = catalogo.monstros.get(e.monstroId);
  const correspondentes = p.equipe.filter(entrada => entrada.formaId === e.monstroId);
  const equipe = correspondentes.length === 1 ? correspondentes[0] : null;
  const condicoes = e.condicoes.map(id => {
    const c = catalogo.condicoes.get(id);
    return marcadorCondicao(c);
  }).join("");
  return `<article class="combatente ${seuLado ? "meu-combatente" : "rival-combatente"}" data-jogador="${p.id}">
    <span class="combatente-identificacao"><span class="energia-cubo ${seuLado ? "energia-cubo-azul" : "energia-cubo-vermelho"}" aria-hidden="true"></span><span class="rotulo">${html(p.nome)}</span><span class="sr">${seuLado ? "Marcador azul" : "Marcador vermelho"}</span><span class="bonus-ofensiva" title="Bônus da rodada: +${e.bonusOfensivaRodada}; bônus para o próximo ataque: +${e.bonusProximoAtaque}." aria-label="Bônus acumulado para o próximo ataque: mais ${e.bonusAtaqueTotal}">+${e.bonusAtaqueTotal}</span></span>
    ${cartaMonstro(null, m, equipe)}
    <p class="combatente-meta">Ofensiva ${e.ofensiva} · Defesa ${e.defesa} · Mão ${e.tamanhoMao}</p>
    ${e.salvaVidasPreparado ? `<div class="condicoes"><span class="condicao" title="Nega o dano do próximo ataque recebido e recupera até 4 de energia.">✦ ${html(catalogo.itens.get(3).nome)} preparado</span></div>` : ""}
    ${condicoes ? `<div class="condicoes" aria-label="Condições">${condicoes}</div>` : ""}
  </article>`;
}

function resumoDoTurnoAnterior(visao, duelo) {
  if (duelo.turno < 2) return "";
  const revelacao = novosEventos.findLast(evento => evento.tipo === "cartas-reveladas"
    && evento.ciclo === visao.ciclo && evento.numeroRodada === duelo.numeroRodada
    && evento.turno === duelo.turno - 1 && evento.participantes?.every((id, i) => id === duelo.participantes[i]));
  if (!revelacao) return "";
  const dados = novosEventos.filter(evento => evento.tipo === "rolagem" && evento.sequencia > revelacao.sequencia
    && evento.turno === revelacao.turno && evento.numeroRodada === revelacao.numeroRodada
    && evento.participantes?.every((id, i) => id === duelo.participantes[i]));
  const rolagens = dados.length ? `<span>Dados · ${html(dados.map(d => `${visao.participantes[d.jogador].nome} ${d.valor}`).join(" · "))}</span>` : "";
  return `<div class="jogadas-recentes"><b>Turno anterior</b><span>${html(descrever(revelacao, visao, catalogo))}</span>${rolagens}</div>`;
}

function arenaDeCombate(visao) {
  const d = visao.duelo;
  if (d?.lado === undefined) return "";
  const seu = d.lado;
  const outro = 1 - seu;
  const rival = visao.participantes[d.participantes[outro]];
  const etapa = d.fase === "selecao" ? (d.repetida ? "Nova escolha após empate" : "Escolha de combatentes") : `Turno ${d.turno}`;
  const meta = `<div class="duelo-meta"><b>Rodada ${d.numeroRodada} · ${etapa}</b>
    <span>Placar ${d.placar[seu]}–${d.placar[outro]} · ${d.vitoriasNecessarias === 1 ? "Uma vitória" : "Melhor de três"}</span></div>`;
  if (d.fase === "selecao") {
    const candidatos = rival.equipe.filter(m => d.disponiveis[outro].includes(m.chave)).map(m => {
      const forma = catalogo.monstros.get(m.formaId);
      return `<li>${cartaMonstro(null, forma, m)}</li>`;
    });
    return `${meta}<section class="combatente rival-combatente candidatos-rivais" aria-labelledby="titulo-candidatos-rivais">
      <h3 id="titulo-candidatos-rivais">Combatentes disponíveis de ${html(rival.nome)}</h3>
      <ul class="cartas-candidatos">${candidatos.join("")}</ul>
    </section>`;
  }
  const ordem = d.ordemDeEscolha;
  const revelada = d.itemRevelado ? catalogo.itens.get(d.itemRevelado)?.nome : catalogo.habilidades.get(d.revelada)?.nome;
  const aviso = revelada ? `Rastreado · o rival revelou ${revelada}.`
    : ordem?.[0] === seu && d.podeEscolher ? "Rastreado · você revela antes do rival." : "";
  const fichas = d.renovacoes ? `<p class="aviso-turno">Fichas da rodada: ${d.renovacoes} · +${d.bonusOfensiva} de ofensiva para ambos</p>` : "";
  return `${meta}${fichas}
    <div class="combatentes">
      ${combatente(visao.participantes[d.participantes[seu]], d.jogadores[seu], true)}
      ${renderizarTrilhaEnergia([seu, outro].map(lado => ({ nome: catalogo.monstros.get(d.jogadores[lado].monstroId).nome, energia: d.jogadores[lado].energia, maxima: d.jogadores[lado].energiaMaxima, seu: lado === seu })))}
      ${combatente(rival, d.jogadores[outro], false)}
    </div>${resumoDoTurnoAnterior(visao, d)}${renderizarJogadas(novosEventos, visao, catalogo)}
    ${aviso ? `<p class="aviso-turno">${html(aviso)}</p>` : ""}`;
}

function renderHistorico(visao) {
  const emDuelo = evento => evento.participantes?.includes(0);
  const eventos = novosEventos.filter(abaHistorico === "duelo" ? emDuelo
    : evento => !evento.participantes || ["duelo-encerrado", "desempate-iniciado"].includes(evento.tipo))
    .map(e => ({ texto: descrever(e, visao, catalogo), evento: e, turno: e.turno, ...apresentacaoEvento(e, visao.participantes),
      destaque: ["rodada-iniciada", "repetir-rodada", "cartas-reveladas", "duelo-encerrado", "evolucao"].includes(e.tipo) }))
    .filter(e => e.texto).slice(-18).reverse();
  $("historico").innerHTML = `<h2>Histórico</h2>
    <div class="abas-historico" aria-label="Filtro do histórico">
      <button type="button" data-historico="duelo" aria-pressed="${abaHistorico === "duelo"}">Seu duelo</button>
      <button type="button" data-historico="partida" aria-pressed="${abaHistorico === "partida"}">Partida</button>
    </div>${eventos.length ? `<ol class="eventos">${eventos.map(e => `<li class="${e.destaque ? "evento-forte" : ""}">
      <span class="evento-icone" aria-hidden="true">${html(e.icone)}</span><span class="evento-corpo"><span class="evento-meta"><span class="evento-categoria">${html(e.rotulo)}</span>${e.turno ? `<span class="turno-log">Turno ${e.turno}</span>` : ""}</span>
      ${e.jogadores.length ? `<span class="evento-jogadores">${e.jogadores.map(j => `<span class="evento-jogador jogador-${j.id}"><span aria-hidden="true">${SIMBOLO[j.id]}</span> ${html(j.nome)}</span>`).join("")}</span>` : ""}<span class="evento-texto">${destacarEvento(e.texto, e.evento, catalogo)}</span></span></li>`).join("")}</ol>`
      : "<p>As ações aparecerão aqui.</p>"}`;
}

function render() {
  clearTimeout(abrirTooltip);
  tooltipSuspenso = false;
  if (cartaComTooltip) esconderTooltip(cartaComTooltip);
  const v = partida.observar();
  const maoVisivel = v.fase === "combate" && v.duelo?.lado !== undefined;
  document.body.classList.toggle("mao-ativa", maoVisivel);
  const combateVisivel = v.duelo?.lado !== undefined;
  if (combateVisivel !== emDueloHumano) {
    emDueloHumano = combateVisivel;
    abaHistorico = combateVisivel ? "duelo" : "partida";
  }
  const acontecimentos = partida.acontecimentos(novosEventos.at(-1)?.sequencia ?? 0);
  const ultimaTrilha = acontecimentos.findLast(evento => evento.tipo === "trilha-escolhida" && evento.jogador === 0);
  if (ultimaTrilha && CLASSE_TRILHA[ultimaTrilha.trilha]) document.body.dataset.trilhaFundo = CLASSE_TRILHA[ultimaTrilha.trilha];
  novosEventos.push(...acontecimentos);
  if (novosEventos.length > 1000) novosEventos = novosEventos.slice(-1000);
  renderPlacar(v);
  const treinador = catalogo.treinadores.get(v.participantes[0].treinadorId);
  const painelTreinador = $("treinador-lateral");
  painelTreinador.hidden = !treinador;
  if (treinador && painelTreinador.dataset.treinador !== String(treinador.id)) {
    painelTreinador.innerHTML = `<h2>Seu treinador</h2>${renderizarCartaTreinador(null, treinador, catalogo)}`;
    painelTreinador.dataset.treinador = String(treinador.id);
  }
  renderHistorico(v);
  const rotulo = v.emDesempate ? "Desempate" : `Ciclo ${v.ciclo} de 3`;
  const cabecalho = `<div class="etapa"><span>${rotulo}</span><span>Semente ${semente}</span></div>`;
  let titulo, detalhe, corpo = "";
  if (v.fase === "final") {
    titulo = v.campeao === 0 ? "Você venceu!" : `${v.participantes[v.campeao].nome} venceu a partida`;
    detalhe = "Placar final";
    corpo = `<ol class="classificacao">${[...v.participantes]
      .sort((a, b) => b.trofeus - a.trofeus || Number(b.id === v.campeao) - Number(a.id === v.campeao))
      .map(p => `<li><strong>${html(p.nome)}${p.id === v.campeao ? " · Campeão" : ""}</strong><span>${p.trofeus} troféu(s)</span></li>`).join("")}</ol>
      <button class="botao-primario" type="button" data-acao="nova">Jogar novamente</button>`;
  } else if (v.vez === 0) {
    const fase = FASES[v.fase];
    [, titulo, detalhe] = fase;
    if (v.fase === "combate" && v.duelo.fase === "reacao") {
      const item = catalogo.itens.get(v.duelo.reacaoItem);
      titulo = `Usar ${item.nome}?`;
      detalhe = v.duelo.reacaoItem === 3 ? "O rival revelou um ataque. Você pode negar o dano e recuperar energia." : "As habilidades foram reveladas. Você pode ignorar o efeito da habilidade rival.";
    }
    if (v.fase === "sorte-captura") detalhe = `Você tirou ${v.captura.rolagem}. ${detalhe}`;
    if (v.fase === "melhoria" && v.motivoMelhoria === "duelo") detalhe = `Você ganhou o duelo. ${detalhe}`;
    const opcoesDeMonstro = v.opcoes.some(opcao => ["inicial", "captura", "melhoria", "alvo-item", "combatente", "dispensar"].includes(opcao.tipo));
    if (v.fase === "combate") escolhaEmEspera = null;
    corpo = v.fase === "combate" && v.duelo.fase === "reacao"
      ? `${renderizarReacaoItem(v, catalogo)}<section class="mao-combate mao-em-espera" aria-label="Sua mão de cartas, aguardando a resolução"><div class="mao-combate-cartas">${escolhas({ ...v, opcoes: opcoesMaoEmEspera(v.duelo, v.duelo.escolhasReveladas[v.duelo.lado].itemId ? `item:${v.duelo.escolhasReveladas[v.duelo.lado].itemId}` : `carta:${v.duelo.escolhasReveladas[v.duelo.lado].carta}`) })}${itensDeReacaoNaMao(v)}</div></section>`
      : v.fase === "combate"
      ? `<section class="mao-combate" aria-label="Sua mão de cartas"><div class="mao-combate-cartas">${escolhas(v)}${itensDeReacaoNaMao(v)}</div></section>`
      : v.fase === "poscaptura"
      ? `<div class="preparacao-acoes">${escolhas({ ...v, opcoes: v.opcoes.filter(opcao => opcao.tipo === "continuar") })}</div>
        <div class="preparacao-itens" aria-label="Itens de preparação">${escolhas({ ...v, opcoes: v.opcoes.filter(opcao => opcao.tipo === "preparacao") })}</div>`
      : `<div class="escolhas${opcoesDeMonstro || v.fase === "treinador" ? " escolhas-monstros" : ""}${v.fase === "desafio" ? " escolhas-desafios" : ""}">${escolhas(v)}</div>`;
  } else {
    titulo = `${v.participantes[v.vez].nome} está jogando`;
    detalhe = FASES[v.fase]?.[0] ?? "";
    if (maoVisivel) {
      const opcoesMao = opcoesMaoEmEspera(v.duelo, escolhaEmEspera);
      corpo = `<section class="mao-combate mao-em-espera" aria-label="Sua mão de cartas, aguardando o rival"><div class="mao-combate-cartas">${opcoesMao.length ? escolhas({ ...v, opcoes: opcoesMao }) : v.duelo.armadilhaDisponivel ? "" : '<span class="mao-vazia">Nenhuma carta disponível nesta mão.</span>'}${itensDeReacaoNaMao(v)}</div></section>`;
    }
  }
  $("area-jogo").innerHTML = `${cabecalho}<div class="arena-titulo"><h2 tabindex="-1" id="titulo-fase">${html(titulo)}</h2>
    <p>${html(detalhe)}</p></div>${arenaDeCombate(v)}${corpo}`;
  prepararAmpliacao($("partida"));
  const listaJogadas = $("area-jogo").querySelector(".jogadas-pares");
  if (listaJogadas) listaJogadas.scrollLeft = listaJogadas.scrollWidth;
  for (const botao of $("area-jogo").querySelectorAll(".mao-em-espera button[data-acao]")) botao.setAttribute("aria-disabled", "true");
  const anuncio = v.vez === 0 || v.fase === "final" ? titulo : "";
  if (anuncio !== ultimoAnuncio) {
    $("fase-anunciada").textContent = anuncio;
    ultimoAnuncio = anuncio;
  }
}

function moverIas(token) {
  if (token !== versao || !partida || partida.vez === 0 || partida.vez === null) return;
  requestAnimationFrame(async () => {
    if (token !== versao) return;
    try {
      const visao = partida.observar();
      const limite = visao.duelo?.lado !== undefined ? 1 : 24;
      if (!await executarAcao(() => avancarIas(partida, catalogo, rngIa, limite), token)) return;
      if (partida.vez === 0 || partida.vez === null) ($("area-jogo").querySelector('.sequencia-reacao [data-acao="reacao:usar"]') ?? $("titulo-fase"))?.focus({ preventScroll: true });
      else moverIas(token);
    } catch (erro) {
      avisar(`A partida foi interrompida. ${erro.message}`);
    }
  });
}

function voltarAoInicio() {
  versao++;
  animando = false;
  partida = null;
  escolhaEmEspera = null;
  origemCartaJogada = null;
  document.body.classList.remove("partida-em-andamento");
  document.body.dataset.trilhaFundo = "floresta";
  document.body.classList.remove("mao-ativa");
  $("partida").hidden = true;
  $("entrada").hidden = false;
  $("nova-partida").hidden = true;
  avisar("");
  $("comecar").focus();
}

const CHAVE_CONFIGURACAO = "nexoferas-configuracoes-sessao";
function salvarConfiguracao() {
  try {
    sessionStorage.setItem(CHAVE_CONFIGURACAO, JSON.stringify({
      semente: $("semente").value,
      perfis: [1, 2, 3].map(id => $(`perfil-bot-${id}`).value),
      nomes: [1, 2, 3].map(id => $(`nome-bot-${id}`).value),
    }));
  } catch { /* A partida continua disponível se o armazenamento estiver bloqueado. */ }
}

function restaurarConfiguracao() {
  try {
    const dados = JSON.parse(sessionStorage.getItem(CHAVE_CONFIGURACAO) || "null");
    if (!dados || typeof dados !== "object") return;
    if (typeof dados.semente === "string" && /^\d{0,10}$/.test(dados.semente)) $("semente").value = dados.semente;
    for (const id of [1, 2, 3]) {
      const perfil = dados.perfis?.[id - 1];
      const nome = dados.nomes?.[id - 1];
      if (["agressiva", "defensiva", "oportunista"].includes(perfil)) $(`perfil-bot-${id}`).value = perfil;
      if (typeof nome === "string") $(`nome-bot-${id}`).value = nome.slice(0, 24);
    }
  } catch { /* Configuração indisponível ou inválida: usa os valores iniciais. */ }
}

restaurarConfiguracao();
$("configuracao").addEventListener("input", salvarConfiguracao);
$("configuracao").addEventListener("change", salvarConfiguracao);
$("configuracao").addEventListener("submit", evento => {
  evento.preventDefault();
  if (!catalogo) return;
  const campo = $("semente").value.trim();
  semente = campo ? Number(campo) : crypto.getRandomValues(new Uint32Array(1))[0];
  if (!Number.isSafeInteger(semente) || semente < 0 || semente > 0xFFFFFFFF) {
    avisar("A semente deve estar entre 0 e 4294967295.");
    return;
  }
  try {
    versao++;
    const perfisBots = [1, 2, 3].map(id => $(`perfil-bot-${id}`).value);
    const nomesBots = [1, 2, 3].map(id => $(`nome-bot-${id}`).value);
    partida = criarPartida({ catalogo, rng: gerador(semente), perfisBots, nomesBots });
    escolhaEmEspera = null;
    origemCartaJogada = null;
    rngIa = gerador(semente ^ 0x6A09E667);
    novosEventos = [];
    document.body.dataset.trilhaFundo = "floresta";
    abaHistorico = "partida";
    emDueloHumano = false;
    $("entrada").hidden = true;
    document.body.classList.add("partida-em-andamento");
    $("partida").hidden = false;
    $("nova-partida").hidden = false;
    avisar("");
    render();
    moverIas(versao);
  } catch (erro) {
    avisar(erro.message);
  }
});

$("area-jogo").addEventListener("click", async evento => {
  const botao = evento.target.closest("button[data-acao]");
  if (!botao || !partida) return;
  if (botao.dataset.acao === "nova") {
    voltarAoInicio();
    return;
  }
  if (animando || partida.vez !== 0 || botao.closest(".mao-em-espera")) return;
  tooltipSuspenso = true;
  clearTimeout(abrirTooltip);
  clearTimeout(fecharTooltip);
  if (cartaComTooltip) esconderTooltip(cartaComTooltip);
  try {
    const token = versao;
    if (partida.observar().fase === "combate" && partida.observar().duelo?.fase === "escolha") {
      escolhaEmEspera = botao.dataset.acao;
      const caixa = botao.getBoundingClientRect();
      origemCartaJogada = { left: caixa.left, top: caixa.top, width: caixa.width };
      botao.closest(".carta-ampliavel")?.classList.add("carta-em-transito");
    }
    if (!await executarAcao(() => partida.agir(0, botao.dataset.acao), token)) return;
    avisar("");
    if (partida.vez === 0 || partida.vez === null) ($("area-jogo").querySelector('.sequencia-reacao [data-acao="reacao:usar"]') ?? $("titulo-fase"))?.focus({ preventScroll: true });
    moverIas(versao);
  } catch (erro) {
    escolhaEmEspera = null;
    origemCartaJogada = null;
    botao.closest(".carta-ampliavel")?.classList.remove("carta-em-transito");
    tooltipSuspenso = false;
    avisar(erro.message);
  }
});

$("historico").addEventListener("click", evento => {
  const botao = evento.target.closest("button[data-historico]");
  if (!botao || !partida) return;
  abaHistorico = botao.dataset.historico;
  renderHistorico(partida.observar());
  $("historico").querySelector(`[data-historico="${abaHistorico}"]`).focus();
});
$("nova-partida").addEventListener("click", voltarAoInicio);
$("abrir-regras").addEventListener("click", () => $("regras").showModal());
$("regras-inicio").addEventListener("click", () => $("regras").showModal());

async function iniciarIlustracoesIniciais(catalogo) {
  const urls = [...catalogo.monstros.values()].filter(m => m.papel === "inicial")
    .map(m => urlDaImagem(m.imagem)).filter(Boolean);
  const carregadas = await Promise.all(urls.map(url => new Promise(resolve => {
    const imagem = new Image();
    imagem.onload = () => resolve(url);
    imagem.onerror = () => resolve(null);
    imagem.src = url;
  })));
  const disponiveis = carregadas.filter(Boolean);
  const camadas = [...document.querySelectorAll(".entrada-arte")];
  if (disponiveis.length < 2 || camadas.length !== 2) return;
  let indice = Math.max(0, disponiveis.indexOf(camadas[0].src));
  let ativa = 0;
  setInterval(() => {
    if ($("entrada").hidden || document.hidden) return;
    indice = (indice + 1) % disponiveis.length;
    const proxima = 1 - ativa;
    camadas[proxima].src = disponiveis[indice];
    camadas[proxima].classList.add("ativa");
    camadas[ativa].classList.remove("ativa");
    ativa = proxima;
  }, 3000);
}

try {
  const textos = await Promise.all(TABELAS.map(async nome => {
    const resposta = await fetch(new URL(`../../cartas/${nome}.csv`, import.meta.url));
    if (!resposta.ok) throw new Error(`Não foi possível carregar ${nome}.csv.`);
    return [nome, await resposta.text()];
  }));
  catalogo = lerCatalogo(Object.fromEntries(textos));
  void iniciarIlustracoesIniciais(catalogo);
  $("comecar").disabled = false;
  $("carregamento").hidden = true;
} catch (erro) {
  $("carregamento").textContent = `${erro.message} Abra o protótipo pelo servidor local indicado no README.`;
}
