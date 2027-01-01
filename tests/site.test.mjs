// Tests of the real content and of the generated pages (in memory, without writing to dist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent, ROOT } from '../scripts/lib/content.mjs';
import { validateBank, validateGuides } from '../scripts/lib/validation.mjs';
import { createSite, esc, formatReais, longDate, shortDate } from '../scripts/lib/layout.mjs';
import { generatePages, notFoundPage } from '../scripts/lib/pages.mjs';
import { drawMockExam, createRng, grade } from '../src/js/core.mjs';
import { listSigns, drawSign, roadMarkings } from '../src/signs.mjs';

const c = loadContent();
const generate = config => {
  const site = createSite(config, 'test', c.exam.checkedOn);
  const { pages } = generatePages({ ...c, config }, site);
  return { site, pages, html: new Map(pages.map(p => [p.path, site.page(p)])) };
};
const fallback = generate(c.config);

test('the real bank passes the validator without errors', () => {
  const r = validateBank({
    banks: c.banks,
    modules: c.modules,
    exam: c.exam,
    signCodes: new Set(c.signs.map(p => p.code)),
  });
  assert.deepEqual(r.errors, []);
  assert.ok(r.summary.total >= 90, `expected 90 questions or more, there are ${r.summary.total}`);
  assert.deepEqual(validateGuides(c.guides).errors, []);
});

test('the configured exam has the official format and the distribution adds up', () => {
  assert.equal(c.exam.questionCount, 30);
  assert.equal(c.exam.passingScore, 20);
  assert.equal(c.exam.minutes, 60);
  assert.equal(c.exam.optionCount, 4);
  assert.equal(
    Object.values(c.exam.distribution).reduce((s, x) => s + x, 0),
    30
  );
});

test('a mock exam drawn from the real bank has 30 questions in the right distribution and can get a perfect score', () => {
  for (const seed of [1, 2, 3]) {
    const s = drawMockExam(c.questions, c.exam.distribution, createRng(seed));
    assert.equal(s.length, 30);
    assert.equal(new Set(s.map(q => q.id)).size, 30);
    for (const [m, quantity] of Object.entries(c.exam.distribution))
      assert.equal(s.filter(q => q.module === m).length, quantity, m);
    const answers = Object.fromEntries(s.map(q => [q.id, q.correctOption]));
    assert.equal(grade(s, answers, c.exam.passingScore).correct, 30);
  }
});

test('signs catalog: unique codes and slugs, well-formed SVG, recorded licence', () => {
  assert.equal(new Set(c.signs.map(p => p.code)).size, c.signs.length);
  assert.equal(new Set(c.signs.map(p => p.slug)).size, c.signs.length);
  for (const p of c.signs) {
    assert.ok(/^[a-z0-9-]+$/.test(p.slug), p.slug);
    if (p.origin === 'code') {
      const svg = drawSign(p.code, p.name);
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"'), p.code);
      assert.ok(svg.endsWith('</svg>'));
      assert.ok(!/NaN|undefined/.test(svg), `${p.code} has an invalid value in the drawing`);
    } else {
      const license = c.licenses[p.code];
      assert.ok(license, `no licence: ${p.code}`);
      assert.match(license.license, /Domínio público/);
      assert.ok(license.page.startsWith('https://commons.wikimedia.org/wiki/File:'));
      assert.ok(existsSync(join(ROOT, 'content', 'signs', 'commons', license.file)));
    }
  }
  assert.equal(listSigns({}).filter(p => p.type === 'warning').length, 0, 'without a file, a warning sign is left out');
  assert.ok(roadMarkings().every(m => m.svg.startsWith('<svg')));
});

test('tables: amounts from article 258 of the CTB and multipliers', () => {
  const bySeverity = Object.fromEntries(c.tables.severities.map(x => [x.severity, [x.points, x.amount]]));
  assert.deepEqual(bySeverity, { Leve: [3, 88.38], Média: [4, 130.16], Grave: [5, 195.23], Gravíssima: [7, 293.47] });
  assert.equal(formatReais(293.47 * 10), 'R$ 2.934,70');
  assert.equal(formatReais(88.38), 'R$ 88,38');
  for (const i of c.tables.infractions) {
    assert.ok(bySeverity[i.severity], `unknown severity in ${i.article}`);
    assert.ok(i.factor === 1 || i.severity === 'Gravíssima', `multiplier only on Gravíssima (${i.article})`);
  }
  assert.equal(longDate('2026-12-30'), '30 de dezembro de 2026');
  assert.equal(shortDate('2026-12-30'), '30/12/2026');
});

