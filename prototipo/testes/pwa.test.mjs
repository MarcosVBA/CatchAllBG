import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const raiz = new URL("../../", import.meta.url);

test("manifesto mantém instalação no escopo do projeto em uma subpasta", async () => {
  const manifesto = JSON.parse(await readFile(new URL("manifest.webmanifest", raiz), "utf8"));
  const endereco = new URL("https://exemplo.test/projeto/manifest.webmanifest");
  assert.equal(new URL(manifesto.start_url, endereco).href, "https://exemplo.test/projeto/prototipo/");
  assert.equal(new URL(manifesto.scope, endereco).href, "https://exemplo.test/projeto/");
  assert.equal(manifesto.display, "standalone");
  for (const icone of manifesto.icons) await access(new URL(icone.src, raiz));
  assert.ok(manifesto.icons.some(icone => icone.sizes === "192x192"));
  assert.ok(manifesto.icons.some(icone => icone.sizes === "512x512" && icone.purpose === "maskable"));
});

test("service worker prepara os recursos do jogo e recupera arquivos offline", async () => {
  const fonte = await readFile(new URL("service-worker.js", raiz), "utf8");
  const ouvintes = {};
  const salvos = new Map();
  const cache = {
    async addAll(urls) {
      for (const url of urls) {
        const relativo = new URL(url).pathname.replace(/^\/projeto\//, "");
        const arquivo = relativo.endsWith("/") ? `${relativo}index.html` : relativo;
        await access(new URL(arquivo, raiz));
        salvos.set(url, { url, ok: true, type: "basic" });
      }
    },
    async match(pedido) { return salvos.get(pedido.url); },
    async put(pedido, resposta) { salvos.set(pedido.url, resposta); },
  };
  const contexto = {
    URL,
    self: { location: { href: "https://exemplo.test/projeto/service-worker.js" }, addEventListener(tipo, fn) { ouvintes[tipo] = fn; } },
    caches: { async open() { return cache; } },
    fetch: async () => { throw new Error("offline"); },
  };
  runInNewContext(fonte, contexto);
  let instalacao;
  ouvintes.install({ waitUntil(promessa) { instalacao = promessa; } });
  await instalacao;
  assert.ok(salvos.has("https://exemplo.test/projeto/prototipo/"));
  assert.ok(salvos.has("https://exemplo.test/projeto/catalogo/"));
  assert.ok(salvos.has("https://exemplo.test/projeto/cartas/monstros.csv"));
  let resposta;
  ouvintes.fetch({ request: { method: "GET", url: "https://exemplo.test/projeto/cartas/monstros.csv" }, respondWith(promessa) { resposta = promessa; } });
  assert.equal((await resposta).url, "https://exemplo.test/projeto/cartas/monstros.csv");
  let interceptado = false;
  ouvintes.fetch({ request: { method: "POST", url: "https://exemplo.test/projeto/editor/enquadramentos" }, respondWith() { interceptado = true; } });
  assert.equal(interceptado, false);
});
