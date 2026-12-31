import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  separarFrontMatter,
  blocos,
  renderizarBlocos,
  inline,
  lerGuia,
  slugificar,
  esc,
} from '../scripts/lib/markdown.mjs';

const GUIA = `---
titulo: Como tirar a CNH hoje: passo a passo
descricao: Uma descrição.
resumo: Um resumo.
atualizado: 2026-12-30
ordem: 1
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

test('front matter: divide só no primeiro ": "', () => {
  const { dados, corpo } = separarFrontMatter(GUIA);
  assert.equal(dados.titulo, 'Como tirar a CNH hoje: passo a passo');
  assert.equal(dados.ordem, '1');
  assert.ok(corpo.startsWith('Abertura'));
  assert.deepEqual(separarFrontMatter('sem cabeçalho').dados, {});
});

test('blocos: título numerado continua sendo título; listas, tabela e aviso são reconhecidos', () => {
  const b = blocos(separarFrontMatter(GUIA).corpo);
  assert.deepEqual(
    b.map(x => x.tipo),
    ['p', 'h2', 'p', 'ul', 'tabela', 'aviso', 'ol', 'h2', 'h3', 'p', 'h3', 'p', 'h2', 'ul']
  );
  assert.equal(b[1].texto, '1. Primeiro passo');
  assert.deepEqual(b[4].cabecalho, ['Coluna A', 'Coluna B']);
  assert.deepEqual(b[4].linhas, [
    ['a1', 'b1'],
    ['a2', 'b2'],
  ]);
  assert.deepEqual(b[6].itens, ['primeiro', 'segundo']);
});

test('inline: escapa HTML, aplica basePath em link interno e marca link externo', () => {
  const link = u => `/base${u}`;
  assert.equal(inline('a <b> & "c"', link), 'a &lt;b&gt; &amp; &quot;c&quot;');
  assert.equal(inline('[x](/simulado/)', link), '<a href="/base/simulado/">x</a>');
  assert.equal(
    inline('[x](https://gov.br/a)', link),
    '<a href="https://gov.br/a" rel="noopener noreferrer external">x</a>'
  );
  assert.equal(inline('**forte**'), '<strong>forte</strong>');
});

test('renderizarBlocos gera ids únicos nos títulos', () => {
  const html = renderizarBlocos(blocos('## Igual\ntexto\n\n## Igual\ntexto'));
  assert.ok(html.includes('<h2 id="igual">'));
  assert.ok(html.includes('<h2 id="igual-2">'));
});

test('lerGuia separa corpo, perguntas frequentes e fontes', () => {
  const g = lerGuia(GUIA, u => `/base${u}`);
  assert.equal(g.faq.length, 2);
  assert.equal(g.faq[0].pergunta, 'Quanto custa?');
  assert.equal(g.faq[0].texto, 'Depende do estado.');
  assert.equal(g.fontes.length, 2);
  assert.deepEqual(g.fontes[0], { rotulo: 'Resolução 1.020', url: 'https://www.gov.br/res.pdf', resto: '' });
  assert.equal(g.fontes[1].url, null);
  assert.ok(!g.html.includes('Perguntas frequentes'));
  assert.ok(!g.html.includes('Fontes'));
  assert.ok(g.html.includes('href="/base/simulado/"'));
  assert.ok(g.html.includes('<p class="aviso">'));
  assert.ok(g.html.includes('<table>'));
  assert.deepEqual(g.sumario, [{ texto: '1. Primeiro passo', id: '1-primeiro-passo' }]);
});

test('slugificar e esc', () => {
  assert.equal(slugificar('Permissão para Dirigir (PPD)'), 'permissao-para-dirigir-ppd');
  assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;');
});

test('front matter ignora linha sem ": " e texto sem cabeçalho volta inteiro', () => {
  assert.deepEqual(separarFrontMatter('---\ntitulo: A\nlinha solta\n---\ncorpo'), {
    dados: { titulo: 'A' },
    corpo: 'corpo',
  });
  assert.deepEqual(separarFrontMatter('só texto'), { dados: {}, corpo: 'só texto' });
});

test('h3 no corpo, título sem letras e tabela sem cabeçalho', () => {
  const html = renderizarBlocos(blocos('### Subtítulo [aqui](/x/)\n## !!!\n| a | b |\n| c | d |'));
  assert.ok(html.includes('<h3 id="subtitulo-aqui-x">Subtítulo <a href="/x/">aqui</a></h3>'));
  assert.ok(html.includes('<h2 id="secao">!!!</h2>'));
  assert.ok(!html.includes('<thead>'));
  assert.equal((html.match(/<tr>/g) || []).length, 2);
  assert.equal(inline('[ok](/y/)'), '<a href="/y/">ok</a>');
});

test('lerGuia: fontes antes das perguntas, resposta em lista e texto solto entre as fontes', () => {
  const g = lerGuia(
    'Abertura.\n\n## Fontes\nConsultadas hoje.\n- [Lei](https://www.gov.br/lei) art. 1º\n\n## Perguntas frequentes\nTexto antes da primeira pergunta.\n### Quais?\n- um\n- dois\n\n> aviso'
  );
  assert.deepEqual(g.fontes, [{ rotulo: 'Lei', url: 'https://www.gov.br/lei', resto: 'art. 1º' }]);
  assert.equal(g.faq.length, 1);
  assert.equal(g.faq[0].texto, 'um dois ');
  assert.ok(g.faq[0].html.includes('<li>dois</li>'));
  assert.equal(g.html, '<p>Abertura.</p>');
  assert.equal(lerGuia('## Perguntas frequentes\n### A?\nB.').faq[0].texto, 'B.', 'guia sem fontes');
});