test('generates all the expected pages, with unique titles and descriptions', () => {
  const paths = new Set(fallback.pages.map(p => p.path));
  for (const fixed of [
    '/',
    '/simulado/',
    '/treino/',
    '/minhas-erradas/',
    '/questao-do-dia/',
    '/progresso/',
    '/simulado-para-imprimir/',
    '/assuntos/',
    '/questoes/',
    '/placas/',
    '/placas/quiz/',
    '/placas/creditos/',
    '/tabelas/',
    '/tabelas/infracoes-e-pontos/',
    '/tabelas/valores-das-multas/',
    '/tabelas/limites-de-velocidade/',
    '/guias/',
    '/detran/',
    '/sobre/',
    '/contato/',
    '/privacidade/',
    '/termos/',
  ]) {
    assert.ok(paths.has(fixed), `missing ${fixed}`);
  }
  for (const q of c.questions) assert.ok(paths.has(`/questoes/${q.id}/`));
  for (const p of c.signs) assert.ok(paths.has(`/placas/${p.slug}/`));
  for (const g of c.guides) assert.ok(paths.has(`/guias/${g.slug}/`));
  for (const e of c.states) assert.ok(paths.has(`/detran/${e.uf.toLowerCase()}/`));
  for (const m of c.modules) for (const t of m.topics) assert.ok(paths.has(`/assuntos/${m.id}/${t.id}/`));
  assert.equal(c.states.length, 27);
  assert.equal(new Set(fallback.pages.map(p => p.title)).size, fallback.pages.length);
  assert.equal(new Set(fallback.pages.map(p => p.description)).size, fallback.pages.length);
  for (const p of fallback.pages)
    assert.ok(
      p.description.length >= 50 && p.description.length <= 170,
      `${p.path}: description with ${p.description.length}`
    );
});

