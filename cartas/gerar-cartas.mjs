import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lerCatalogo, TABELAS } from "../motor/catalogo/index.mjs";
import { iconeCarta, paletaCarta } from "../prototipo/interface/simbolos-carta.mjs";

const pasta = dirname(fileURLToPath(import.meta.url));
const textos = Object.fromEntries(await Promise.all(TABELAS.map(async categoria =>
  [categoria, await readFile(join(pasta, `${categoria}.csv`), "utf8")])));
const catalogo = lerCatalogo(textos);
const modelo = await readFile(join(pasta, "modelo-monstro.html"), "utf8");
const estilos = modelo.match(/<style>([\s\S]*?)<\/style>/)?.[1];
if (!estilos) throw new Error("Não foi possível ler os estilos do modelo.");
const escapar = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const simbolos = { Fogo: "▲", Grama: "✿", Água: "≋", Rocha: "◆", Inseto: "✦", Normal: "▪", Noturno: "◐", Psíquico: "◉", Voador: "◈", Fada: "✶", Raio: "ϟ" };
const etiqueta = tipo => `<span class="simbolo" aria-hidden="true">${tipo === "Água" ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M3 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/></svg>' : simbolos[tipo] ?? "•"}</span>${escapar(tipo)}`;
const cartas = [...catalogo.monstros.values()].map(m => {
  const passos = m.melhorias.map(p => p.tipo === "evolucao" ? `Evolui para ${catalogo.monstros.get(p.id).nome}` : catalogo.habilidades.get(p.id).nome);
  const melhorias = passos.map((passo, i) => `<div class="passo"><span>${iconeCarta(m.melhorias[i].tipo === "evolucao" ? "evolucao" : "habilidade")}</span><span>${i + 1} · ${escapar(passo)}</span></div>`).join("");
  const passiva = m.descricaoPassiva ? `<div class="passiva"><b>Passiva</b> ${escapar(m.descricaoPassiva)}</div>` : "";
  const inatas = m.inatas.length ? `<div class="passiva"><b>Habilidades inatas</b> ${m.inatas.map(id => escapar(catalogo.habilidades.get(id).nome)).join(" · ")}</div>` : "";
  const papel = m.papel === "inicial" ? "Monstro inicial" : m.papel === "evolucao" ? "Evolução" : "Monstro";
  return `<div class="escala"><article class="carta" style="${paletaCarta(m.tipos[0])}" data-monstro="${m.id}" aria-label="Carta de ${escapar(m.nome)}">
    <header class="cabecalho"><h2 class="nome">${escapar(m.nome)}</h2><span class="tipos-carta">${m.tipos.map(tipo => `<span class="tipo">${etiqueta(tipo)}</span>`).join("")}</span></header>
    <div class="arte"><img src="../imagens/${escapar(m.imagem)}" alt="Ilustração de ${escapar(m.nome)}" loading="lazy"></div>
    <div class="faixa"><span>${papel}</span><span>${String(m.id).padStart(3, "0")}</span></div>
    <div class="conteudo"><div class="atributos"><div><small>${iconeCarta("energia")} Energia</small><strong>${m.energia}</strong></div><div><small>${iconeCarta("ofensiva")} Ofensiva</small><strong>${m.ofensiva}</strong></div><div><small>${iconeCarta("defesa")} Defesa</small><strong>${m.defesa}</strong></div></div>
      ${passiva}${inatas}${passos.length ? `\n      <section class="melhorias"><h3 class="titulo-secao">Sequência de melhorias</h3>${melhorias}</section>` : ""}
      <footer class="rodape"><span class="fraqueza">FRAQUEZA · ${m.fraquezas.map(etiqueta).join(" ")}</span><span class="marca">NEXOFERAS</span></footer>
    </div></article></div>`;
}).join("\n");
const pagina = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nexoferas — cartas de monstro</title><link rel="stylesheet" href="../prototipo/enquadramentos.css"><style>${estilos}
  .pagina { max-width: 1500px; margin: auto; }
  .grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr)); gap: 24px; width: 100%; }
  .escala { width: 100%; }
  .tipos-carta { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 3px; }
  .passiva { margin-top: 2%; font: 600 2.4cqw/1.2 system-ui, sans-serif; }
  .passiva b { color: #8c593d; text-transform: uppercase; }
  @media print { .grade { display: grid; grid-template-columns: repeat(3, 63mm); gap: 2mm; } .escala { width: 63mm; break-inside: avoid; } .passiva { font-size: 6px; } .passo { font-size: 8px; } }
  </style></head><body><main class="pagina"><div class="controles"><h1>Cartas de monstro</h1><p>${catalogo.monstros.size} cartas · 63 × 88 mm</p><button type="button" onclick="window.print()">Imprimir ou salvar em PDF</button></div><div class="grade">${cartas}</div></main></body></html>`;
await writeFile(join(pasta, "todas-monstros.html"), pagina);
console.log(`${catalogo.monstros.size} cartas salvas em cartas/todas-monstros.html.`);
