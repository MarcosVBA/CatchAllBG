import { calcularInatas, inserirHabilidade, passivasPendentes } from "./modelo-catalogo.mjs";
import { ATAQUES, BLOQUEIOS, HABILIDADES_IMPLEMENTADAS } from "../motor/regras/cartas.mjs";
import { tabelaCsv } from "../motor/catalogo/csv.mjs";
import { lerCatalogo, TABELAS } from "../motor/catalogo/index.mjs";
import { renderizarCartaMonstro } from "../prototipo/interface/carta-monstro.mjs";
import { renderizarCartaHabilidade } from "../prototipo/interface/carta-habilidade.mjs";
import { renderizarCartaTreinador } from "../prototipo/interface/carta-treinador.mjs";
import { renderizarCartaItem } from "../prototipo/interface/carta-item.mjs";
import { marcadorCondicao } from "../prototipo/interface/condicoes.mjs";

const $ = id => document.getElementById(id);
const estado = { area: "monstros", dados: {}, originais: {}, indices: { monstros: 0, habilidades: 0, condicoes: 0, treinadores: 0, itens: 0 }, sujos: new Set(), salvando: false, rascunhoOriginal: "" };
const rotulos = { id_monstro:"ID", nome_monstro:"Nome", energia:"Energia", ofensiva:"Ofensiva", defesa:"Defesa", passiva_monstro:"Passiva", melhorias_monstro:"Melhorias em ordem", verso_monstro:"ID do verso", descricao_monstro:"Aparência e comportamento", cena_monstro:"Cena da ilustração", enquadramento_monstro:"Enquadramento da candidata B", tracos_herdados:"Traços herdados", tipo:"Tipos", fraquezas:"Fraquezas", trilha:"Trilha", funcao_setup:"Papel no jogo", habilidades_inatas:"Habilidades inatas", estrategia_monstro:"Estratégia", imagem:"Caminho da imagem final", id_habilidade:"ID", nome_habilidade:"Nome", efeito:"Efeito", tag:"Classe", id_condicao:"ID", nome_condicao:"Nome", descricao_condicao:"Descrição", forca:"Força" };
const grupos = { monstros: [["Identidade",["id_monstro","nome_monstro","tipo","fraquezas","funcao_setup","trilha"]],["Atributos e passiva",["energia","ofensiva","defesa","passiva_monstro"]],["Progressão",["melhorias_monstro","habilidades_inatas","verso_monstro"]],["Estratégia",["estrategia_monstro"]],["Arte e criação",["imagem","descricao_monstro","cena_monstro","enquadramento_monstro","tracos_herdados"]]], habilidades:[["Identidade",["id_habilidade","nome_habilidade","tag","forca","id_condicao"]],["Efeito",["efeito"]],["Arte",["imagem"]]] };
const longos = new Set(["passiva_monstro","melhorias_monstro","descricao_monstro","cena_monstro","enquadramento_monstro","tracos_herdados","estrategia_monstro","efeito","descricao_condicao"]);
const AREAS = ["monstros", "habilidades", "condicoes", "treinadores", "itens"];
const tipo = area => ({ monstros: "monstro", habilidades: "habilidade", condicoes: "condicao", treinadores: "treinador", itens: "item" })[area];
const atual = () => estado.dados[estado.area]?.[estado.indices[estado.area]];
function avisar(msg, erro = false) { $("status").textContent = msg; $("status").classList.toggle("erro", erro); }
function csv(area) { const linhas = estado.dados[area], colunas = Object.keys(linhas[0]); const esc = v => /[",\r\n]/.test(v) ? `"${v.replaceAll('"','""')}"` : v; return [colunas, ...linhas.map(l => colunas.map(c => l[c] ?? ""))].map(l => l.map(esc).join(",")).join("\n") + "\n"; }
function endereco(area, indice) {
  const url = new URL(location.href);
  url.searchParams.set("area", area);
  if (AREAS.includes(area)) url.searchParams.set("registro", String(indice + 1));
  else url.searchParams.delete("registro");
  return url;
}
function registrarHistorico(substituir = false, ferramenta = null) {
  const dados = { central: true, area: estado.area, indices: { ...estado.indices }, busca: $("busca").value, ferramenta };
  history[substituir ? "replaceState" : "pushState"](dados, "", endereco(estado.area, estado.indices[estado.area]));
}
function navegar(area, i, ferramenta = null) {
  if (area === estado.area && i === estado.indices[area] && !ferramenta) return;
  estado.area = area;
  if (AREAS.includes(area)) estado.indices[area] = i;
  $("busca").value = "";
  registrarHistorico(false, ferramenta);
  mostrarArea(ferramenta);
}
function lista() { const area = estado.area, registros = estado.dados[area], t = tipo(area), filtro = $("busca").value.toLocaleLowerCase("pt-BR"); $("lista").replaceChildren(); registros.forEach((linha, i) => { if (!`${linha[`id_${t}`]} ${linha[`nome_${t}`]}`.toLocaleLowerCase("pt-BR").includes(filtro)) return; const b = document.createElement("button"); b.textContent = `${linha[`id_${t}`]} · ${linha[`nome_${t}`]}`; if (i === estado.indices[area]) b.setAttribute("aria-current", "true"); b.onclick = () => navegar(area, i); $("lista").append(b); }); }
const tiposDisponiveis = ["Fogo", "Água", "Grama", "Rocha", "Inseto", "Normal", "Noturno", "Psíquico", "Voador", "Fada", "Raio"];
function marcar(area) { estado.sujos.add(area); $("pendencias").textContent = `Alterações não salvas: ${[...estado.sujos].join(", ")}.`; $("salvar").disabled = false; }
function proximoId(area) { const chave = `id_${tipo(area)}`; return String(Math.max(0, ...estado.dados[area].map(x => Number(x[chave]) || 0)) + 1); }
function sincronizarInatas() {
  for (const m of estado.dados.monstros) {
    const inatas = calcularInatas(m, estado.dados.monstros).join("|");
    if (m.habilidades_inatas !== inatas) { m.habilidades_inatas = inatas; marcar("monstros"); }
  }
}
function seletor(opcoes, valor, alterar, vazio = null) {
  const el = document.createElement("select");
  if (vazio !== null) el.add(new Option(vazio, ""));
  for (const [id, nome] of opcoes) el.add(new Option(nome, id));
  el.value = valor; el.onchange = () => alterar(el.value); return el;
}
function campoEspecial(campo, linha, area, label) {
  const atualizar = valor => { linha[campo] = valor; marcar(area); if (area === "monstros") sincronizarInatas(); renderizar(); };
  if (campo === `id_${tipo(area)}`) { const saida = document.createElement("output"); saida.textContent = linha[campo]; return saida; }
  if (campo === "tag" && area === "habilidades") return seletor([["base", "Base"], ["monstro", "Monstro"], ["treinador", "Treinador"]], linha.tag, atualizar);
  if (campo === "id_condicao" && area === "habilidades") return seletor(estado.dados.condicoes.map(c => [c.id_condicao, c.nome_condicao]), linha.id_condicao, atualizar, "Sem condição");
  if (campo === "habilidades_iniciais" && area === "treinadores") { const div = document.createElement("div"); div.className = "opcoes"; for (const h of estado.dados.habilidades.filter(h => h.tag === "treinador")) { const l = document.createElement("label"), c = document.createElement("input"); c.type = "checkbox"; c.checked = linha[campo].split("|").includes(h.id_habilidade); c.onchange = () => { const ids = new Set(linha[campo].split("|").filter(Boolean)); c.checked ? ids.add(h.id_habilidade) : ids.delete(h.id_habilidade); atualizar([...ids].join("|")); }; l.append(c, document.createTextNode(h.nome_habilidade)); div.append(l); } return div; }
  if (campo === "habilidades_inatas") { const saida = document.createElement("div"); saida.className = "nota"; saida.textContent = linha.funcao_setup === "evolucao" ? (linha.habilidades_inatas.split("|").filter(Boolean).map(id => estado.dados.habilidades.find(h => h.id_habilidade === id)?.nome_habilidade ?? `#${id}`).join(", ") || "Nenhuma habilidade herdada.") : "Apenas evoluções herdam habilidades."; return saida; }
  if (campo === "tipo" || campo === "fraquezas") { const div = document.createElement("div"); div.className = "opcoes"; div.setAttribute("role", "group"); div.setAttribute("aria-label", label.textContent); for (const nome of tiposDisponiveis) { const l = document.createElement("label"), c = document.createElement("input"); c.type = "checkbox"; c.checked = linha[campo].split("|").includes(nome); c.onchange = () => { const escolhidos = new Set(linha[campo].split("|").filter(Boolean)); c.checked ? escolhidos.add(nome) : escolhidos.delete(nome); atualizar([...escolhidos].join("|")); }; l.append(c, document.createTextNode(nome)); div.append(l); } return div; }
  if (campo === "funcao_setup") return seletor([["inicial","Inicial"],["capturavel","Capturável"],["evolucao","Evolução"]], linha[campo], valor => { if (linha.verso_monstro && valor !== linha.funcao_setup) { avisar("Desvincule a evolução antes de alterar o papel.", true); renderizar(); return; } linha.trilha = valor === "capturavel" ? (linha.trilha || "Floresta") : ""; atualizar(valor); });
  if (campo === "trilha") { const el = seletor([["Floresta","Floresta"],["Montanha","Montanha"],["Riacho","Riacho"]], linha.trilha, atualizar, "Sem trilha"); el.disabled = linha.funcao_setup !== "capturavel"; return el; }
  if (campo === "verso_monstro") { const texto = document.createElement("div"); texto.className = "nota"; const outro = estado.dados.monstros.find(m => m.id_monstro === linha.verso_monstro); texto.textContent = outro ? `${outro.nome_monstro} · #${outro.id_monstro}` : "Sem forma vinculada. Use a progressão da forma anterior para selecionar uma evolução."; return texto; }
  if (campo === "melhorias_monstro") { const div = document.createElement("div"); div.className = "acoes-linha"; const passos = linha.melhorias_monstro.split("|").filter(Boolean); for (let i = 0; i < passos.length; i++) { const item = document.createElement("div"); item.className = "habilidade-editor"; const [tipoPasso, id] = passos[i].split(":"); const outro = tipoPasso === "evolucao" ? estado.dados.monstros.find(x => x.id_monstro === id) : estado.dados.habilidades.find(x => x.id_habilidade === id); item.textContent = `${i + 1}. ${tipoPasso === "evolucao" ? "Evolução" : "Habilidade"}: ${outro?.nome_monstro ?? outro?.nome_habilidade ?? id} `; const remover = document.createElement("button"); remover.type = "button"; remover.textContent = "Remover"; remover.onclick = () => { if (tipoPasso === "evolucao" && outro) { outro.verso_monstro = ""; linha.verso_monstro = ""; } passos.splice(i, 1); atualizar(passos.join("|")); }; item.append(remover); for (const [simbolo, delta] of [["↑",-1],["↓",1]]) { const botao = document.createElement("button"); botao.type = "button"; botao.textContent = simbolo; botao.disabled = i + delta < 0 || i + delta >= passos.length; botao.setAttribute("aria-label", `${simbolo === "↑" ? "Subir" : "Descer"} etapa ${i + 1}`); botao.onclick = () => { [passos[i], passos[i+delta]] = [passos[i+delta], passos[i]]; atualizar(passos.join("|")); }; item.append(botao); } div.append(item); }
    const habilidades = estado.dados.habilidades.filter(h => h.tag === "monstro"); const escolher = seletor(habilidades.map(h => [h.id_habilidade, `${h.nome_habilidade} · ${h.efeito}`]), "", id => { if (id) atualizar(inserirHabilidade(passos, id).join("|")); }, "Adicionar habilidade…"); div.append(escolher);
    if (linha.funcao_setup !== "evolucao" && !linha.verso_monstro) { const candidatas = estado.dados.monstros.filter(m => m.funcao_setup === "evolucao" && !m.verso_monstro && m !== linha); const evoluir = seletor(candidatas.map(m => [m.id_monstro,m.nome_monstro]), "", id => { const evo = candidatas.find(m => m.id_monstro === id); if (!evo) return; linha.verso_monstro = id; evo.verso_monstro = linha.id_monstro; atualizar([...passos, `evolucao:${id}`].join("|")); }, "Adicionar evolução…"); div.append(evoluir); } return div; }
  return null;
}
function relacoes() { const area = estado.area, linha = atual(), div = $("relacoes"); div.replaceChildren(); const ids = (m, vistos = new Set()) => {
    if (!m || vistos.has(m.id_monstro)) return [];
    vistos.add(m.id_monstro);
    let herdadas = [];
    if (m.funcao_setup === "evolucao") {
      const anterior = estado.dados.monstros.find(x => x.id_monstro === m.verso_monstro);
      const passos = anterior?.melhorias_monstro.split("|") ?? [];
      const evolucao = passos.indexOf(`evolucao:${m.id_monstro}`);
      if (anterior && evolucao >= 0) herdadas = ids({ ...anterior, melhorias_monstro: passos.slice(0, evolucao).join("|") }, vistos);
    }
    return [...herdadas, ...(m.habilidades_inatas || "").split("|"), ...(m.melhorias_monstro || "").split("|").filter(x => x.startsWith("habilidade:")).map(x => x.slice(11))];
  };
  if (area === "monstros") {
    $("relacoes-titulo").textContent = "Habilidades do monstro";
    $("relacoes-ajuda").textContent = "O efeito e a força são compartilhados por todos os monstros que usam a habilidade. Criar uma habilidade nova gera um rascunho que ainda não funciona no jogo.";
    for (const id of new Set(ids(linha).filter(Boolean))) {
      const i = estado.dados.habilidades.findIndex(h => h.id_habilidade === id), h = estado.dados.habilidades[i];
      if (!h) continue;
      const bloco = document.createElement("article"); bloco.className = "habilidade-editor";
      const titulo = document.createElement("h4"); titulo.textContent = `${h.nome_habilidade} · #${id}${HABILIDADES_IMPLEMENTADAS.has(Number(id)) ? "" : " · RASCUNHO"}`;
      const detalhes = document.createElement("p"); detalhes.className = "nota"; detalhes.textContent = `Classe: ${h.tag}${h.id_condicao ? ` · Condição: ${h.id_condicao}` : ""}`;
      const forcaLabel = document.createElement("label"); forcaLabel.textContent = "Força";
      const forca = document.createElement("input"); forca.type = "number"; forca.min = "1"; forca.max = "5"; forca.step = "1"; forca.value = h.forca;
      const usaForca = ATAQUES.has(Number(id)) || BLOQUEIOS.has(Number(id));
      forca.disabled = HABILIDADES_IMPLEMENTADAS.has(Number(id)) && !usaForca;
      forca.placeholder = forca.disabled ? "Não se aplica a esta habilidade" : "De 1 a 5";
      forca.oninput = () => { h.forca = forca.value; marcar("habilidades"); previa(); };
      forcaLabel.append(forca);
      const label = document.createElement("label"); label.textContent = "Descrição do efeito"; const campo = document.createElement("textarea"); campo.value = h.efeito; campo.oninput = () => { h.efeito = campo.value; marcar("habilidades"); previa(); }; label.append(campo);
      const abrir = document.createElement("button"); abrir.type = "button"; abrir.textContent = "Ver habilidade ↗"; abrir.onclick = () => navegar("habilidades", i);
      bloco.append(titulo, detalhes, forcaLabel, label, abrir); div.append(bloco);
    }
    const criar = document.createElement("button"); criar.type = "button"; criar.textContent = "＋ Criar habilidade para este monstro"; criar.onclick = () => {
      const h = Object.fromEntries(Object.keys(estado.dados.habilidades[0]).map(c => [c, ""])); h.id_habilidade = proximoId("habilidades"); h.nome_habilidade = `Nova habilidade ${h.id_habilidade}`; h.tag = "monstro"; h.imagem = `habilidades/${h.id_habilidade}.png`; estado.dados.habilidades.push(h); linha.melhorias_monstro = inserirHabilidade(linha.melhorias_monstro.split("|").filter(Boolean), h.id_habilidade).join("|"); marcar("habilidades"); marcar("monstros"); sincronizarInatas(); renderizar(); avisar("Habilidade criada como rascunho. Edite seu nome e efeito; ela não estará disponível no jogo até ser implementada.");
    }; div.append(criar);
  }
  else if (area === "habilidades") { $("relacoes-titulo").textContent = "Monstros que usam esta habilidade"; $("relacoes-ajuda").textContent = "Alterações nesta habilidade são compartilhadas por todos os monstros que a utilizam. O texto não altera a lógica do motor."; estado.dados.monstros.forEach((m, i) => { if (!ids(m).includes(linha.id_habilidade)) return; const b = document.createElement("button"); b.textContent = `${m.nome_monstro} · #${m.id_monstro} ↗`; b.onclick = () => navegar("monstros", i); div.append(b); }); }
  else if (area === "condicoes") { $("relacoes-titulo").textContent = "Habilidades relacionadas"; $("relacoes-ajuda").textContent = "A descrição não altera automaticamente a lógica da condição no motor."; estado.dados.habilidades.forEach((h, i) => { if (h.id_condicao !== linha.id_condicao) return; const b = document.createElement("button"); b.textContent = `${h.nome_habilidade} · #${h.id_habilidade} ↗`; b.onclick = () => navegar("habilidades", i); div.append(b); }); }
  else { $("relacoes-titulo").textContent = "Informações"; $("relacoes-ajuda").textContent = "Os textos descrevem a carta; efeitos de jogo dependem da implementação no motor."; }
  if (!div.childNodes.length) div.textContent = "Nenhuma relação encontrada.";
}
function catalogoPrevia() {
  const c = lerCatalogo(estado.originais);
  for (const x of estado.dados.condicoes) c.condicoes.set(Number(x.id_condicao), { id:Number(x.id_condicao), nome:x.nome_condicao, descricao:x.descricao_condicao, imagem:x.imagem });
  for (const h of estado.dados.habilidades) c.habilidades.set(Number(h.id_habilidade), { id:Number(h.id_habilidade), nome:h.nome_habilidade, efeito:h.efeito, classe:h.tag, condicao:Number(h.id_condicao) || null, imagem:h.imagem, forca:Number(h.forca) || null });
  for (const m of estado.dados.monstros) c.monstros.set(Number(m.id_monstro), { id:Number(m.id_monstro), nome:m.nome_monstro, energia:Number(m.energia), ofensiva:Number(m.ofensiva), defesa:Number(m.defesa), descricaoPassiva:m.passiva_monstro, descricao:[m.descricao_monstro,m.cena_monstro].filter(Boolean).join(" "), imagem:m.imagem, melhorias:m.melhorias_monstro.split("|").filter(Boolean).map(p => { const [tipo,id] = p.split(":"); return {tipo,id:Number(id)}; }), verso:Number(m.verso_monstro) || null, tipos:m.tipo.split("|").filter(Boolean), fraquezas:m.fraquezas.split("|").filter(Boolean), inatas:m.habilidades_inatas.split("|").filter(Boolean).map(Number), trilha:m.trilha, papel:m.funcao_setup });
  for (const t of estado.dados.treinadores) c.treinadores.set(Number(t.id_treinador), { id:Number(t.id_treinador), nome:t.nome_treinador, cartas:t.habilidades_iniciais.split("|").filter(Boolean).map(Number), sorte:Boolean(t.passiva_treinador), descricao:t.descricao_treinador, imagem:t.imagem });
  for (const i of estado.dados.itens) c.itens.set(Number(i.id_item), { id:Number(i.id_item), nome:i.nome_item, quantidade:Number(i.quantidade), unico:i.uso_unico === "sim", momento:i.momento_uso, efeito:i.efeito, imagem:i.imagem });
  return c;
}
const escaparHtml = valor => String(valor ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
function cartaCondicao(c) { return `<div class="carta condicao-carta" tabindex="0" aria-label="Condição ${escaparHtml(c.nome)}"><span class="condicao-carta-topo">${escaparHtml(c.nome)}</span><span class="condicao-carta-centro">${marcadorCondicao(c)}</span><span class="condicao-carta-faixa">Condição · #${c.id}</span><span class="condicao-carta-texto">${escaparHtml(c.descricao)}</span></div>`; }
function previa() { try { const catalogo = catalogoPrevia(), area = estado.area, id = Number(atual()[`id_${tipo(area)}`]); const html = area === "monstros" ? renderizarCartaMonstro(null, catalogo.monstros.get(id), null, catalogo) : area === "habilidades" ? renderizarCartaHabilidade(null, catalogo.habilidades.get(id), catalogo) : area === "treinadores" ? renderizarCartaTreinador(null, catalogo.treinadores.get(id), catalogo) : area === "itens" ? renderizarCartaItem(null, catalogo.itens.get(id)) : cartaCondicao(catalogo.condicoes.get(id)); const doc = $("previa").contentDocument; doc.open(); doc.write(`<!doctype html><html lang="pt-BR"><head><base href="${location.origin}/editor/"><link rel="stylesheet" href="/prototipo/estilo.css"><link rel="stylesheet" href="/prototipo/enquadramentos.css"><link rel="stylesheet" href="/catalogo/catalogo.css"><style>body{margin:0;padding:8px;background:#e9eee7}.carta{width:100%;max-width:300px;margin:auto}</style></head><body>${html}</body></html>`); doc.close(); doc.querySelectorAll(".arte-carta").forEach(img => { img.onload = () => { img.hidden = false; }; if (img.complete && img.naturalWidth) img.hidden = false; }); $("erro-previa").textContent = ""; } catch (e) { $("previa").srcdoc = ""; $("erro-previa").textContent = `Prévia indisponível enquanto há dados incompatíveis: ${e.message}`; } }
function passivasDaEdicao() {
  return passivasPendentes({ monstros:tabelaCsv(estado.originais.monstros), treinadores:tabelaCsv(estado.originais.treinadores) }, estado.dados);
}
function podeAplicarRascunho() { return Boolean(estado.rascunhoOriginal) && !estado.dados.habilidades.some(h => !HABILIDADES_IMPLEMENTADAS.has(Number(h.id_habilidade))) && !passivasDaEdicao().length; }
function renderizar() { const area = estado.area, linha = atual(), t = tipo(area), indice = estado.indices[area]; if (!linha) return; $("lista-titulo").textContent = ({ monstros:"Monstros", habilidades:"Habilidades", condicoes:"Condições", treinadores:"Treinadores", itens:"Itens" })[area]; $("novo-monstro").hidden = area !== "monstros"; $("contagem").textContent = `${estado.dados[area].length} REGISTROS`; $("numero").textContent = `${t.toUpperCase()} · #${linha[`id_${t}`]} · ${indice + 1} / ${estado.dados[area].length}`; $("nome").textContent = linha[`nome_${t}`]; $("pendencias").textContent = estado.sujos.size ? `Alterações não salvas: ${[...estado.sujos].join(", ")}.` : "Nenhuma alteração pendente."; $("salvar").disabled = (!estado.sujos.size && !podeAplicarRascunho()) || estado.salvando; $("anterior").disabled = indice === 0; $("proximo").disabled = indice === estado.dados[area].length - 1; $("abrir-enquadramento").hidden = area !== "monstros"; lista(); const form = $("formulario"); form.replaceChildren(); const conhecidos = new Set();
  for (const [titulo, campos] of [...(grupos[area] ?? []), ["Outros campos", Object.keys(linha).filter(c => !(grupos[area] ?? []).some(([, cs]) => cs.includes(c)))]]) { const existentes = campos.filter(c => c in linha && !conhecidos.has(c)); if (!existentes.length) continue; const sec = document.createElement("section"); sec.className = "bloco"; const h = document.createElement("h3"); h.textContent = titulo; const grid = document.createElement("div"); grid.className = "campos"; for (const campo of existentes) { conhecidos.add(campo); const wrap = document.createElement("div"); wrap.className = `campo${longos.has(campo) ? " largo" : ""}`; const label = document.createElement("label"); label.htmlFor = `campo-${campo}`; label.textContent = rotulos[campo] ?? campo; const especial = campoEspecial(campo, linha, area, label); const input = especial ?? document.createElement(longos.has(campo) ? "textarea" : "input"); input.id = label.htmlFor; const aviso = campo === "passiva_monstro" || campo === "passiva_treinador" ? document.createElement("p") : null; const atualizarAviso = () => { if (!aviso) return; const pendente = passivasDaEdicao().some(p => p.categoria === area && p.id === linha[`id_${t}`]); aviso.textContent = pendente ? "Passiva nova ou alterada: será salva como rascunho e aguarda implementação no jogo." : "Alterar este texto exige revisar a implementação do efeito antes de aplicá-lo ao jogo."; }; if (!especial) { input.value = linha[campo]; if (campo === `id_${t}`) input.readOnly = true; input.oninput = () => { linha[campo] = input.value; marcar(area); atualizarAviso(); $("nome").textContent = linha[`nome_${t}`]; lista(); relacoes(); previa(); }; } wrap.append(label,input); if (aviso) { aviso.className = "nota"; aviso.setAttribute("role", "status"); atualizarAviso(); wrap.append(aviso); } grid.append(wrap); } sec.append(h,grid); form.append(sec); } relacoes(); previa(); }
function mostrarArea(ferramenta = null) { const edicao = AREAS.includes(estado.area); $("workspace").hidden = !edicao; $("ferramenta").hidden = edicao; document.querySelectorAll("[data-area]").forEach(b => { if (b.dataset.area === estado.area) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current"); }); if (edicao) renderizar(); else { const destino = ferramenta ?? (estado.area === "artes" ? "/editor/revisao" : "/editor/enquadramento.html"); $("ferramenta-frame").contentWindow.location.replace(destino); } }
async function salvar() {
  if (estado.salvando || (!estado.sujos.size && !podeAplicarRascunho())) return;
  estado.salvando = true; $("salvar").disabled = true;
  try {
    sincronizarInatas();
    const textos = Object.fromEntries(TABELAS.map(t => [t, estado.dados[t] && (estado.rascunhoOriginal || estado.sujos.has(t)) ? csv(t) : estado.originais[t]]));
    const rascunho = estado.dados.habilidades.some(h => !HABILIDADES_IMPLEMENTADAS.has(Number(h.id_habilidade))) || passivasDaEdicao().length > 0;
    if (!rascunho) lerCatalogo(textos);
    const resposta = await fetch(rascunho ? "/editor/rascunho" : "/editor/catalogo", { method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify({base:estado.originais, textos, original:estado.rascunhoOriginal}) });
    if (!resposta.ok) throw Error(await resposta.text());
    if (rascunho) estado.rascunhoOriginal = (await resposta.json()).original;
    else { estado.originais = textos; estado.rascunhoOriginal = ""; }
    for (const area of [...estado.sujos]) if (csv(area) === textos[area]) estado.sujos.delete(area);
    avisar(rascunho ? "Rascunho salvo na central. Passivas e habilidades pendentes ainda não funcionam no jogo, que continua usando os CSVs ativos." : "Alterações salvas nos CSVs do catálogo.");
  } catch (e) { avisar(e.message, true); }
  finally { estado.salvando = false; if (AREAS.includes(estado.area)) renderizar(); }
}
for (const b of document.querySelectorAll("[data-area]")) b.onclick = () => navegar(b.dataset.area, estado.indices[b.dataset.area]);
$("busca").oninput = () => { lista(); registrarHistorico(true); };
$("anterior").onclick = () => navegar(estado.area, estado.indices[estado.area] - 1);
$("proximo").onclick = () => navegar(estado.area, estado.indices[estado.area] + 1);
$("novo-monstro").onclick = () => { const m = Object.fromEntries(Object.keys(estado.dados.monstros[0]).map(c => [c, ""])); m.id_monstro = proximoId("monstros"); m.nome_monstro = `Novo monstro ${m.id_monstro}`; m.energia = "1"; m.ofensiva = "0"; m.defesa = "0"; m.tipo = "Normal"; m.fraquezas = "Rocha"; m.funcao_setup = "inicial"; m.imagem = `monstros/${m.id_monstro}.png`; estado.dados.monstros.push(m); marcar("monstros"); navegar("monstros", estado.dados.monstros.length - 1); };
$("salvar").onclick = salvar;
$("abrir-artes").onclick = () => { const area = estado.area, id = atual()[`id_${tipo(area)}`]; navegar("artes", undefined, `/editor/revisao?categoria=${area}&id=${encodeURIComponent(id)}`); };
$("abrir-enquadramento").onclick = () => navegar("enquadramento", undefined, `/editor/enquadramento.html?id=${encodeURIComponent(atual().id_monstro)}`);
window.addEventListener("popstate", evento => {
  const dados = evento.state;
  if (!dados?.central) return;
  estado.area = dados.area;
  estado.indices = { ...dados.indices };
  $("busca").value = dados.busca ?? "";
  mostrarArea(dados.ferramenta);
});
window.addEventListener("beforeunload", e => { if (estado.sujos.size) { e.preventDefault(); e.returnValue = ""; } });
try { await Promise.all(TABELAS.map(async t => { const r = await fetch(`/cartas/${t}.csv`); if (!r.ok) throw Error(`Não foi possível carregar ${t}.csv.`); estado.originais[t] = await r.text(); if (AREAS.includes(t)) estado.dados[t] = tabelaCsv(estado.originais[t]); }));
  const respostaRascunho = await fetch("/editor/rascunho");
  if (respostaRascunho.ok) {
    estado.rascunhoOriginal = await respostaRascunho.text(); const rascunho = JSON.parse(estado.rascunhoOriginal);
    if (!TABELAS.every(t => rascunho.base[t] === estado.originais[t])) throw Error("Os CSVs ativos mudaram desde o rascunho salvo. Preserve editor/rascunho-catalogo.json e resolva o conflito antes de continuar.");
    for (const area of AREAS) estado.dados[area] = tabelaCsv(rascunho.textos[area]);
  } else if (respostaRascunho.status !== 404) throw Error("Não foi possível carregar o rascunho.");
  const parametros = new URLSearchParams(location.search);
  const areaInicial = parametros.get("area");
  if ([...AREAS, "artes", "enquadramento"].includes(areaInicial)) estado.area = areaInicial;
  if (AREAS.includes(estado.area)) {
    const registro = Number(parametros.get("registro"));
    if (Number.isInteger(registro) && registro > 0 && registro <= estado.dados[estado.area].length) estado.indices[estado.area] = registro - 1;
  }
  registrarHistorico(true); mostrarArea(); avisar(estado.rascunhoOriginal ? "Rascunho carregado. O jogo continua usando os CSVs ativos." : "Catálogo carregado. As alterações são salvas localmente."); } catch (e) { avisar(e.message, true); }
