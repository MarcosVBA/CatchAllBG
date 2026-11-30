import { createServer } from "node:http";
import { readFile, access, mkdir, copyFile, rename } from "node:fs/promises";
import { constants } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { carregarCartas } from "./gerar.mjs";

const raiz = dirname(fileURLToPath(import.meta.url));

const existe = async caminho => { try { await access(caminho); return true; } catch (e) { if (e.code === "ENOENT") return false; throw e; } };
const caminho = (c, sufixo) => join(raiz, c.categoria, `${c.id}${sufixo}.png`);
let ocupado = false;
export async function revisarPedido(req, res, server) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const cartas = await carregarCartas();
    if (req.method === "GET" && url.pathname === "/") {
      res.setHeader("Content-Type", "text/html; charset=utf-8"); return res.end(await readFile(join(raiz, "revisar.html")));
    }
    if (req.method === "GET" && url.pathname === "/cartas") {
      const dados = await Promise.all(cartas.map(async c => ({ categoria: c.categoria, id: c.id, nome: c.nome, a: await existe(caminho(c, "_1")), b: await existe(caminho(c, "_2")), aprovada: await existe(caminho(c, "")) })));
      res.setHeader("Content-Type", "application/json; charset=utf-8"); return res.end(JSON.stringify(dados));
    }
    const imagem = url.pathname.match(/^\/imagem\/(monstros|habilidades|treinadores|itens|condicoes)\/(\d+)_(1|2)\.png$/);
    if (req.method === "GET" && imagem) {
      res.setHeader("Content-Type", "image/png"); return res.end(await readFile(join(raiz, imagem[1], `${imagem[2]}_${imagem[3]}.png`)));
    }
    if (req.method === "POST" && url.pathname === "/escolha") {
      if (req.headers.origin !== `http://127.0.0.1:${server.address().port}` || req.headers["content-type"] !== "application/json") { res.writeHead(403); return res.end("Origem não permitida."); }
      if (ocupado) { res.writeHead(409); return res.end("Outra escolha está em andamento."); }
      ocupado = true;
      try {
        let corpo = ""; for await (const parte of req) { corpo += parte; if (corpo.length > 4096) throw new Error("Pedido muito grande."); }
        const dado = JSON.parse(corpo);
        const c = cartas.find(x => x.categoria === dado.categoria && x.id === dado.id);
        if (!c || !["a", "b", "negar"].includes(dado.escolha)) throw new Error("Escolha inválida.");
        if (!(await existe(caminho(c, "_1"))) || !(await existe(caminho(c, "_2")))) throw new Error("As duas candidatas precisam estar disponíveis.");
        const final = caminho(c, "");
        if (dado.escolha === "negar") {
          if (await existe(final)) throw new Error("A carta já tem arte aprovada; escolha outra candidata para substituí-la.");
          if (dado.geracaoParada !== true) throw new Error("Pare o gerador antes de negar candidatas.");
          const pasta = join(raiz, "rejeitadas", c.categoria, `${c.id}-${randomUUID()}`);
          await mkdir(pasta, { recursive: true });
          await rename(caminho(c, "_1"), join(pasta, `${c.id}_1.png`));
          try { await rename(caminho(c, "_2"), join(pasta, `${c.id}_2.png`)); }
          catch (e) { await rename(join(pasta, `${c.id}_1.png`), caminho(c, "_1")); throw e; }
        } else {
          const origem = caminho(c, dado.escolha === "a" ? "_1" : "_2");
          if (await existe(final)) {
            if (dado.substituir !== true) throw new Error("A carta já tem arte aprovada; confirme a substituição.");
            const temporario = join(raiz, c.categoria, `.${c.id}-${randomUUID()}.tmp`);
            await copyFile(origem, temporario, constants.COPYFILE_EXCL);
            await rename(temporario, final);
          } else await copyFile(origem, final, constants.COPYFILE_EXCL);
        }
        res.setHeader("Content-Type", "application/json"); return res.end('{"ok":true}');
      } finally { ocupado = false; }
    }
    res.writeHead(404); res.end("Não encontrado.");
  } catch (e) { res.writeHead(e.code === "ENOENT" ? 404 : 400, { "Content-Type": "text/plain; charset=utf-8" }); res.end(e.message); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const porta = Number(process.argv[2] ?? 4179);
  if (!Number.isInteger(porta) || porta < 0 || porta > 65535) throw new Error("Porta inválida.");
  const server = createServer((req, res) => revisarPedido(req, res, server));
  server.listen(porta, "127.0.0.1", function () { console.log(`Revisão: http://127.0.0.1:${this.address().port}/`); });
}
