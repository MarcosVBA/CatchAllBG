let pedidoInstalacao = null;
const botao = document.getElementById("instalar-app");
window.addEventListener("beforeinstallprompt", evento => {
  evento.preventDefault();
  pedidoInstalacao = evento;
  if (botao) botao.hidden = false;
});
botao?.addEventListener("click", async () => {
  if (!pedidoInstalacao) return;
  const pedido = pedidoInstalacao;
  pedidoInstalacao = null;
  botao.hidden = true;
  await pedido.prompt();
});
window.addEventListener("appinstalled", () => {
  pedidoInstalacao = null;
  if (botao) botao.hidden = true;
});
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("../service-worker.js", import.meta.url)).catch(erro => {
    console.warn("Não foi possível preparar o aplicativo offline:", erro);
  });
}