test('every page has lang, canonical, Open Graph, valid JSON-LD and a single h1', () => {
  for (const [path, html] of fallback.html) {
    assert.ok(html.includes('<html lang="pt-BR"'), path);
    assert.ok(html.includes(`<link rel="canonical" href="${c.config.baseUrl}${path}">`), path);
    assert.ok(html.includes('property="og:image"') && html.includes('name="twitter:card"'), path);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${path} must have one h1`);
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m =>
      JSON.parse(m[1])
    );
    if (path !== '/')
      assert.ok(
        lds.some(x => x['@type'] === 'BreadcrumbList'),
        `${path} without BreadcrumbList`
      );
  }
  const types = path =>
    [...fallback.html.get(path).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      m => JSON.parse(m[1])['@type']
    );
  assert.ok(types('/').includes('WebSite') && types('/').includes('FAQPage'));
  assert.ok(types(`/questoes/${c.questions[0].id}/`).includes('Quiz'));
  assert.ok(
    types(`/guias/${c.guides[0].slug}/`).includes('Article') && types(`/guias/${c.guides[0].slug}/`).includes('FAQPage')
  );
});

test('all internal links and files respect the basePath and point to generated pages', () => {
  const base = c.config.basePath;
  const paths = new Set(fallback.pages.map(p => p.path));
  for (const [path, html] of fallback.html) {
    for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const target = m[1];
      if (/^(https?:|mailto:|#|data:)/.test(target)) continue;
      assert.ok(target.startsWith(`${base}/`), `${path}: "${target}" does not start with the basePath`);
      const rel = target.slice(base.length).split('#')[0].split('?')[0];
      if (rel.endsWith('/')) assert.ok(paths.has(rel), `${path}: link to a missing page ${rel}`);
    }
  }
});

test('the question page shows the 4 options, the answer, the explanation and the legal basis', () => {
  const q = c.questions.find(x => x.sign) || c.questions[0];
  const html = fallback.html.get(`/questoes/${q.id}/`);
  for (const a of q.options) assert.ok(html.includes(a.replace(/&/g, '&amp;').replace(/"/g, '&quot;')), a);
  assert.ok(html.includes('Resposta correta:'));
  assert.ok(html.includes('Base legal:'));
  assert.ok(html.includes('Questões relacionadas'));
  if (q.sign) assert.ok(html.includes('/assets/placas/'));
});

test('monetization off by default: no ads, no cookie notice, no Pix, no affiliates', () => {
  for (const [path, html] of fallback.html) {
    assert.ok(!html.includes('class="ad-slot"'), path);
    assert.ok(!html.includes('adsbygoogle'), path);
    assert.ok(!html.includes('id="consent"'), path);
    assert.ok(!html.includes('data-ads=') && !html.includes('data-ga='), path);
    assert.ok(!html.includes('class="support"'), path);
    assert.ok(!html.includes('rel="sponsored'), path);
  }
  assert.ok(fallback.html.get('/privacidade/').includes('não usa cookies'));
});

test('monetization on: identified ads, consent, Pix and labelled affiliates', () => {
  const enabledSite = generate({
    ...c.config,
    adsenseClient: 'ca-pub-0000000000000000',
    ga4Id: 'G-TESTE',
    pixKey: 'chave-pix-de-teste',
    contactEmail: 'contato@exemplo.com.br',
    affiliates: {
      book: { label: 'Livro de legislação', url: 'https://exemplo.com.br/livro', description: 'Edição atual.' },
    },
  });
  const home = enabledSite.html.get('/');
  assert.ok(home.includes('class="ad-slot"') && home.includes('<span class="ad-label">Publicidade</span>'));
  assert.ok(
    home.includes('id="consent"') &&
      home.includes('data-ads="ca-pub-0000000000000000"') &&
      home.includes('data-ga="G-TESTE"')
  );
  assert.ok(home.includes('chave-pix-de-teste'));
  const guides = enabledSite.html.get('/guias/');
  assert.ok(guides.includes('rel="sponsored nofollow noopener noreferrer"') && guides.includes('link de afiliado'));
  assert.ok(enabledSite.html.get('/contato/').includes('mailto:contato@exemplo.com.br'));
  assert.ok(
    enabledSite.html.get('/privacidade/').includes('Google AdSense') &&
      enabledSite.html.get('/privacidade/').includes('Google Analytics 4')
  );
  assert.ok(
    !enabledSite.html.get('/simulado-para-imprimir/').includes('class="ad-slot"'),
    'the print page carries no ads'
  );
  // No third-party script goes straight into the HTML: only after consent, through JavaScript.
  for (const html of enabledSite.html.values()) assert.ok(!/<script[^>]+src="https?:/.test(html));
});

test('an empty basePath (own domain) also works', () => {
  const root = generate({ ...c.config, baseUrl: 'https://www.exemplo.com.br', basePath: '' });
  const html = root.html.get('/simulado/');
  assert.ok(html.includes('<link rel="canonical" href="https://www.exemplo.com.br/simulado/">'));
  assert.ok(html.includes('href="/treino/"'));
  assert.ok(!html.includes('/carteira-na-mao/'));
});

test('the 404 page is not indexable and uses the basePath', () => {
  const html = fallback.site.page(notFoundPage(fallback.site, c.config));
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.ok(html.includes(`href="${c.config.basePath}/"`));
});

test('no page promises a pass nor uses a fake seal or counter', () => {
  const forbidden = [
    /garantimos/i,
    /aprovação garantida/i,
    /\d+\s*(mil)?\s*(alunos|usuários|aprovados)/i,
    /site oficial do detran<\/h1>/i,
    /últimas vagas/i,
    /só hoje/i,
  ];
  for (const [path, html] of fallback.html)
    for (const re of forbidden) assert.ok(!re.test(html), `${path} matches ${re}`);
});

test('createSite: works with a minimal configuration and a path without a leading slash', () => {
  const site = createSite({ name: 'Teste' }, 'v1');
  assert.equal(site.u('treino/'), '/treino/');
  assert.equal(site.abs('treino/'), '/treino/');
  assert.deepEqual(site.affiliates, []);
  const html = site.page({ path: '/', title: 'T', description: 'D', content: '<h1>T</h1>' });
  assert.ok(html.includes('em vigor em data não informada.'));
  assert.ok(!html.includes('BreadcrumbList'));
});

test('small bank: correct singular and a notice on a topic that has no question yet', () => {
  const [m] = c.modules;
  const q = c.questions.find(x => x.module === m.id);
  const otherTopic = m.topics.find(x => x.id !== q.topic);
  const site = createSite(c.config, 'test', c.exam.checkedOn);
  const pages = new Map(
    generatePages({ ...c, questions: [q, ...c.questions.filter(x => x.module !== m.id)] }, site).pages.map(p => [
      p.path,
      p,
    ])
  );
  assert.ok(pages.get(`/assuntos/${m.id}/`).content.includes('<span class="card-footer">1 questão</span>'));
  assert.ok(pages.get(`/assuntos/${m.id}/${q.topic}/`).description.length > 0);
  assert.ok(
    pages.get(`/assuntos/${m.id}/${otherTopic.id}/`).content.includes('Ainda não há questões deste tema no banco.')
  );
});

test('without signs from Wikimedia Commons, the credits mention only our own drawings', () => {
  const site = createSite(c.config, 'test', c.exam.checkedOn);
  const signs = listSigns({});
  const codes = new Set(signs.map(p => p.code));
  const questions = c.questions.filter(q => !q.sign || codes.has(q.sign));
  const { pages } = generatePages({ ...c, signs, licenses: {}, questions }, site);
  const contentOf = path => pages.find(p => p.path === path).content;
  assert.ok(contentOf('/placas/').includes('Os desenhos foram feitos pela equipe do site.'));
  assert.ok(!contentOf('/placas/creditos/').includes('<table>'));
});

test('a guide without questions or sources, and a guide with a source without a link, generate a consistent page', () => {
  const site = createSite(c.config, 'test', c.exam.checkedOn);
  const header =
    '---\ntitle: Guia de teste\ndescription: Descrição.\nsummary: Resumo.\nupdated: 2026-12-30\norder: 1\n---\n';
  const guides = [
    { slug: 'short', text: `${header}Só um parágrafo.` },
    {
      slug: 'with-toc',
      text: `${header}## A\nx\n## B\nx\n## C\nx\n\n## Fontes\n- Lei sem link\n- [Lei](https://www.gov.br/) art. 2º`,
    },
  ];
  const { pages } = generatePages({ ...c, guides }, site);
  const short = pages.find(p => p.path === '/guias/short/');
  assert.ok(
    !short.content.includes('id="perguntas-frequentes"') &&
      !short.content.includes('id="fontes"') &&
      !short.content.includes('class="toc"')
  );
  assert.ok(!short.jsonld.some(x => x['@type'] === 'FAQPage'));
  const long = pages.find(p => p.path === '/guias/with-toc/').content;
  assert.ok(long.includes('<li><a href="#c">C</a></li></ol>'), 'table of contents without frequently asked questions');
  assert.ok(long.includes('<li>Lei sem link</li>') && long.includes('>Lei</a> art. 2º</li>'));
});

