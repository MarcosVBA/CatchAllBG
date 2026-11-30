import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { carregarCartas, montarPrompt, opcoesDe } from "../gerar.mjs";
import { executarCandidatas } from "../gerar-candidatas.mjs";

test("CSV aponta para a imagem final de todos os registros e prompt inclui evolução", async () => {
  const cartas = await carregarCartas();
  assert.equal(cartas.length, 158);
  for (const carta of cartas) assert.equal(carta.dados.imagem, `${carta.categoria}/${carta.id}.png`);
  const evolucao = cartas.find(carta => carta.categoria === "monstros" && carta.id === 2);
  const prompt = montarPrompt("{{categoria}} {{nome}} {{dados}} {{anterior}}", evolucao);
  assert.match(prompt, /Traços herdados de Krakon: Escamas vermelhas/);
  assert.match(prompt, /Cena: Na encosta vulcânica/);
  assert.doesNotMatch(prompt, /clareira de basalto/);
  assert.doesNotMatch(prompt, /imagem: monstros/);
});

test("compara composições A e B usando apenas a arte final da forma anterior", async () => {
  const saida = await mkdtemp(join(tmpdir(), "catchall-referencia-"));
  try {
    const pasta = join(saida, "monstros");
    await mkdir(pasta);
    const png = Buffer.from("89504e470d0a1a0a00000000", "hex");
    await writeFile(join(pasta, "1.png"), png);
    await writeFile(join(pasta, "1_1.png"), "candidata");
    const o = { ...opcoesDe(["--categoria", "monstros", "--ids", "2", "--saida", saida]), gerar: true };
    const pedidos = [];
    await executarCandidatas(o, {
      chave: "teste",
      log() {},
      requisitar: async (_, req) => {
        pedidos.push(JSON.parse(req.body));
        return { ok: true, json: async () => ({ data: [{ b64_json: png.toString("base64") }] }) };
      },
    });
    assert.equal(pedidos.length, 2);
    assert.match(pedidos[0].prompt, /^Ilustre Krakuron[\s\S]+corpo inteiro em três quartos/);
    assert.match(pedidos[1].prompt, /Enquadramento: Aproxime a câmera da ação[^\n]+De baixo, junto à fenda/);
    for (const pedido of pedidos) {
      assert.deepEqual(pedido.input_references, [{ type: "image_url", image_url: { url: `data:image/png;base64,${png.toString("base64")}` } }]);
      assert.match(pedido.prompt, /Use a imagem anexa como referência de identidade/);
    }
    assert.deepEqual((await readdir(pasta)).sort(), ["1.png", "1_1.png", "2_1.png", "2_2.png"]);
  } finally { await rm(saida, { recursive: true, force: true }); }
});

test("prioriza traços visuais e mantém orientações individuais dos treinadores", async () => {
  const cartas = await carregarCartas();
  const orientacoes = JSON.parse(await readFile(new URL("../orientacoes.json", import.meta.url), "utf8"));
  const modelo = "{{nome}} {{categoria}} {{orientacao}} {{dados}} {{anterior}}";
  const monstro = montarPrompt(modelo, cartas.find(c => c.categoria === "monstros" && c.id === 1), orientacoes);
  assert.match(monstro, /escamas vermelhas, focinho curto de carvão/);
  assert.doesNotMatch(monstro, /estrategia_monstro|ofensiva:|fraquezas:/);
  for (const id of [1, 2]) {
    const prompt = montarPrompt(modelo, cartas.find(c => c.categoria === "treinadores" && c.id === id), orientacoes);
    assert.match(prompt, /branc[oa] de pele clara/);
  }
  assert.match(montarPrompt(modelo, cartas.find(c => c.categoria === "treinadores" && c.id === 3), orientacoes), /moreno.*cabelo crespo/);
});

