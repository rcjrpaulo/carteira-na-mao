// Building the screens: an empty child cannot become text on the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

test('fill replaces the content and skips what is empty', async t => {
  const { window } = new JSDOM('<main><p>antigo</p></main>');
  Object.assign(globalThis, { document: window.document, Node: window.Node });
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Node;
  });
  const { el, fill } = await import('../src/js/dom.mjs');
  const root = window.document.querySelector('main');

  const returned = fill(root, null, el('p', { text: 'novo' }), undefined, false, ['fim', 0]);

  assert.equal(returned, root);
  assert.equal(root.innerHTML, '<p>novo</p>fim0');
});
