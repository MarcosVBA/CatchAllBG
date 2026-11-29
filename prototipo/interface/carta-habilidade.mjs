import { arteDaCarta } from "./imagens.mjs";
import { ATAQUES, BLOQUEIOS, BLOQUEIOS_PARCIAIS, CURAS } from "../../motor/regras/cartas.mjs";

const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const classes = { base: "Base", treinador: "Treinador", monstro: "Monstro" };

export function tiposDaHabilidade(habilidade) {
  const id = habilidade.id;
  if (id === 3) return ["Repetição"];
  const tipos = [];
  if (ATAQUES.has(id)) tipos.push("Ataque");
  if (BLOQUEIOS.has(id)) tipos.push(BLOQUEIOS_PARCIAIS.has(id) ? "Bloqueio parcial" : "Bloqueio");
  if (CURAS.has(id)) tipos.push(tipos.length ? "Cura possível" : "Cura");
  if (!tipos.length) tipos.push(habilidade.condicao ? "Condição" : "Suporte");
  return tipos;
}

export function renderizarCartaHabilidade(opcao, habilidade, catalogo, contexto = "") {
  const condicao = habilidade.condicao ? catalogo.condicoes.get(habilidade.condicao) : null;
  const classe = Object.hasOwn(classes, habilidade.classe) ? habilidade.classe : "base";
  const tipos = tiposDaHabilidade(habilidade).join(" · ");
  const abertura = opcao
    ? `<button type="button" class="carta carta-habilidade habilidade-${classe}" data-acao="${html(opcao.id)}" aria-label="Usar ${html(habilidade.nome)}">`
    : `<div class="carta carta-habilidade habilidade-${classe}" tabindex="0" aria-label="Habilidade ${html(habilidade.nome)}">`;
  return `${abertura}
    <span class="habilidade-topo"><span class="habilidade-nome">${html(habilidade.nome)}</span></span>
    <span class="habilidade-arte">${arteDaCarta(habilidade)}<span class="habilidade-sem-arte">Arte ainda não disponível</span></span>
    <span class="habilidade-faixa"><span>Habilidade · ${classes[classe]}</span><span>#${html(habilidade.id)}</span></span>
    <span class="habilidade-face"><span class="habilidade-tipo">${html(tipos)}</span><span class="habilidade-efeito">${html(habilidade.efeito)}</span>${condicao ? `<span class="habilidade-condicao">Condição · ${html(condicao.nome)}</span>` : ""}</span>
    <span class="monstro-detalhes" hidden><span class="monstro-bloco"><b>Efeito</b><span>${html(habilidade.efeito)}</span></span>${contexto ? `<span class="monstro-bloco"><b>Nesta jogada</b><span>${html(contexto)}</span></span>` : ""}${condicao ? `<span class="monstro-bloco"><b>Condição · ${html(condicao.nome)}</b><span>${html(condicao.descricao)}</span></span>` : ""}</span>
  </${opcao ? "button" : "div"}>`;
}
