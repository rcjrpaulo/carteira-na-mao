import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitFrontMatter, blocks, renderBlocks, inline, readGuide, slugify, esc } from '../scripts/lib/markdown.mjs';

const GUIDE = `---
title: Como tirar a CNH hoje: passo a passo
description: Uma descrição.
summary: Um resumo.
updated: 2026-12-30
order: 1
---
Abertura com **negrito** e [link interno](/simulado/).

## 1. Primeiro passo
Texto do passo.
- item um
- item dois com [fonte](https://www.gov.br/x)

| Coluna A | Coluna B |
| --- | --- |
| a1 | b1 |
| a2 | b2 |

> Aviso: confira no Detran.

1. primeiro
2. segundo

## Perguntas frequentes
### Quanto custa?
Depende do estado.

### Posso reprovar?
Pode, sem limite.

## Fontes
- [Resolução 1.020](https://www.gov.br/res.pdf)
- Texto sem link
`;

test('front matter: splits only at the first ": "', () => {
  const { data, body } = splitFrontMatter(GUIDE);
  assert.equal(data.title, 'Como tirar a CNH hoje: passo a passo');
  assert.equal(data.order, '1');
  assert.ok(body.startsWith('Abertura'));
  assert.deepEqual(splitFrontMatter('sem cabeçalho').data, {});
});

test('blocks: a numbered heading is still a heading; lists, table and notice are recognised', () => {
  const b = blocks(splitFrontMatter(GUIDE).body);
  assert.deepEqual(
    b.map(x => x.type),
    ['p', 'h2', 'p', 'ul', 'table', 'notice', 'ol', 'h2', 'h3', 'p', 'h3', 'p', 'h2', 'ul']
  );
  assert.equal(b[1].text, '1. Primeiro passo');
  assert.deepEqual(b[4].header, ['Coluna A', 'Coluna B']);
  assert.deepEqual(b[4].rows, [
    ['a1', 'b1'],
    ['a2', 'b2'],
  ]);
  assert.deepEqual(b[6].items, ['primeiro', 'segundo']);
});

test('inline: escapes HTML, applies the basePath to an internal link and marks an external link', () => {
  const link = u => `/base${u}`;
  assert.equal(inline('a <b> & "c"', link), 'a &lt;b&gt; &amp; &quot;c&quot;');
  assert.equal(inline('[x](/simulado/)', link), '<a href="/base/simulado/">x</a>');
  assert.equal(
    inline('[x](https://gov.br/a)', link),
    '<a href="https://gov.br/a" rel="noopener noreferrer external">x</a>'
  );
  assert.equal(inline('**forte**'), '<strong>forte</strong>');
});

test('renderBlocks generates unique ids in the headings', () => {
  const html = renderBlocks(blocks('## Igual\ntexto\n\n## Igual\ntexto'));
  assert.ok(html.includes('<h2 id="igual">'));
  assert.ok(html.includes('<h2 id="igual-2">'));
});

test('readGuide separates body, frequently asked questions and sources', () => {
  const g = readGuide(GUIDE, u => `/base${u}`);
  assert.equal(g.faq.length, 2);
  assert.equal(g.faq[0].question, 'Quanto custa?');
  assert.equal(g.faq[0].text, 'Depende do estado.');
  assert.equal(g.sources.length, 2);
  assert.deepEqual(g.sources[0], { label: 'Resolução 1.020', url: 'https://www.gov.br/res.pdf', rest: '' });
  assert.equal(g.sources[1].url, null);
  assert.ok(!g.html.includes('Perguntas frequentes'));
  assert.ok(!g.html.includes('Fontes'));
  assert.ok(g.html.includes('href="/base/simulado/"'));
  assert.ok(g.html.includes('<p class="notice">'));
  assert.ok(g.html.includes('<table>'));
  assert.deepEqual(g.toc, [{ text: '1. Primeiro passo', id: '1-primeiro-passo' }]);
});

test('slugify and esc', () => {
  assert.equal(slugify('Permissão para Dirigir (PPD)'), 'permissao-para-dirigir-ppd');
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});

test('front matter ignores a line without ": " and text without a header comes back whole', () => {
  assert.deepEqual(splitFrontMatter('---\ntitle: A\nlinha solta\n---\ncorpo'), {
    data: { title: 'A' },
    body: 'corpo',
  });
  assert.deepEqual(splitFrontMatter('só texto'), { data: {}, body: 'só texto' });
});

test('h3 in the body, heading without letters and table without a header', () => {
  const html = renderBlocks(blocks('### Subtítulo [aqui](/x/)\n## !!!\n| a | b |\n| c | d |'));
  assert.ok(html.includes('<h3 id="subtitulo-aqui-x">Subtítulo <a href="/x/">aqui</a></h3>'));
  assert.ok(html.includes('<h2 id="secao">!!!</h2>'));
  assert.ok(!html.includes('<thead>'));
  assert.equal((html.match(/<tr>/g) || []).length, 2);
  assert.equal(inline('[ok](/y/)'), '<a href="/y/">ok</a>');
});

test('readGuide: sources before the questions, answer as a list and loose text among the sources', () => {
  const g = readGuide(
    'Abertura.\n\n## Fontes\nConsultadas hoje.\n- [Lei](https://www.gov.br/lei) art. 1º\n\n## Perguntas frequentes\nTexto antes da primeira pergunta.\n### Quais?\n- um\n- dois\n\n> aviso'
  );
  assert.deepEqual(g.sources, [{ label: 'Lei', url: 'https://www.gov.br/lei', rest: 'art. 1º' }]);
  assert.equal(g.faq.length, 1);
  assert.equal(g.faq[0].text, 'um dois ');
  assert.ok(g.faq[0].html.includes('<li>dois</li>'));
  assert.equal(g.html, '<p>Abertura.</p>');
  assert.equal(readGuide('## Perguntas frequentes\n### A?\nB.').faq[0].text, 'B.', 'guide without sources');
});
