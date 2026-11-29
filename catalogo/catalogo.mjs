import { lerCatalogo, TABELAS } from "../motor/catalogo/index.mjs";
import { renderizarCartaMonstro } from "../prototipo/interface/carta-monstro.mjs";
import { renderizarCartaHabilidade } from "../prototipo/interface/carta-habilidade.mjs";
import { renderizarCartaTreinador } from "../prototipo/interface/carta-treinador.mjs";
import { renderizarCartaItem } from "../prototipo/interface/carta-item.mjs";
import { marcadorCondicao } from "../prototipo/interface/condicoes.mjs";
import { revelarArteCarregada } from "../prototipo/interface/imagens.mjs";

const $ = id => document.getElementById(id);
const html = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const normalizar = valor => String(valor ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const categorias = [["todas", "Todas"], ["monstros", "Monstros"], ["habilidades", "Habilidades"], ["treinadores", "Treinadores"], ["itens", "Itens"], ["condicoes", "Condições"]];
let catalogo, entradas = [], categoria = "todas";

document.addEventListener("load", revelarArteCarregada, true);

function renderizarCondicao(c) {
  return `<div class="carta condicao-carta" tabindex="0" aria-label="Condição ${html(c.nome)}"><span class="condicao-carta-topo">${html(c.nome)}</span><span class="condicao-carta-centro">${marcadorCondicao(c)}</span><span class="condicao-carta-faixa">Condição · #${c.id}</span><span class="condicao-carta-texto">${html(c.descricao)}</span><span class="monstro-detalhes" hidden><span class="monstro-bloco"><b>Efeito</b><span>${html(c.descricao)}</span></span></span></div>`;
}

function carta(entrada) {
  const c = entrada.valor;
  switch (entrada.tipo) {
    case "monstros": return renderizarCartaMonstro(null, c, null, catalogo);
    case "habilidades": return renderizarCartaHabilidade(null, c, catalogo);
    case "treinadores": return renderizarCartaTreinador(null, c, catalogo);
    case "itens": return renderizarCartaItem(null, c);
    case "condicoes": return renderizarCondicao(c);
  }
}

function atualizar() {
  const busca = normalizar($("busca").value.trim());
  const filtradas = entradas.filter(e => (categoria === "todas" || e.tipo === categoria) && (!busca || e.busca.includes(busca)));
  $("categorias").innerHTML = categorias.map(([id, nome]) => `<button type="button" data-categoria="${id}" aria-pressed="${id === categoria}">${nome}</button>`).join("");
  $("estado").textContent = filtradas.length ? `${filtradas.length} ${filtradas.length === 1 ? "carta encontrada" : "cartas encontradas"} · Selecione uma carta para ver os detalhes.` : "Nenhuma carta encontrada. Experimente outra busca ou categoria.";
  $("cartas").innerHTML = filtradas.map(e => `<div class="catalogo-entrada" data-tipo="${e.tipo}" data-id="${e.valor.id}">${carta(e)}</div>`).join("");
}

function abrir(entrada) {
  const registro = entradas.find(e => e.tipo === entrada.dataset.tipo && e.valor.id === Number(entrada.dataset.id));
  if (!registro) return;
  $("detalhe-titulo").textContent = registro.valor.nome;
  $("detalhe-carta").innerHTML = carta(registro);
  const detalhes = $("detalhe-carta").querySelector(":scope > .carta > .monstro-detalhes");
  $("detalhe-texto").innerHTML = detalhes?.innerHTML || `<p>${html(registro.valor.efeito ?? registro.valor.descricao ?? "")}</p>`;
  detalhes?.remove();
  $("detalhe").showModal();
}

$("categorias").addEventListener("click", evento => {
  const botao = evento.target.closest("[data-categoria]");
  if (!botao) return;
  categoria = botao.dataset.categoria;
  atualizar();
  $("categorias").querySelector(`[data-categoria="${categoria}"]`)?.focus();
});
$("busca").addEventListener("input", atualizar);
$("cartas").addEventListener("click", evento => {
  const entrada = evento.target.closest(".catalogo-entrada");
  if (entrada) abrir(entrada);
});
$("cartas").addEventListener("keydown", evento => {
  if (evento.key !== "Enter" && evento.key !== " ") return;
  const entrada = evento.target.closest(".catalogo-entrada");
  if (entrada) { evento.preventDefault(); abrir(entrada); }
});

try {
  const textos = await Promise.all(TABELAS.map(async nome => {
    const resposta = await fetch(`../cartas/${nome}.csv`);
    if (!resposta.ok) throw new Error(`Não foi possível carregar ${nome}.csv.`);
    return [nome, await resposta.text()];
  }));
  catalogo = lerCatalogo(Object.fromEntries(textos));
  entradas = categorias.slice(1).flatMap(([tipo]) => [...catalogo[tipo].values()].map(valor => ({
    tipo, valor, busca: normalizar([valor.nome, valor.id, valor.efeito, valor.descricao, valor.descricaoPassiva, ...(valor.tipos ?? []), valor.trilha].filter(Boolean).join(" ")),
  })));
  atualizar();
} catch (erro) {
  $("estado").textContent = `Não foi possível carregar o catálogo: ${erro.message} Abra a página pelo servidor do projeto.`;
}
