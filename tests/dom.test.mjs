// Montagem das telas: filho vazio não pode virar texto na página.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

test('preencher troca o conteúdo e pula o que está vazio', async t => {
  const { window } = new JSDOM('<main><p>antigo</p></main>');
  Object.assign(globalThis, { document: window.document, Node: window.Node });
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Node;
  });
  const { el, preencher } = await import('../src/js/dom.mjs');
  const raiz = window.document.querySelector('main');

  const devolvido = preencher(raiz, null, el('p', { text: 'novo' }), undefined, false, ['fim', 0]);

  assert.equal(devolvido, raiz);
  assert.equal(raiz.innerHTML, '<p>novo</p>fim0');
});