test('drawSign returns null for a code without a drawing', () => {
  assert.equal(drawSign('X-999', 'Invented'), null);
});

test('infractions table: those that suspend the licence directly add no points, and the fine takes the multiplier', () => {
  const { content } = fallback.pages.find(p => p.path === '/tabelas/infracoes-e-pontos/');
  const rowOf = conduct => content.split('<tr>').find(l => l.startsWith(`<td>${esc(conduct)}</td>`));
  const bySeverityOf = x => c.tables.severities.find(n => n.severity === x.severity);
  assert.ok(c.tables.infractions.some(x => x.noPoints) && c.tables.infractions.some(x => !x.noPoints));
  for (const x of c.tables.infractions) {
    const line = rowOf(x.conduct);
    assert.equal(line.includes('não soma pontos'), Boolean(x.noPoints), x.conduct);
    if (!x.noPoints) assert.ok(line.includes(`<td>${bySeverityOf(x).points}</td>`), x.conduct);
    assert.ok(line.includes(formatReais(bySeverityOf(x).amount * x.factor)), x.conduct);
  }
});

test('each page preloads every module its scripts import, once each', () => {
  const mockExam = fallback.html.get('/simulado/');
  const pre = [...mockExam.matchAll(/<link rel="modulepreload" href="[^"]*\/js\/([\w-]+)\.js\?v=/g)].map(m => m[1]);
  assert.deepEqual(pre.sort(), [
    'core',
    'dom',
    'external-data',
    'legacy-storage',
    'mock-exam-result',
    'privacy',
    'question-card',
    'storage',
  ]);
});
