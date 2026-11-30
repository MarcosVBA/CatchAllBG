import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const script = await readFile(new URL('../enquadramento.mjs', import.meta.url), 'utf8');

test('habilita seleção quando as cartas chegam depois do carregamento do iframe', async () => {
  const elementos = new Map();
  const elemento = () => ({ value: '1', textContent: '', disabled: true, listeners: {}, classList: { toggle() {}, add() {}, remove() {} }, style: { setProperty() {}, removeProperty() {} }, addEventListener(tipo, fn) { this.listeners[tipo] = fn; } });
  const get = id => { if (!elementos.has(id)) elementos.set(id, elemento()); return elementos.get(id); };
  const carta = { ...elemento(), dataset: { monstro: '1' }, setAttribute() {}, querySelector: () => ({ textContent: 'Krakon' }), scrollIntoView() {} };
  const escala = { ...elemento(), querySelector: () => carta };
  let pronta = false, verificar;
  const doc = { URL: 'http://local/galeria', readyState: 'complete', body: {}, head: { append() {} }, getElementById: () => ({ textContent: '' }), createElement: elemento, querySelector: () => pronta ? carta : null, querySelectorAll: () => pronta ? [escala] : [] };
  const iframe = get('galeria'); iframe.contentDocument = doc; iframe.src = doc.URL;
  class MutationObserver { constructor(fn) { verificar = fn; } observe() {} disconnect() {} }
  const contexto = vm.createContext({ document: { getElementById: get }, window: { addEventListener() {} }, MutationObserver, fetch: async () => ({ ok: true, json: async () => ({}) }), confirm: () => true });
  vm.runInContext(script, contexto);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(escala.listeners.click, undefined);
  pronta = true; verificar();
  await new Promise(resolve => setImmediate(resolve));
  escala.listeners.click();
  assert.equal(get('selecionada').textContent, 'Krakon · #1');
  assert.equal(get('zoom').disabled, false);
});
