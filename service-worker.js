const CACHE = "nexoferas-v1";
const BASE = new URL("./", self.location.href);
const ARQUIVOS = [
  "prototipo/", "prototipo/index.html", "prototipo/estilo.css", "prototipo/enquadramentos.css", "prototipo/logo-nexoferas.png", "prototipo/pwa.mjs",
  "prototipo/trilhas/floresta.png", "prototipo/trilhas/montanha.png", "prototipo/trilhas/riacho.png",
  "catalogo/", "catalogo/index.html", "catalogo/catalogo.css", "catalogo/catalogo.mjs",
  "manifest.webmanifest", "pwa/icone-32.png", "pwa/icone-180.png", "pwa/icone-192.png", "pwa/icone-512.png", "pwa/icone-mascara-512.png",
  ...["app", "carta-habilidade", "carta-item", "carta-monstro", "carta-treinador", "condicoes", "dado", "desafios", "historico", "imagens", "jogadas", "resolucao", "simbolos-carta", "textos", "trilha-energia"].map(nome => `prototipo/interface/${nome}.mjs`),
  ...["duelo", "ia", "partida"].map(nome => `prototipo/partida/${nome}.mjs`),
  ...["index", "csv"].map(nome => `motor/catalogo/${nome}.mjs`),
  ...["cartas", "efeitos", "rodada"].map(nome => `motor/regras/${nome}.mjs`),
  ...["sorteio", "estrategia"].map(nome => `simulacao/${nome}.mjs`),
  ...["monstros", "habilidades", "condicoes", "treinadores", "itens"].map(nome => `cartas/${nome}.csv`),
];
self.addEventListener("install", evento => {
  evento.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ARQUIVOS.map(caminho => new URL(caminho, BASE).href))));
});
self.addEventListener("activate", evento => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith("nexoferas-") && nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", evento => {
  const pedido = evento.request;
  if (pedido.method !== "GET" || !pedido.url.startsWith(BASE.href)) return;
  const relativo = pedido.url.slice(BASE.href.length).split("?")[0];
  if (!/^(?:prototipo\/|catalogo\/|motor\/|simulacao\/|cartas\/|imagens\/|pwa\/|manifest\.webmanifest)/.test(relativo)) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resposta = await fetch(pedido);
      if (resposta.ok && resposta.type === "basic") await cache.put(pedido, resposta.clone()).catch(() => {});
      return resposta;
    } catch (erro) {
      const salvo = await cache.match(pedido, { ignoreSearch: true });
      if (salvo) return salvo;
      throw erro;
    }
  })());
});
