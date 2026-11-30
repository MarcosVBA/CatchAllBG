import { createServer } from "node:http";
import { readFile, writeFile, rename, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { carregarCartas } from "../imagens/gerar.mjs";
import { revisarPedido } from "../imagens/revisar.mjs";
import { tabelaCsv } from "../motor/catalogo/csv.mjs";
import { lerCatalogo, TABELAS } from "../motor/catalogo/index.mjs";
import { calcularInatas, passivasPendentes } from "../editor/modelo-catalogo.mjs";
import { HABILIDADES_IMPLEMENTADAS } from "../motor/regras/cartas.mjs";

const porta = Number(process.argv[2] ?? 4178);
if (!Number.isInteger(porta) || porta < 0 || porta > 65535) throw new RangeError("Porta inválida.");

const raiz = new URL("../", import.meta.url);
const prototipo = "/prototipo/";
const publicos = [
  /^\/(?:manifest\.webmanifest|service-worker\.js|pwa\/icone-(?:32|180|192|512|mascara-512)\.png)$/,
  /^\/catalogo\/(?:index\.html|catalogo\.css|catalogo\.mjs)$/,
  /^\/prototipo\/(index\.html|estilo\.css|enquadramentos\.css|logo-nexoferas\.png|pwa\.mjs|(?:interface|partida)\/[a-z-]+\.mjs)$/,
  /^\/editor\/(?:monstros|central|modelo-catalogo|enquadramento|galeria-enquadramento)\.(?:html|mjs|css)$/,
  /^\/cartas\/todas-monstros\.html$/,
  /^\/prototipo\/trilhas\/(?:montanha|floresta|riacho)\.png$/,
  /^\/motor\/(?:catalogo\/(?:index|csv)|regras\/(?:cartas|efeitos|rodada))\.mjs$/,
  /^\/simulacao\/(?:sorteio|estrategia)\.mjs$/,
  /^\/cartas\/(?:monstros|habilidades|condicoes|treinadores|itens)\.csv$/,
  /^\/imagens\/(?:monstros|habilidades|condicoes|treinadores|itens)\/\d+\.png$/,
];
const mime = { html: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript", csv: "text/csv", png: "image/png", webmanifest: "application/manifest+json" };
const caminhoEnquadramentos = new URL("./enquadramentos.css", import.meta.url);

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

function validarEdicao(base, textos, permitirRascunhos = false) {
  const tabelas = Object.fromEntries(TABELAS.map(nome => [nome, tabelaCsv(textos[nome])]));
  for (const [nome, tipo] of Object.entries({ monstros:"monstro", habilidades:"habilidade", condicoes:"condicao", treinadores:"treinador", itens:"item" })) {
    const anterior = tabelaCsv(base[nome]), linhas = tabelas[nome], id = `id_${tipo}`, rotulo = `nome_${tipo}`;
    if (!linhas.length || Object.keys(anterior[0]).join("\0") !== Object.keys(linhas[0]).join("\0")) throw Error(`Colunas inválidas em ${nome}.csv.`);
    if (linhas.length < anterior.length || anterior.some((x, i) => linhas[i]?.[id] !== x[id])) throw Error(`IDs existentes em ${nome}.csv não podem ser alterados ou removidos.`);
    let proximo = Math.max(0, ...anterior.map(x => Number(x[id]))) + 1;
    for (const linha of linhas.slice(anterior.length)) if (linha[id] !== String(proximo++)) throw Error(`Novos IDs em ${nome}.csv devem ser sequenciais.`);
    if (linhas.some(linha => !linha[rotulo]?.trim())) throw Error(`Preencha todos os nomes em ${nome}.csv.`);
  }
  const porId = new Map(tabelas.monstros.map(m => [m.id_monstro,m]));
  for (const m of tabelas.monstros) {
    let esperadas = [];
    if (m.funcao_setup === "evolucao") {
      const origem = porId.get(m.verso_monstro), passos = origem?.melhorias_monstro.split("|") ?? [], pos = passos.indexOf(`evolucao:${m.id_monstro}`);
      if (pos < 0) throw Error(`Evolução ${m.nome_monstro} precisa estar vinculada à forma anterior.`);
      esperadas = calcularInatas(m, tabelas.monstros);
    }
    if (m.habilidades_inatas !== esperadas.join("|")) throw Error(`Habilidades herdadas incoerentes em ${m.nome_monstro}.`);
  }
  const originais = Object.fromEntries(TABELAS.map(nome => [nome, tabelaCsv(base[nome])]));
  const passivas = passivasPendentes(originais, tabelas);
  if (!permitirRascunhos) {
    if (passivas.length) throw Error("Há passivas novas ou alteradas aguardando implementação; salve como rascunho.");
    lerCatalogo(textos); return;
  }
  const rascunhos = new Set(tabelas.habilidades.filter(h => !HABILIDADES_IMPLEMENTADAS.has(Number(h.id_habilidade))).map(h => h.id_habilidade));
  if (tabelas.habilidades.some(h => rascunhos.has(h.id_habilidade) && h.tag !== "monstro")) throw Error("Habilidades em rascunho devem ser da classe monstro.");
  const escape = v => /[",\r\n]/.test(v) ? `"${v.replaceAll('"','""')}"` : v;
  const gerar = linhas => { const colunas = Object.keys(linhas[0]); return [colunas,...linhas.map(l => colunas.map(c => l[c] ?? ""))].map(l => l.map(escape).join(",")).join("\n") + "\n"; };
  const habilidades = tabelas.habilidades.filter(h => !rascunhos.has(h.id_habilidade));
  const pendentes = new Set(passivas.map(p => `${p.categoria}:${p.id}`));
  const monstros = tabelas.monstros.map(m => ({ ...m, passiva_monstro:pendentes.has(`monstros:${m.id_monstro}`) ? "" : m.passiva_monstro, habilidades_inatas:m.habilidades_inatas.split("|").filter(id => id && !rascunhos.has(id)).join("|"), melhorias_monstro:m.melhorias_monstro.split("|").filter(p => p && !(p.startsWith("habilidade:") && rascunhos.has(p.slice(11)))).join("|") }));
  const treinadores = tabelas.treinadores.map(t => ({ ...t, passiva_treinador:pendentes.has(`treinadores:${t.id_treinador}`) ? "" : t.passiva_treinador }));
  lerCatalogo({ ...textos, habilidades:gerar(habilidades), monstros:gerar(monstros), treinadores:gerar(treinadores) });
}

const servidor = createServer(async (pedido, resposta) => {
  try {
    let { pathname } = new URL(pedido.url, "http://127.0.0.1");
    if (pathname === "/editor/revisao" || pathname === "/editor/revisao/" || pathname === "/cartas" || pathname === "/escolha" || /^\/imagem\//.test(pathname)) {
      if (pathname.startsWith("/editor/revisao")) pedido.url = "/";
      await revisarPedido(pedido, resposta, servidor); return;
    }
    if (pathname === "/editor/rascunho" && pedido.method === "GET") {
      try {
        const rascunho = await readFile(new URL("../editor/rascunho-catalogo.json", import.meta.url));
        resposta.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(rascunho);
      }
      catch (erro) { if (erro.code === "ENOENT") resposta.writeHead(404).end("Nenhum rascunho."); else throw erro; }
      return;
    }
    if (pathname === "/editor/rascunho" && pedido.method === "PUT") {
      if (pedido.headers.origin !== `http://127.0.0.1:${servidor.address().port}` || pedido.headers["content-type"] !== "application/json") { resposta.writeHead(403).end("Origem não permitida."); return; }
      pedido.setEncoding("utf8");
      let corpo = "";
      for await (const parte of pedido) { corpo += parte; if (corpo.length > 3_000_000) { resposta.writeHead(413).end("Pedido muito grande."); return; } }
      let dados; try { dados = JSON.parse(corpo); if (!dados || typeof dados.original !== "string" || !dados.base || !dados.textos || !TABELAS.every(t => typeof dados.base[t] === "string" && typeof dados.textos[t] === "string")) throw Error(); }
      catch { resposta.writeHead(400).end("Dados inválidos."); return; }
      const caminho = new URL("../editor/rascunho-catalogo.json", import.meta.url);
      const gravacao = filaGravacao.then(async () => {
        const original = await readFile(caminho, "utf8").catch(e => { if (e.code === "ENOENT") return ""; throw e; });
        if (original !== dados.original) { const erro = Error("O rascunho foi alterado em outra sessão. Recarregue antes de salvar."); erro.status = 409; throw erro; }
        for (const nome of TABELAS) {
          if (await readFile(new URL(`../cartas/${nome}.csv`, import.meta.url), "utf8") !== dados.base[nome]) { const erro = Error(`O arquivo ${nome}.csv foi alterado fora da central.`); erro.status = 409; throw erro; }
          tabelaCsv(dados.textos[nome]);
        }
        validarEdicao(dados.base, dados.textos, true);
        const conteudo = JSON.stringify({ base: dados.base, textos: dados.textos });
        const temporario = new URL(`../editor/.rascunho-${randomUUID()}.tmp`, import.meta.url);
        try { await writeFile(temporario, conteudo, { flag: "wx" }); await rename(temporario, caminho); } finally { await unlink(temporario).catch(e => { if (e.code !== "ENOENT") throw e; }); }
        return conteudo;
      });
      filaGravacao = gravacao.catch(() => {});
      try { const salvo = await gravacao; resposta.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ original: salvo })); }
      catch (erro) { resposta.writeHead(erro.status ?? 400).end(erro.message); }
      return;
    }
    if (pathname === "/editor/catalogo" && pedido.method === "PUT") {
      if (pedido.headers.origin !== `http://127.0.0.1:${servidor.address().port}` || pedido.headers["content-type"] !== "application/json") { resposta.writeHead(403).end("Origem não permitida."); return; }
      pedido.setEncoding("utf8");
      let corpo = ""; for await (const parte of pedido) { corpo += parte; if (corpo.length > 3_000_000) { resposta.writeHead(413).end("Pedido muito grande."); return; } }
      let dados; try { dados = JSON.parse(corpo); if (!dados?.base || !dados?.textos || !TABELAS.every(t => typeof dados.base[t] === "string" && typeof dados.textos[t] === "string")) throw Error(); } catch { resposta.writeHead(400).end("Dados inválidos."); return; }
      const gravacao = filaGravacao.then(async () => {
        for (const nome of TABELAS) { const atual = await readFile(new URL(`../cartas/${nome}.csv`, import.meta.url), "utf8"); if (atual !== dados.base[nome]) { const e = Error(`O arquivo ${nome}.csv foi alterado fora da central.`); e.status = 409; throw e; } const antes = tabelaCsv(atual), depois = tabelaCsv(dados.textos[nome]); if (!depois.length || Object.keys(antes[0]).join("\0") !== Object.keys(depois[0]).join("\0")) throw Error(`Colunas inválidas em ${nome}.csv.`); }
        const arquivoRascunho = new URL("../editor/rascunho-catalogo.json", import.meta.url);
        const rascunhoExistente = await readFile(arquivoRascunho, "utf8").catch(e => { if (e.code === "ENOENT") return ""; throw e; });
        if (rascunhoExistente !== (dados.original ?? "")) { const e = Error("O rascunho foi alterado em outra sessão. Recarregue antes de salvar."); e.status = 409; throw e; }
        validarEdicao(dados.base, dados.textos);
        const alterados = TABELAS.filter(t => dados.textos[t] !== dados.base[t]);
        const temporarios = [], gravados = [];
        try {
          for (const nome of alterados) { const temporario = new URL(`../cartas/.central-${randomUUID()}.tmp`, import.meta.url); temporarios.push(temporario); await writeFile(temporario, dados.textos[nome], {flag:"wx"}); }
          for (let i = 0; i < alterados.length; i++) { await rename(temporarios[i], new URL(`../cartas/${alterados[i]}.csv`, import.meta.url)); gravados.push(alterados[i]); }
          if (rascunhoExistente) await unlink(arquivoRascunho);
        } catch (erro) {
          for (const nome of gravados) { const temp = new URL(`../cartas/.restaurar-${randomUUID()}.tmp`, import.meta.url); await writeFile(temp, dados.base[nome], {flag:"wx"}); await rename(temp, new URL(`../cartas/${nome}.csv`, import.meta.url)); }
          throw erro;
        } finally { for (const temp of temporarios) await unlink(temp).catch(e => { if (e.code !== "ENOENT") throw e; }); }
      });
      filaGravacao = gravacao.catch(() => {});
      try { await gravacao; resposta.writeHead(200).end("Salvo."); } catch (erro) { resposta.writeHead(erro.status ?? 400).end(erro.message); }
      return;
    }
    const csvEdicao = pathname.match(/^\/editor\/dados\/(monstros|habilidades|treinadores|itens)$/);
    if (csvEdicao && pedido.method === "PUT") {
      if (pedido.headers.origin !== `http://127.0.0.1:${servidor.address().port}` || pedido.headers["content-type"] !== "application/json") {
        resposta.writeHead(403).end("Origem não permitida."); return;
      }
      pedido.setEncoding("utf8");
      let corpo = "";
      for await (const parte of pedido) { corpo += parte; if (corpo.length > 2_000_000) { resposta.writeHead(413).end("Pedido muito grande."); return; } }
      let dados;
      try { dados = JSON.parse(corpo); if (typeof dados.original !== "string" || typeof dados.csv !== "string") throw Error("Dados inválidos."); }
      catch { resposta.writeHead(400).end("Dados inválidos."); return; }
      const arquivo = new URL(`../cartas/${csvEdicao[1]}.csv`, import.meta.url);
      const gravacao = filaGravacao.then(async () => {
        const atual = await readFile(arquivo, "utf8");
        if (atual !== dados.original) { const erro = Error("O arquivo foi alterado fora da central. Recarregue antes de salvar."); erro.status = 409; throw erro; }
        const anterior = tabelaCsv(atual), novo = tabelaCsv(dados.csv);
        if (!novo.length || Object.keys(anterior[0]).join("\0") !== Object.keys(novo[0]).join("\0")) throw Error("Colunas inválidas.");
        const tipo = { monstros: "monstro", habilidades: "habilidade", treinadores: "treinador", itens: "item" }[csvEdicao[1]];
        const ids = new Set();
        for (const linha of novo) {
          const id = linha[`id_${tipo}`];
          if (!/^[1-9]\d*$/.test(id) || ids.has(id) || !linha[`nome_${tipo}`].trim()) throw Error("IDs devem ser únicos e positivos e nomes não podem ficar vazios.");
          ids.add(id);
        }
        const textos = Object.fromEntries(await Promise.all(TABELAS.map(async nome => [nome, nome === csvEdicao[1] ? dados.csv : await readFile(new URL(`../cartas/${nome}.csv`, import.meta.url), "utf8")])));
        validarEdicao({ ...textos, [csvEdicao[1]]: atual }, textos);
        const temporario = new URL(`../cartas/.central-${randomUUID()}.tmp`, import.meta.url);
        try { await writeFile(temporario, dados.csv, { flag: "wx" }); await rename(temporario, arquivo); }
        finally { await unlink(temporario).catch(erro => { if (erro.code !== "ENOENT") throw erro; }); }
      });
      filaGravacao = gravacao.catch(() => {});
      try { await gravacao; resposta.writeHead(200).end("Salvo."); }
      catch (erro) { resposta.writeHead(erro.status ?? 400).end(erro.message); }
      return;
    }
    if (pathname === "/editor" || pathname === "/editor/") { resposta.writeHead(302, { Location: "/editor/central.html" }).end(); return; }
    if (pathname === "/editor/enquadramentos" && pedido.method === "GET") {
      const enquadramentos = await lerEnquadramentos();
      resposta.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(enquadramentos));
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
      const idsMonstros = new Set((await carregarCartas()).filter(carta => carta.categoria === "monstros").map(carta => carta.id));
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
    if (resposta.headersSent) { resposta.destroy(); return; }
    resposta.writeHead(erro.code === "ENOENT" ? 404 : 500).end("Falha ao carregar o arquivo.");
  }
});
servidor.listen(porta, "127.0.0.1", function () {
  console.log(`Nexoferas: http://127.0.0.1:${this.address().port}${prototipo}`);
});
