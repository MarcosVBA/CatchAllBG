import { prepararMonstro } from "../../motor/regras/cartas.mjs";
import { arteDaCarta } from "./imagens.mjs";
import { iconeCarta, paletaCarta } from "./simbolos-carta.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
const TIPO = { Fogo: "▲", Grama: "✿", Água: "≋", Rocha: "◆", Inseto: "✦", Normal: "▪",
  Noturno: "◐", Psíquico: "◉", Voador: "◈", Fada: "✶", Raio: "ϟ" };

function simboloTipo(tipo) {
  return tipo === "Água" ? iconeCarta("agua") : `<span class="simbolo-elemento" aria-hidden="true">${TIPO[tipo] ?? "•"}</span>`;
}

function tipos(monstro) {
  return monstro.tipos.map(t => `<span class="tipo tipo-${html(t)}">${simboloTipo(t)} ${html(t)}</span>`).join(" ");
}

function habilidadesHerdadas(monstro, catalogo, visitados = new Set()) {
  if (monstro.papel !== "evolucao" || visitados.has(monstro.id)) return [];
  visitados.add(monstro.id);
  const anterior = catalogo.monstros.get(monstro.verso);
  if (!anterior) return [];
  const evolucao = anterior.melhorias.findIndex(melhoria => melhoria.tipo === "evolucao" && melhoria.id === monstro.id);
  if (evolucao < 0) return [];
  return [...new Set([...habilidadesHerdadas(anterior, catalogo, visitados), ...anterior.inatas,
    ...anterior.melhorias.slice(0, evolucao).filter(melhoria => melhoria.tipo === "habilidade").map(melhoria => melhoria.id)])];
}

export function marcadoresMelhoria(quantidade) {
  const total = Number.isSafeInteger(quantidade) && quantidade >= 0 ? quantidade : 0;
  const estrelas = Array.from({ length: Math.min(total, 12) }, () => '<span class="melhoria-estrela" aria-hidden="true">★</span>').join("");
  const excedente = total > 12 ? `<span class="melhoria-excedente" aria-hidden="true">+${total - 12}</span>` : "";
  return `<span class="melhoria-marcadores" aria-label="${total} ${total === 1 ? "ponto de melhoria aplicado" : "pontos de melhoria aplicados"}">${estrelas}${excedente}</span>`;
}

export function renderizarCartaMonstro(opcao, m, equipe, catalogo) {
  const pontos = equipe ? `<span class="monstro-progresso"><span>Pontos de melhoria aplicados</span>${marcadoresMelhoria(equipe.melhorias)}</span>` : "";
  const passos = m.melhorias.map(
    e => e.tipo === "evolucao" ? `Evolui para ${catalogo.monstros.get(e.id).nome}` : catalogo.habilidades.get(e.id).nome,
  );
  const liberadas = new Set(equipe ? prepararMonstro(catalogo, equipe.monstroId, equipe.melhorias).cartas : m.inatas);
  const herdadas = habilidadesHerdadas(m, catalogo);
  const idsHabilidades = [...new Set([...herdadas, ...liberadas, ...m.inatas, ...m.melhorias.filter(e => e.tipo === "habilidade").map(e => e.id)])];
  const habilidades = idsHabilidades.map(id => {
    const habilidade = catalogo.habilidades.get(id);
    const estado = equipe ? (liberadas.has(id) ? "disponível" : "melhoria")
      : herdadas.includes(id) ? "herdada" : m.inatas.includes(id) ? "inata" : "melhoria";
    return `<span class="tooltip-habilidade"><b>${html(habilidade.nome)} <small>· ${estado}</small></b><span>${html(habilidade.efeito)}</span></span>`;
  }).join("");
  const abertura = opcao
    ? `<button type="button" class="carta carta-monstro" style="${paletaCarta(m.tipos[0])}" data-monstro="${html(m.id)}" data-acao="${html(opcao.id)}">`
    : `<div class="carta carta-monstro" style="${paletaCarta(m.tipos[0])}" data-monstro="${html(m.id)}" tabindex="0" aria-label="Carta de ${html(m.nome)}">`;
  return `${abertura}
    <span class="monstro-topo"><span class="carta-nome">${html(m.nome)}</span><span class="monstro-tipos">${tipos(m)}</span></span>
    ${equipe ? `<span class="monstro-melhorias-visiveis">${marcadoresMelhoria(equipe.melhorias)}</span>` : ""}
    <span class="monstro-arte">${arteDaCarta(m)}<span class="monstro-sem-arte">Arte ainda não disponível</span></span>
    <span class="monstro-faixa"><span>${m.papel === "inicial" ? "Monstro inicial" : m.papel === "evolucao" ? "Evolução" : "Monstro"}</span><span>#${html(m.id)}</span></span>
    <span class="monstro-face">
    <span class="monstro-atributos"><span><small>${iconeCarta("energia")} Energia</small><b>${m.energia}</b></span><span><small>${iconeCarta("ofensiva")} Ofensiva</small><b>${m.ofensiva}</b></span><span><small>${iconeCarta("defesa")} Defesa</small><b>${m.defesa}</b></span></span>
    ${passos.length ? `<span class="monstro-lista"><b>${passos.length === 1 ? "Melhoria" : "Melhorias"}</b>${passos.map((passo, i) => `<span class="monstro-passo">${iconeCarta(m.melhorias[i].tipo === "evolucao" ? "evolucao" : "habilidade")}<span>${passos.length > 1 ? `${i + 1} · ` : ""}${html(passo)}</span></span>`).join("")}</span>` : ""}
    <span class="monstro-fraqueza${passos.length ? "" : " sem-melhorias"}"><b>Fraqueza</b> ${m.fraquezas.map(t => `<span class="fraqueza-elemento tipo-${html(t)}">${simboloTipo(t)} ${html(t)}</span>`).join(" ")}</span>
    </span>
    <span class="monstro-detalhes" hidden>
      ${m.descricaoPassiva ? `<span class="monstro-bloco"><b>Passiva</b><span>${html(m.descricaoPassiva)}</span></span>` : ""}
      ${pontos}
      ${habilidades ? `<span class="monstro-bloco"><b>Habilidades</b>${habilidades}</span>` : ""}
      ${m.descricao ? `<span class="carta-descricao">${html(m.descricao)}</span>` : ""}
    </span></${opcao ? "button" : "div"}>`;
}
