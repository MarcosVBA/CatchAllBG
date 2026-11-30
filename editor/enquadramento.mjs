const $ = id => document.getElementById(id);
const iframe = $("galeria");
const controles = ["zoom", "horizontal", "vertical"];
let ajustes = {};
let selecionada = null;
let alterado = false;
let salvando = false;

function status(texto, erro = false) {
  $("status").textContent = texto;
  $("status").classList.toggle("erro", erro);
}

function valores() {
  return { x: Number($("horizontal").value), y: Number($("vertical").value), zoom: Number($("zoom").value) };
}

function limites() {
  const limite = Math.floor(((Number($("zoom").value) - 1) * 100) + 0.000001) / 2;
  for (const id of ["horizontal", "vertical"]) {
    const input = $(id);
    input.min = String(-limite);
    input.max = String(limite);
    input.value = String(Math.max(-limite, Math.min(limite, Number(input.value))));
  }
}

function atualizar() {
  if (!selecionada) return;
  limites();
  const atual = valores();
  selecionada.style.setProperty("--arte-x", `${atual.x}%`);
  selecionada.style.setProperty("--arte-y", `${atual.y}%`);
  selecionada.style.setProperty("--arte-zoom", atual.zoom);
  $("zoom-valor").textContent = `${Math.round(atual.zoom * 100)}%`;
  $("horizontal-valor").textContent = `${atual.x}%`;
  $("vertical-valor").textContent = `${atual.y}%`;
  const salvo = ajustes[selecionada.dataset.monstro] ?? { x: 0, y: 0, zoom: 1 };
  alterado = atual.x !== salvo.x || atual.y !== salvo.y || atual.zoom !== salvo.zoom;
  $("salvar").disabled = !alterado || salvando;
  if (alterado) status("Alterações ainda não salvas.");
}

function selecionar(carta) {
  if (salvando || carta === selecionada) return;
  if (alterado && !confirm("Descartar as alterações não salvas desta carta?")) return;
  if (selecionada) {
    selecionada.classList.remove("selecionada");
    for (const propriedade of ["--arte-x", "--arte-y", "--arte-zoom"]) selecionada.style.removeProperty(propriedade);
  }
  selecionada = carta;
  carta.classList.add("selecionada");
  const salvo = ajustes[carta.dataset.monstro] ?? { x: 0, y: 0, zoom: 1 };
  $("zoom").value = salvo.zoom;
  limites();
  $("horizontal").value = salvo.x;
  $("vertical").value = salvo.y;
  for (const id of controles) $(id).disabled = false;
  $("redefinir").disabled = false;
  $("selecionada").textContent = `${carta.querySelector(".carta-nome").textContent} · #${carta.dataset.monstro}`;
  status("Ajuste a imagem e salve quando estiver satisfeito.");
  atualizar();
  carta.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

let galeriaPreparada = false;
function aguardarCartas(doc) {
  return new Promise((resolve, reject) => {
    const verificar = () => {
      const erro = doc.getElementById("erro").textContent;
      if (erro) { observador.disconnect(); reject(new Error(erro)); }
      else if (doc.querySelector(".carta")) { observador.disconnect(); resolve(); }
    };
    const observador = new MutationObserver(verificar);
    observador.observe(doc.body, { childList: true, subtree: true, characterData: true });
    verificar();
  });
}

async function prepararGaleria() {
  if (galeriaPreparada) return;
  galeriaPreparada = true;
  try {
    const resposta = await fetch("./enquadramentos");
    if (!resposta.ok) throw new Error("Não foi possível carregar os ajustes.");
    ajustes = await resposta.json();
    const doc = iframe.contentDocument;
    await aguardarCartas(doc);
    const estilo = doc.createElement("style");
    estilo.textContent = ".escala{cursor:pointer}.carta.selecionada{outline:4px solid #f2c778;outline-offset:3px}.carta:focus-visible{outline:3px solid #f2c778;outline-offset:5px}";
    doc.head.append(estilo);
    for (const escala of doc.querySelectorAll(".escala")) {
      const carta = escala.querySelector(".carta");
      carta.setAttribute("role", "button");
      carta.setAttribute("aria-label", `Editar enquadramento de ${carta.querySelector(".carta-nome").textContent}`);
      escala.addEventListener("click", () => selecionar(carta));
      escala.addEventListener("keydown", evento => {
        if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); selecionar(carta); }
      });
    }
    const idInicial = new URLSearchParams(location.search).get("id");
    const cartaInicial = [...doc.querySelectorAll(".carta[data-monstro]")].find(carta => carta.dataset.monstro === idInicial);
    if (cartaInicial) selecionar(cartaInicial); else status("Selecione uma carta na galeria.");
  } catch (erro) { galeriaPreparada = false; status(erro.message, true); }
}
iframe.addEventListener("load", prepararGaleria);
if (iframe.contentDocument?.readyState === "complete" && iframe.contentDocument.URL === iframe.src) prepararGaleria();

for (const id of controles) $(id).addEventListener("input", atualizar);
$("redefinir").addEventListener("click", () => {
  $("zoom").value = 1;
  $("horizontal").value = 0;
  $("vertical").value = 0;
  atualizar();
});
$("salvar").addEventListener("click", async () => {
  if (!selecionada || salvando) return;
  const carta = selecionada;
  salvando = true;
  $("salvar").disabled = true;
  try {
    const resposta = await fetch("./enquadramentos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: Number(carta.dataset.monstro), ...valores() }) });
    if (!resposta.ok) throw new Error(await resposta.text());
    ajustes[carta.dataset.monstro] = await resposta.json();
    const folha = iframe.contentDocument.querySelector('link[href*="enquadramentos.css"]');
    if (folha) folha.href = `../prototipo/enquadramentos.css?v=${Date.now()}`;
    alterado = false;
    status("Ajuste salvo. Recarregue o jogo para visualizá-lo.");
  } catch (erro) { status(`Não foi possível salvar: ${erro.message}`, true); }
  finally { salvando = false; $("salvar").disabled = !alterado; }
});
$("busca").addEventListener("input", () => {
  const texto = $("busca").value.trim().toLocaleLowerCase("pt-BR");
  for (const escala of iframe.contentDocument?.querySelectorAll(".escala") ?? []) {
    const carta = escala.querySelector(".carta");
    escala.hidden = !(`${carta.dataset.monstro} ${carta.querySelector(".carta-nome").textContent}`.toLocaleLowerCase("pt-BR").includes(texto));
  }
});
window.addEventListener("beforeunload", evento => {
  if (alterado) { evento.preventDefault(); evento.returnValue = ""; }
});