test("cada habilidade tem cena própria e as duas candidatas preservam a mesma ação", async () => {
  const cartas = await carregarCartas();
  const orientacoes = JSON.parse(await readFile(new URL("../orientacoes.json", import.meta.url), "utf8"));
  const modelo = await readFile(new URL("../prompt.txt", import.meta.url), "utf8");
  const habilidades = cartas.filter(carta => carta.categoria === "habilidades");
  assert.equal(Object.keys(orientacoes.cartas.habilidades).length, habilidades.length);
  for (const carta of habilidades) {
    const cena = orientacoes.cartas.habilidades[carta.id];
    assert.ok(cena?.startsWith("Cena específica:"), carta.nome);
    for (const versao of [1, 2]) {
      const prompt = montarPrompt(modelo, carta, orientacoes, { versao });
      assert.ok(prompt.includes(cena), `${carta.nome} versão ${versao}`);
      assert.match(prompt, /metade superior/);
      assert.match(prompt, /Regras para compreender a habilidade/);
    }
  }
  assert.match(orientacoes.cartas.habilidades[4], /Não mostre ataque acontecendo/);
  assert.match(orientacoes.cartas.habilidades[11], /Krakon.*cospe/);
  assert.match(orientacoes.cartas.habilidades[23], /ave.*rasante/);
  assert.match(orientacoes.cartas.habilidades[41], /cena de cura/);
});

test("gera candidatas, regenera a apagada e preserva carta aprovada", async () => {
  const saida = await mkdtemp(join(tmpdir(), "catchall-candidatas-"));
  try {
    const o = { ...opcoesDe(["--categoria", "monstros", "--ids", "1", "--saida", saida]), gerar: true };
    const png = Buffer.from("89504e470d0a1a0a00000000", "hex");
    let chamadas = 0;
    const requisitar = async (_, req) => {
      chamadas++;
      const body = JSON.parse(req.body);
      assert.equal(body.model, "black-forest-labs/flux-3-image");
      assert.equal(body.output_format, undefined);
      assert.match(body.prompt, /criatura atraente e fofa/i);
      return { ok: true, json: async () => ({ data: [{ b64_json: png.toString("base64") }] }) };
    };
    await executarCandidatas(o, { chave: "teste", requisitar, log() {} });
    assert.equal(chamadas, 2);
    const pasta = join(saida, "monstros");
    const primeira = join(pasta, "1_1.png"), segunda = join(pasta, "1_2.png"), final = join(pasta, "1.png");
    await unlink(segunda);
    await executarCandidatas(o, { chave: "teste", requisitar, log() {} });
    assert.equal(chamadas, 3);
    assert.deepEqual(await readFile(primeira), png);
    assert.deepEqual(await readFile(segunda), png);
    assert.deepEqual((await readdir(pasta)).sort(), ["1_1.png", "1_2.png"]);
    await writeFile(final, "escolha");
    await unlink(segunda);
    await executarCandidatas(o, { chave: "teste", requisitar, log() {} });
    assert.equal(chamadas, 3);
    assert.equal(await readFile(final, "utf8"), "escolha");
    await assert.rejects(readFile(segunda), { code: "ENOENT" });
  } finally { await rm(saida, { recursive: true, force: true }); }
});

test("prévia não usa API e resposta não PNG não é salva", async () => {
  const saida = await mkdtemp(join(tmpdir(), "catchall-candidatas-"));
  try {
    const o = { ...opcoesDe(["--categoria", "itens", "--ids", "1", "--saida", saida]), gerar: false };
    await executarCandidatas(o, { log() {}, requisitar: () => assert.fail("chamada inesperada") });
    assert.deepEqual(await readdir(saida), []);
    o.gerar = true;
    await assert.rejects(executarCandidatas(o, { chave: "teste", log() {}, requisitar: async () => ({ ok: true, json: async () => ({ data: [{ b64_json: Buffer.from("ffd8ff00", "hex").toString("base64") }] }) }) }), /não retornou PNG/);
    assert.deepEqual(await readdir(join(saida, "itens")), []);
  } finally { await rm(saida, { recursive: true, force: true }); }
});
