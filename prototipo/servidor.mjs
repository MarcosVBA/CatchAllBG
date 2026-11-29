import { createServer } from "node:http";
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { carregarCartas } from "../imagens/gerar.mjs";

const porta = Number(process.argv[2] ?? 4178);
if (!Number.isInteger(porta) || porta < 0 || porta > 65535) throw new RangeError("Porta inválida.");

const raiz = new URL("../", import.meta.url);
const prototipo = "/prototipo/";
const publicos = [
  /^\/(?:manifest\.webmanifest|service-worker\.js|pwa\/icone-(?:32|180|192|512|mascara-512)\.png)$/,
  /^\/catalogo\/(?:index\.html|catalogo\.css|catalogo\.mjs)$/,
  /^\/prototipo\/(index\.html|estilo\.css|enquadramentos\.css|logo-nexoferas\.png|pwa\.mjs|(?:interface|partida)\/[a-z-]+\.mjs)$/,
  /^\/editor\/(?:enquadramento|galeria-enquadramento)\.(?:html|mjs)$/,
  /^\/cartas\/todas-monstros\.html$/,
  /^\/prototipo\/trilhas\/(?:montanha|floresta|riacho)\.png$/,
  /^\/motor\/(?:catalogo\/(?:index|csv)|regras\/(?:cartas|efeitos|rodada))\.mjs$/,
  /^\/simulacao\/(?:sorteio|estrategia)\.mjs$/,
  /^\/cartas\/(?:monstros|habilidades|condicoes|treinadores|itens)\.csv$/,
  /^\/imagens\/(?:monstros|habilidades|condicoes|treinadores|itens)\/\d+\.png$/,
];
const mime = { html: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", csv: "text/csv", png: "image/png", webmanifest: "application/manifest+json" };
const caminhoEnquadramentos = new URL("./enquadramentos.css", import.meta.url);
const idsMonstros = new Set((await carregarCartas()).filter(carta => carta.categoria === "monstros").map(carta => carta.id));
let filaGravacao = Promise.resolve();

async function lerEnquadramentos() {
  const css = await readFile(caminhoEnquadramentos, "utf8");
  const padrao = /\.carta-monstro\[data-monstro="(\d+)"\], \.carta\[data-monstro="\1"\] \{ --arte-x: (-?[\d.]+)%; --arte-y: (-?[\d.]+)%; --arte-zoom: ([\d.]+); \}/g;
  return Object.fromEntries([...css.matchAll(padrao)].map(m => [m[1], { x: Number(m[2]), y: Number(m[3]), zoom: Number(m[4]) }]));
}

async function gravarEnquadramento(id, valores) {
  const atuais = await lerEnquadramentos();
  if (valores.x === 0 && valores.y === 0 && valores.zoom === 1) delete atuais[id];
  else atuais[id] = valores;
  const cabecalho = '/* Enquadramentos ajustados no editor de cartas. */\n'
    + '.carta-monstro[data-monstro], .carta[data-monstro] { --arte-x: 0%; --arte-y: 0%; --arte-zoom: 1; }\n'
    + '.carta-monstro[data-monstro] .monstro-arte .arte-carta,\n'
    + '.carta[data-monstro] .arte img { transform: translate(var(--arte-x), var(--arte-y)) scale(var(--arte-zoom)); }\n';
  const regras = Object.entries(atuais).sort((a, b) => Number(a[0]) - Number(b[0])).map(([chave, valor]) =>
    `.carta-monstro[data-monstro="${chave}"], .carta[data-monstro="${chave}"] { --arte-x: ${valor.x}%; --arte-y: ${valor.y}%; --arte-zoom: ${valor.zoom}; }\n`).join("");
  const temporario = new URL(`./enquadramentos-${randomUUID()}.tmp`, import.meta.url);
  try {
    await writeFile(temporario, cabecalho + regras, { flag: "wx" });
    await rename(temporario, caminhoEnquadramentos);
  } finally {
    await unlink(temporario).catch(erro => { if (erro.code !== "ENOENT") throw erro; });
  }
}

const servidor = createServer(async (pedido, resposta) => {
  try {
    let { pathname } = new URL(pedido.url, "http://127.0.0.1");
    if (pathname === "/editor/enquadramentos" && pedido.method === "GET") {
      resposta.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(await lerEnquadramentos()));
      return;
    }
    if (pathname === "/editor/enquadramentos" && pedido.method === "POST") {
      if (pedido.headers.origin !== `http://127.0.0.1:${servidor.address().port}` || pedido.headers["content-type"] !== "application/json") {
        resposta.writeHead(403).end("Origem não permitida."); return;
      }
      let corpo = "";
      for await (const parte of pedido) {
        corpo += parte;
        if (corpo.length > 1024) { resposta.writeHead(413).end("Pedido muito grande."); return; }
      }
      let dados;
      try { dados = JSON.parse(corpo); } catch { resposta.writeHead(400).end("Dados inválidos."); return; }
      if (!idsMonstros.has(dados.id) || !Number.isFinite(dados.x) || !Number.isFinite(dados.y) || !Number.isFinite(dados.zoom)
        || dados.zoom < 1 || dados.zoom > 3 || Math.abs(dados.x) > (dados.zoom - 1) * 50 + 0.001
        || Math.abs(dados.y) > (dados.zoom - 1) * 50 + 0.001) {
        resposta.writeHead(400).end("Enquadramento inválido."); return;
      }
      const valores = { x: Math.round(dados.x * 10) / 10, y: Math.round(dados.y * 10) / 10, zoom: Math.round(dados.zoom * 100) / 100 };
      const gravacao = filaGravacao.then(() => gravarEnquadramento(dados.id, valores));
      filaGravacao = gravacao.catch(() => {});
      await gravacao;
      resposta.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" }).end(JSON.stringify(valores));
      return;
    }
    if (pedido.method !== "GET" && pedido.method !== "HEAD") {
      resposta.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    if (["/", "/prototipo", "/catch_all_v2_prototipo", "/catch_all_v2_prototipo/"].includes(pathname)) {
      resposta.writeHead(302, { Location: prototipo }).end();
      return;
    }
    if (pathname === prototipo) pathname += "index.html";
    if (pathname === "/catalogo" || pathname === "/catalogo/") pathname = "/catalogo/index.html";
    if (!publicos.some(roteiro => roteiro.test(pathname))) {
      resposta.writeHead(404).end("Arquivo não encontrado.");
      return;
    }
    const corpo = await readFile(new URL(pathname.slice(1), raiz));
    const extensao = pathname.split(".").at(-1);
    resposta.writeHead(200, { "Content-Type": extensao === "png" ? mime.png : `${mime[extensao]}; charset=utf-8`, "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff" }).end(pedido.method === "HEAD" ? undefined : corpo);
  } catch (erro) {
    resposta.writeHead(erro.code === "ENOENT" ? 404 : 500).end("Falha ao carregar o arquivo.");
  }
});
servidor.listen(porta, "127.0.0.1", function () {
  console.log(`Nexoferas: http://127.0.0.1:${this.address().port}${prototipo}`);
});
