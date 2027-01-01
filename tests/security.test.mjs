// Security and privacy tests: malicious input (localStorage, URL, imported
// content, third-party SVG, configuration), Content-Security-Policy, consent and
// repository hygiene.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as core from '../src/js/core.mjs';
import * as externalData from '../src/js/external-data.mjs';
import { inline, renderBlocks, blocks, esc } from '../scripts/lib/markdown.mjs';
import { cleanSvg, svgProblems, structureError } from '../scripts/lib/svg.mjs';
import {
  validateConfig,
  cspMeta,
  cspHeader,
  cspDirectives,
  headersFile,
  securityTxt,
  isHttpsUrl,
} from '../scripts/lib/security.mjs';
import { validateBank, validateGuides } from '../scripts/lib/validation.mjs';
import { loadContent, ROOT } from '../scripts/lib/content.mjs';
import { createSite } from '../scripts/lib/layout.mjs';
import { generatePages, notFoundPage } from '../scripts/lib/pages.mjs';
import { readHeaders } from '../scripts/serve.mjs';

const n = { ...core, ...externalData };

const XSS = [
  '<img src=x onerror=alert(1)>',
  '"><script>alert(1)</script>',
  "';alert(1);//",
  '</script><script>alert(1)</script>',
  'javascript:alert(1)',
  '<svg/onload=alert(1)>',
];
const c = loadContent();
const CONFIG_ENABLED = {
  ...c.config,
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
  contactEmail: 'contato@exemplo.com.br',
  pixKey: 'chave-de-teste',
  affiliates: { book: { label: 'Livro', url: 'https://exemplo.com.br/livro' } },
};
const pagesFor = (config, content = c) => {
  const site = createSite(config, 'test', c.exam.checkedOn);
  const { pages } = generatePages({ ...content, config }, site);
  return new Map([...pages.map(p => [p.path, site.page(p)]), ['/404.html', site.page(notFoundPage(site, config))]]);
};
const fallback = pagesFor(c.config);
const enabledSite = pagesFor(CONFIG_ENABLED);

// ------------------------------------------------------------------ localStorage
test('normalizeState: discards __proto__, keys with HTML and values outside the format', () => {
  const raw = JSON.parse(`{"v":2,
    "questions":{"__proto__":{"answered":1,"correct":1,"polluted":true},"constructor":{"answered":1,"correct":1},"<img src=x onerror=alert(1)>":{"answered":1,"correct":1},"sin-001":{"answered":"9","correct":-5,"lastAt":"x"},"sin-002":{"answered":3,"correct":99,"lastAt":1e400},"sin-003":null,"sin-004":{"answered":2,"correct":1,"lastAt":1700000000000}},
    "missed":{"__proto__":{"streak":0,"dueAt":0,"misses":1},"sin-002":{"streak":99,"dueAt":-1,"misses":-1},"javascript:alert(1)":{"streak":0,"dueAt":0,"misses":1},"sin-005":"x"},
    "mockExams":[{"at":"<script>","correct":1e9,"total":30,"passed":"yes","seconds":-4,"byModule":{"__proto__":{"correct":1,"total":1},"<b>":{"correct":1,"total":1},"sinalizacao":{"correct":99,"total":6}}},"garbage",{"total":0},{"at":1700000000000,"correct":25,"total":30,"passed":true,"seconds":1800,"byModule":{}}],
    "signs":{"answered":-1,"correct":"x"}}`);
  const e = n.normalizeState(raw);
  assert.equal({}.polluted, undefined, 'the global prototype was not changed');
  assert.equal(Object.getPrototypeOf(e.questions), Object.prototype);
  assert.deepEqual(Object.keys(e.questions).sort(), ['sin-002', 'sin-004']);
  assert.deepEqual(
    e.questions['sin-002'],
    { answered: 3, correct: 3, lastAt: 0 },
    'correct answers never exceed the answers; an impossible date becomes 0'
  );
  assert.deepEqual(Object.keys(e.missed), ['sin-002']);
  assert.deepEqual(e.missed['sin-002'], { streak: 0, dueAt: 0, misses: 1 });
  assert.equal(e.mockExams.length, 2);
  assert.deepEqual(e.mockExams[0], {
    at: 0,
    correct: 0,
    total: 30,
    passed: false,
    seconds: 0,
    byModule: { sinalizacao: { correct: 0, total: 6 } },
  });
  assert.equal(e.mockExams[1].correct, 25);
  assert.deepEqual(e.signs, { answered: 0, correct: 0 });
  // No malicious text survives anywhere in the state.
  assert.ok(!/[<>]|javascript|__proto__|constructor/.test(JSON.stringify(e)));
});

test('normalizeState: limits the volume and accepts only the known version', () => {
  const q = Object.fromEntries(
    Array.from({ length: 20000 }, (_, i) => [
      `abc-${String(i).padStart(5, '0')}`,
      { answered: 1, correct: 1, lastAt: 1 },
    ])
  );
  const e = n.normalizeState({
    v: 2,
    questions: q,
    mockExams: Array.from({ length: 5000 }, () => ({
      at: 1,
      correct: 1,
      total: 30,
      passed: true,
      seconds: 1,
      byModule: {},
    })),
  });
  assert.ok(Object.keys(e.questions).length <= 5000);
  assert.ok(e.mockExams.length <= n.MAX_HISTORY);
  for (const garbage of [null, undefined, 0, 'x', [], [1], { v: 1 }, { v: 3 }, { v: '2' }, XSS[0]])
    assert.deepEqual(n.normalizeState(garbage), n.initialState());
});

test('recordAnswer ignores an id outside the format (it does not write an arbitrary key in the state)', () => {
  for (const id of ['__proto__', 'constructor', XSS[0], '', null, 'sin-1', 'SIN-001']) {
    const e = n.recordAnswer(n.initialState(), id, false, 1);
    assert.deepEqual(e, n.initialState(), String(id));
  }
  assert.equal({}.answered, undefined);
});

test('normalizeMockExam: only accepts a mock exam consistent with the bank', () => {
  const bank = new Map([
    ['sin-001', 4],
    ['sin-002', 4],
    ['inf-001', 4],
  ]);
  const now = 1_800_000_000_000;
  const valid = {
    ids: ['sin-001', 'inf-001'],
    orders: { 'sin-001': [3, 1, 0, 2], 'inf-001': [0, 1, 2, 3] },
    answers: { 'sin-001': 2 },
    startedAt: now - 60000,
    endsAt: now + 3540000,
    limitSeconds: 3600,
    current: 1,
  };
  assert.deepEqual(n.normalizeMockExam(valid, bank, now), valid);
  const bad = change => n.normalizeMockExam({ ...valid, ...change }, bank, now);
  assert.equal(bad({ ids: ['sin-001', 'xxx-999'] }), null, 'id that does not exist in the bank');
  assert.equal(bad({ ids: ['sin-001', 'sin-001'] }), null, 'repeated id');
  assert.equal(bad({ ids: [XSS[0]] }), null);
  assert.equal(bad({ ids: ['__proto__'] }), null);
  assert.equal(bad({ ids: [] }), null);
  assert.equal(bad({ ids: 'sin-001' }), null);
  assert.equal(bad({ ids: Array.from({ length: 5000 }, () => 'sin-001') }), null);
  assert.equal(bad({ endsAt: now - 1 }), null, 'time is up');
  assert.equal(bad({ endsAt: now + 9e12 }), null, 'deadline beyond the limit: tampered clock');
  assert.equal(bad({ endsAt: now + 3600001 }), null, 'one millisecond past the limit is no longer valid');
  assert.ok(bad({ endsAt: now + 3600000 }), 'exactly at the limit is valid');
  assert.equal(bad({ endsAt: '9999999999999' }), null);
  assert.equal(bad({ limitSeconds: 1e9 }), null);
  for (const garbage of [null, 'x', [], 42]) assert.equal(n.normalizeMockExam(garbage, bank, now), null);
  // Invalid parts are corrected, not used as they came.
  const s = bad({
    orders: JSON.parse('{"__proto__":[0,1,2,3],"sin-001":[0,0,0,0],"inf-001":"<b>"}'),
    answers: JSON.parse('{"__proto__":1,"sin-001":7,"inf-001":"1","sin-002":1,"<img>":0}'),
    current: 99,
    startedAt: 'x',
  });
  assert.deepEqual(s.orders, { 'sin-001': [0, 1, 2, 3], 'inf-001': [0, 1, 2, 3] });
  assert.deepEqual(s.answers, { 'inf-001': 1 });
  assert.equal(s.current, 0);
  assert.equal(s.startedAt, s.endsAt - 3600000);
  assert.equal({}.ids, undefined);
});

test('normalizeDailyQuestion and integerBetween refuse what is not exactly as expected', () => {
  assert.deepEqual(n.normalizeDailyQuestion({ date: '2026-12-30', id: 'sin-001', chosen: 2 }), {
    date: '2026-12-30',
    id: 'sin-001',
    chosen: 2,
  });
  for (const garbage of [
    null,
    'x',
    { date: XSS[0], id: 'sin-001', chosen: 1 },
    { date: '2026-12-30', id: XSS[0], chosen: 1 },
    { date: '2026-12-30', id: 'sin-001', chosen: 'x' },
    { date: '2026-12-30', id: 'sin-001', chosen: 1.5 },
    { date: '2026-12-30', id: 'sin-001', chosen: -1 },
  ]) {
    assert.equal(n.normalizeDailyQuestion(garbage), null);
  }
  assert.equal(n.integerBetween('10', 0, 500, 7), 10);
  assert.equal(n.integerBetween(' 20 ', 0, 500, 7), 20);
  for (const garbage of [
    '1e3',
    '0x10',
    '10.5',
    '-1',
    '501',
    '99999999999999999999',
    '',
    'abc',
    XSS[0],
    null,
    undefined,
    NaN,
    Infinity,
    {},
    [],
    true,
  ])
    assert.equal(n.integerBetween(garbage, 0, 500, 7), 7, String(garbage));
});

// ------------------------------------------------------------------ URLs and attributes
test('isSafeInternalUrl: only internal addresses of the site; javascript:, data:, // and the like are refused', () => {
  const base = '/carteira-na-mao';
  for (const ok of [
    '/carteira-na-mao/',
    '/carteira-na-mao/questoes/sin-001/',
    '/carteira-na-mao/treino/?m=sinalizacao&n=10',
    '/carteira-na-mao/assets/placas/r-1.svg',
  ])
    assert.equal(n.isSafeInternalUrl(ok, base), true, ok);
  assert.equal(n.isSafeInternalUrl('/simulado/', ''), true);
  const invalid = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    '\tjavascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '//evil.example/x',
    '/\\evil.example',
    'https://evil.example/',
    'http://evil.example/',
    '/outro-site/',
    '/carteira-na-mao',
    '/carteira-na-mao//evil.example',
    '/carteira-na-mao/\\evil',
    '/carteira-na-mao/a b',
    '',
    null,
    undefined,
    42,
    {},
    ['/carteira-na-mao/'],
    `/carteira-na-mao/${'a'.repeat(3000)}`,
  ];
  for (const bad of invalid) assert.equal(n.isSafeInternalUrl(bad, base), false, String(bad));
  assert.equal(n.isSafeInternalUrl('//evil.example', ''), false);
  assert.equal(n.isSafeInternalUrl('/\\evil.example', ''), false);
});

test('isSafeAttribute: closed list of attributes; no events, style, srcdoc or formaction', () => {
  const base = '/carteira-na-mao';
  for (const name of [
    'onclick',
    'onerror',
    'ONLOAD',
    'style',
    'srcdoc',
    'formaction',
    'action',
    'xlink:href',
    'data',
    'innerHTML',
    'is',
    'nonce',
  ])
    assert.equal(n.isSafeAttribute(name, 'alert(1)', base), false, name);
  assert.equal(n.isSafeAttribute('href', 'javascript:alert(1)', base), false);
  assert.equal(n.isSafeAttribute('src', 'https://evil.example/x.js', base), false);
  assert.equal(n.isSafeAttribute('HREF', 'javascript:alert(1)', base), false);
  assert.equal(n.isSafeAttribute('href', '/carteira-na-mao/treino/', base), true);
  for (const name of ['id', 'type', 'aria-label', 'aria-pressed', 'tabindex', 'alt', 'role'])
    assert.equal(n.isSafeAttribute(name, XSS[0], base), true, `${name} is inert text`);
});

// ------------------------------------------------------------------ consent
test('consent: without an explicit and valid choice, everything is denied', () => {
  const now = 1_800_000_000_000;
  assert.deepEqual(n.consentSignals(null), {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  assert.deepEqual(n.consentSignals({ ads: 'true', ga: 1 }), n.consentSignals(null), 'only the boolean true grants');
  assert.deepEqual(n.consentSignals({ ads: true, ga: false }), {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'denied',
  });
  assert.deepEqual(n.consentSignals({ ads: false, ga: true }).analytics_storage, 'granted');
  assert.deepEqual(n.normalizeConsent({ v: 2, ads: true, ga: false, at: now - 1000 }, now), {
    v: 2,
    ads: true,
    ga: false,
    at: now - 1000,
  });
  const invalid = [
    'yes',
    'no',
    true,
    1,
    null,
    [],
    { v: 2, ads: 'true', ga: 'true', at: now },
    { v: 2, ads: 1, ga: 0, at: now },
    { v: 1, ads: true, ga: true, at: now },
    { v: 2, ads: true, at: now },
    { v: 2, ads: true, ga: true },
    { v: 2, ads: true, ga: true, at: 'yesterday' },
    { v: 2, ads: true, ga: true, at: now + 10 * n.DAY_MS },
    { v: 2, ads: true, ga: true, at: now - 366 * n.DAY_MS },
  ];
  for (const garbage of invalid) assert.equal(n.normalizeConsent(garbage, now), null, JSON.stringify(garbage));
});

test('page with AdSense and GA4: no Google script in the HTML, unticked boxes, refusing as easy as accepting', () => {
  for (const [path, html] of enabledSite) {
    assert.ok(!/<script[^>]+src="https?:/.test(html), `${path}: external script in the HTML`);
    assert.ok(
      !/googletagmanager|googlesyndication\.com\/pagead\/js/.test(
        html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
      ),
      `${path}: Google script address outside the CSP`
    );
    assert.ok(!/<input[^>]*\schecked/.test(html), `${path}: pre-ticked box`);
    const notice = /<div class="consent"[\s\S]*?<\/div><\/div>/.exec(html)?.[0] || '';
    assert.ok(notice.includes(' hidden '), `${path}: the notice starts hidden and only JavaScript shows it`);
    assert.ok(notice.includes('<button type="button" class="button" data-consent="all">Aceitar tudo</button>'));
    assert.ok(
      notice.includes('<button type="button" class="button" data-consent="none">Recusar tudo</button>'),
      'refusing has the same prominence as accepting'
    );
    assert.ok(notice.includes('id="consent-ads"') && notice.includes('id="consent-ga"'), 'separate options');
    assert.ok(
      html.includes('/privacidade/#preferencias">Preferências de privacidade</a>'),
      `${path}: permanent link in the footer`
    );
  }
  const policy = enabledSite.get('/privacidade/');
  assert.ok(policy.includes('data-open-preferences') && policy.includes('id="preferencias"'));
});

test('the privacy policy covers the LGPD items, with and without third parties', () => {
  for (const html of [fallback.get('/privacidade/'), enabledSite.get('/privacidade/')]) {
    for (const snippet of [
      'controladora',
      'Lei nº 13.709/2018',
      'Base legal',
      'Por quanto tempo',
      'art. 18',
      'revogar o consentimento',
      'portabilidade',
      'Autoridade Nacional de Proteção de Dados',
      'gov.br/anpd',
      'Apagar meus dados deste aparelho',
      'data-erase-data',
      'Crianças e adolescentes',
      'GitHub Pages',
      'Estados Unidos',
      'id="preferencias"',
    ]) {
      assert.ok(html.includes(snippet), `missing "${snippet}"`);
    }
  }
  assert.ok(fallback.get('/privacidade/').includes('não usa cookies'));
  assert.ok(fallback.get('/privacidade/').includes('ainda não foi publicado'), 'without an e-mail, the policy says so');
  assert.ok(!fallback.get('/privacidade/').includes('Google AdSense'));
  const withThirdParties = enabledSite.get('/privacidade/');
  assert.ok(
    withThirdParties.includes('Google AdSense') &&
      withThirdParties.includes('Google Analytics 4') &&
      withThirdParties.includes('art. 7º, I') &&
      withThirdParties.includes('mailto:contato@exemplo.com.br')
  );
});

// ------------------------------------------------------------------ CSP and headers
test('default CSP: only the site itself, no unsafe-inline, no unsafe-eval, no third-party domain', () => {
  const csp = cspMeta(c.config);
  for (const d of [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "connect-src 'self'",
    "img-src 'self'",
  ])
    assert.ok(csp.split('; ').includes(d), `missing ${d}`);
  assert.ok(!/unsafe-inline|unsafe-eval|https?:|data:|\*/.test(csp), csp);
  assert.ok(!csp.includes('frame-ancestors'), 'frame-ancestors does not work in <meta>');
  assert.ok(cspHeader(c.config).endsWith("frame-ancestors 'none'"));
});

test('CSP with AdSense/GA4: Google domains enter only with the service configured, and script never gets unsafe-inline/eval', () => {
  const onlyGa = cspDirectives({ ga4Id: 'G-TESTE12345' });
  assert.ok(onlyGa['script-src'].includes('https://*.googletagmanager.com'));
  assert.ok(!onlyGa['script-src'].some(x => x.includes('googlesyndication')));
  assert.deepEqual(onlyGa['style-src'], ["'self'"]);
  assert.deepEqual(onlyGa['frame-src'], ["'none'"]);
  const onlyAds = cspDirectives({ adsenseClient: 'ca-pub-0000000000000000' });
  assert.ok(onlyAds['script-src'].includes('https://pagead2.googlesyndication.com'));
  assert.ok(!onlyAds['script-src'].some(x => x.includes('googletagmanager')));
  for (const config of [{}, { ga4Id: 'G-TESTE12345' }, { adsenseClient: 'ca-pub-0000000000000000' }, CONFIG_ENABLED]) {
    const d = cspDirectives(config);
    assert.ok(!d['script-src'].some(x => /unsafe|\*$|^https:$|^data:|^blob:/.test(x)), JSON.stringify(d['script-src']));
    assert.deepEqual(d['object-src'], ["'none'"]);
    assert.deepEqual(d['base-uri'], ["'self'"]);
  }
  // An identifier outside the format neither opens the CSP nor becomes an attribute on the page.
  for (const bad of ['ca-pub-1"><script>alert(1)</script>', 'ca-pub-12', "G-X'; alert(1)", 'UA-123', '<img>']) {
    assert.equal(cspMeta({ adsenseClient: bad, ga4Id: bad }), cspMeta({}), bad);
    const site = createSite({ ...c.config, adsenseClient: bad, ga4Id: bad }, 'test', '2026-12-30');
    assert.equal(site.hasAds || site.hasGa, false);
  }
});

test('every page: CSP through <meta> before any resource, referrer, and nothing inline that the CSP would have to allow', () => {
  for (const [pageSet, config] of [
    [fallback, c.config],
    [enabledSite, CONFIG_ENABLED],
  ]) {
    const csp = cspMeta(config);
    for (const [path, html] of pageSet) {
      const cspPosition = html.indexOf('<meta http-equiv="Content-Security-Policy"');
      assert.ok(
        cspPosition > 0 && html.includes(`<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">`),
        `${path}: without the expected CSP`
      );
      for (const resource of ['<link ', '<script', '<img', '<style']) {
        const position = html.indexOf(resource);
        assert.ok(position === -1 || position > cspPosition, `${path}: ${resource} before the CSP`);
      }
      assert.ok(
        html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'),
        `${path}: without referrer`
      );
      for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
        assert.ok(
          /type="application\/(ld\+)?json"/.test(m[1]) || /type="module" src="\/[^"]+"/.test(m[1]),
          `${path}: executable inline script (${m[0]})`
        );
      }
      assert.ok(!/<style[\s>]/.test(html), `${path}: inline <style>`);
      assert.ok(!/<[a-z][^>]*\sstyle="/i.test(html), `${path}: style attribute`);
      assert.ok(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), `${path}: event attribute`);
      assert.ok(
        !/(?:href|src|action)="\s*(?:javascript|data|vbscript):/i.test(html),
        `${path}: dangerous scheme in a link`
      );
      assert.ok(!/<(?:iframe|object|embed|base|form)\b/i.test(html), `${path}: unexpected element`);
      for (const m of html.matchAll(/<(?:link|img|script|source|video|audio)\b[^>]*\s(?:href|src)="(https?:[^"]+)"/g)) {
        assert.ok(/<link rel="canonical"/.test(m[0]), `${path}: resource from another domain (${m[1]})`);
      }
    }
  }
});

test('every external link uses https and rel="noopener noreferrer"', () => {
  let externalLinks = 0;
  for (const pageSet of [fallback, enabledSite]) {
    for (const [path, html] of pageSet) {
      for (const m of html.matchAll(/<a\b([^>]*)>/g)) {
        const href = /\shref="([^"]*)"/.exec(m[1])?.[1] ?? '';
        if (href.startsWith('/') || href.startsWith('#') || href.startsWith('mailto:')) continue;
        externalLinks++;
        assert.ok(href.startsWith('https://'), `${path}: link that is not https (${href})`);
        const rel = /\srel="([^"]*)"/.exec(m[1])?.[1] ?? '';
        assert.ok(
          rel.includes('noopener') && rel.includes('noreferrer'),
          `${path}: external link without noopener noreferrer (${href})`
        );
      }
    }
  }
  assert.ok(externalLinks > 100);
});

test('_headers file and security.txt', () => {
  const text = headersFile(c.config);
  const h = readHeaders(text);
  assert.equal(h['Content-Security-Policy'], cspHeader(c.config));
  assert.equal(h['X-Content-Type-Options'], 'nosniff');
  assert.equal(h['X-Frame-Options'], 'DENY');
  assert.equal(h['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.ok(h['Permissions-Policy'].includes('camera=()') && h['Permissions-Policy'].includes('geolocation=()'));
  assert.ok(text.includes('Strict-Transport-Security: max-age=31536000'));
  assert.equal(securityTxt(c.config), null, 'without an e-mail there is no security.txt');
  const now = new Date('2026-12-30T12:00:00Z');
  const txt = securityTxt(CONFIG_ENABLED, now);
  assert.ok(txt.startsWith('Contact: mailto:contato@exemplo.com.br\n'));
  assert.ok(txt.includes('Expires: 2027-12-30T12:00:00Z'));
  assert.equal(
    securityTxt({ ...CONFIG_ENABLED, contactEmail: 'a@b\nContact: https://evil.example' }, now),
    null,
    'an e-mail with a line break does not become a header'
  );
});

// ------------------------------------------------------------------ configuration
test('validateConfig: the default configuration passes, with a warning about the empty e-mail', () => {
  const r = validateConfig(c.config);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some(a => a.includes('contactEmail')));
  assert.deepEqual(validateConfig(CONFIG_ENABLED), { errors: [], warnings: [] });
});

test('validateConfig: refuses values that would become code, a dangerous link or an open CSP', () => {
  const error = (change, snippet) => {
    const r = validateConfig({ ...CONFIG_ENABLED, ...change });
    assert.ok(
      r.errors.some(e => e.includes(snippet)),
      `${JSON.stringify(change)} should fail with "${snippet}": ${JSON.stringify(r.errors)}`
    );
  };
  error({ affiliates: { x: { label: 'X', url: 'javascript:alert(1)' } } }, 'https://');
  error({ affiliates: { x: { label: 'X', url: 'data:text/html,<script>alert(1)</script>' } } }, 'https://');
  error({ affiliates: { x: { label: 'X', url: 'http://exemplo.com.br' } } }, 'https://');
  error({ affiliates: { x: { label: 'X', url: 'https://exemplo.com.br/"onmouseover="alert(1)' } } }, 'https://');
  error({ affiliates: { x: { label: '', url: 'https://exemplo.com.br' } } }, '"label"');
  error({ affiliates: [] }, '"affiliates"');
  error({ adsenseClient: 'ca-pub-1"><script>alert(1)</script>' }, 'adsenseClient');
  error({ ga4Id: "G-X';alert(1)//" }, 'ga4Id');
  error({ ga4Id: 'UA-12345-1' }, 'ga4Id');
  error({ baseUrl: 'http://exemplo.com.br' }, 'baseUrl');
  error({ baseUrl: 'javascript:alert(1)' }, 'baseUrl');
  error({ baseUrl: 'https://exemplo.com.br/' }, 'baseUrl');
  error({ basePath: '/carteira-na-mao/' }, 'basePath');
  error({ basePath: '//evil.example' }, 'basePath');
  error({ basePath: '/outro' }, 'basePath');
  error({ contactEmail: 'not-an-email' }, 'contactEmail');
  error({ contactEmail: 'a@b.c\nBcc: x@y.z' }, 'contactEmail');
  error({ contactEmail: '' }, 'you must fill in "contactEmail"');
  error({ contactEmail: '', ga4Id: '' }, 'you must fill in "contactEmail"');
  error({ contactEmail: '', adsenseClient: '' }, 'you must fill in "contactEmail"');
  error({ pixKey: '<script>alert(1)</script>' }, 'pixKey');
  error({ name: '<b>x</b>' }, '"name"');
  error({ name: 42 }, '"name"');
  assert.ok(validateConfig(null).errors.length > 0);
  assert.equal(isHttpsUrl('https://user:password@exemplo.com.br/'), false);
  assert.equal(isHttpsUrl('https://exemplo.com.br/caminho?a=1'), true);
});

// ------------------------------------------------------------------ imported content
test('markdown of the guides: HTML is escaped and only https or internal links get in', () => {
  for (const payload of XSS) {
    const html = renderBlocks(
      blocks(`Texto ${payload} fim.\n\n## Título ${payload}\n\n- item ${payload}`),
      u => `/base${u}`
    );
    assert.ok(!/<(script|img|svg)\b/i.test(html), `${payload} -> ${html}`);
    assert.ok(!/\son[a-z]+=/i.test(html.replace(/&[a-z]+;/g, '')) || !/<[^>]*\son[a-z]+=/i.test(html), payload);
  }
  const link = u => `/base${u}`;
  for (const url of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'vbscript:x',
    '//evil.example/x',
    'http://exemplo.com.br/',
    'ftp://exemplo.com.br/',
    'mailto:x@y.z',
    'relative/without/slash',
  ]) {
    assert.ok(!inline(`[clique](${url})`, link).includes('<a '), `${url} cannot become a link`);
  }
  assert.equal(
    inline('[ok](https://www.gov.br/x)', link),
    '<a href="https://www.gov.br/x" rel="noopener noreferrer external">ok</a>'
  );
  assert.equal(inline('[ok](/simulado/)', link), '<a href="/base/simulado/">ok</a>');
  const escaped = inline('[<img src=x onerror=alert(1)>](https://exemplo.com.br/"onmouseover="alert(1))', link);
  assert.ok(!/<img/.test(escaped) && !/<a[^>]*\sonmouseover=/.test(escaped), escaped);
  const guide = body =>
    `---\ntitle: T\ndescription: ${'d'.repeat(100)}\nsummary: R\nupdated: 2026-12-30\norder: 1\n---\n${body}\n\n## Perguntas frequentes\n### P?\nR.\n\n## Fontes\n- [F](https://www.gov.br/)\n`;
  assert.deepEqual(validateGuides([{ slug: 'g', text: guide('Texto.') }]).errors, []);
  assert.ok(
    validateGuides([{ slug: 'g', text: guide('[x](javascript:alert(1))') }]).errors.some(e =>
      e.includes('forbidden link')
    )
  );
  assert.ok(
    validateGuides([{ slug: 'g', text: guide('[x](http://exemplo.com.br)') }]).errors.some(e =>
      e.includes('forbidden link')
    )
  );
  assert.ok(
    validateGuides([{ slug: 'g', text: guide('<script>alert(1)</script>') }]).errors.some(e => e.includes('HTML'))
  );
});

test('the bank validator refuses a question with HTML, script or an invisible character', () => {
  const modules = [{ id: 'sample', prefix: 'smp', name: 'Teste', topics: [{ id: 't', name: 'T' }] }];
  const exam = { questionCount: 1, passingScore: 1, optionCount: 4, distribution: { sample: 1 } };
  const q = extra => ({
    id: 'smp-001',
    module: 'sample',
    topic: 't',
    statement: 'Qual é a resposta correta desta questão?',
    options: ['Primeira opção.', 'Segunda opção.', 'Terceira opção.', 'Quarta opção.'],
    correctOption: 0,
    explanation: 'Explicação comprida o bastante para passar na regra de tamanho mínimo do validador.',
    legalBasis: 'CTB, art. 1º',
    sign: null,
    difficulty: 1,
    ...extra,
  });
  const errors = extra =>
    validateBank({
      banks: [{ file: 'sample.json', questions: [q(extra)] }],
      modules,
      exam,
      signCodes: new Set(),
    }).errors;
  assert.deepEqual(errors({}), []);
  for (const payload of XSS.filter(p => /[<]|javascript:/.test(p))) {
    assert.ok(
      errors({ statement: `Qual é a resposta ${payload} correta?` }).some(e => e.includes('do not use HTML')),
      payload
    );
    assert.ok(
      errors({ explanation: `${'x'.repeat(70)} ${payload}` }).some(e => e.includes('do not use HTML')),
      payload
    );
    assert.ok(
      errors({ options: ['Primeira opção.', `Segunda ${payload}`, 'Terceira opção.', 'Quarta opção.'] }).some(e =>
        e.includes('do not use HTML')
      ),
      payload
    );
    assert.ok(
      errors({ legalBasis: `CTB, art. 1º ${payload}` }).some(e => e.includes('do not use HTML')),
      payload
    );
  }
  assert.ok(
    errors({ statement: 'Qual é a resposta\u202e correta desta questão?' }).some(e => e.includes('control character'))
  );
  assert.ok(errors({ explanation: 'x'.repeat(5000) }).some(e => e.includes('maximum')));
  assert.ok(errors({ id: '[object Object]' }).length > 0);
  assert.deepEqual(
    errors({ statement: 'A velocidade de 80 km/h é > 60 km/h e 40 < 60: qual vale na via arterial?' }),
    [],
    'loose < and > signs are still allowed'
  );
});

test('even if a malicious question reached the build, the pages show it as text', () => {
  const bad = {
    ...c.questions[0],
    id: 'sin-999',
    statement: 'Pergunta <img src=x onerror=alert(1)> com "aspas" e </script><script>alert(2)</script>?',
    options: ['<svg/onload=alert(3)>', '"><script>alert(4)</script>', 'javascript:alert(5)', "';alert(6);//"],
    explanation: '</script><script>alert(7)</script> <b>negrito</b> e mais texto para completar.',
    legalBasis: 'CTB <i>art. 1º</i>',
  };
  const pages = pagesFor(c.config, { ...c, questions: [...c.questions, bad] });
  const html = pages.get('/questoes/sin-999/');
  assert.ok(html, 'the page of the question was generated');
  assert.ok(!/<img src=x|<svg\/onload|<b>negrito|<i>art/.test(html), 'no tag from the content reached the HTML');
  assert.equal(
    (html.match(/<script\b/g) || []).length,
    (fallback.get(`/questoes/${c.questions[0].id}/`).match(/<script\b/g) || []).length,
    'the content created no extra <script>'
  );
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  for (const m of html.matchAll(/<script type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.ok(!m[1].includes('<'), 'the inline JSON has no "<" (the script tag cannot be closed from inside)');
    JSON.parse(m[1]);
  }
  const data = JSON.parse(/<script type="application\/json" id="question-data">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(data.q.statement, bad.statement, 'the text reaches JavaScript intact, which shows it with textContent');
  // The other pages that list the question escape it too.
  for (const [path, other] of pages) assert.ok(!/<img src=x onerror|<svg\/onload/.test(other), path);
});

// ------------------------------------------------------------------ third-party SVG
test('cleanSvg refuses active or external content', () => {
  const invalid = [
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><rect onclick="alert(1)"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src="x"/></body></foreignObject></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="javascript:alert(1)"><rect/></a></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><a href="https://evil.example/"><rect/></a></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.example/pixel.png"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://evil.example/x.svg#a"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><style>@import url(https://evil.example/x.css);</style></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:url(https://evil.example/x)"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="url(\'https://evil.example/x\')"/></svg>',
    '<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&xxe;</text></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><iframe src="https://evil.example"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><animate attributeName="href" to="javascript:alert(1)"/></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="data:image/png;base64,AAAA"/></svg>',
    '<html><body>not an svg</body></html>',
    '',
    null,
    `<svg xmlns="http://www.w3.org/2000/svg">${'<rect/>'.repeat(80000)}</svg>`,
  ];
  for (const bad of invalid) assert.throws(() => cleanSvg(bad), /forbidden|SVG missing/, String(bad).slice(0, 90));
});

test('cleanSvg strips metadata and replaces inline style with attributes', () => {
  const dirty =
    '<?xml version="1.0"?>\n<!-- comment <script>alert(1)</script> -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><metadata><x>y</x></metadata><path inkscape:label="a" fill="#000" style="fill:#ffd700;stroke:none;-inkscape-font-specification:x" d="M0 0h10"/><g id="g1"><use xlink:href="#g1"/></g></svg>';
  const clean = cleanSvg(dirty);
  assert.ok(!/<!--|DOCTYPE|metadata|inkscape|style=/.test(clean), clean);
  assert.ok(clean.includes('<path fill="#ffd700" d="M0 0h10" stroke="none"/>'), clean);
  assert.ok(clean.includes('xlink:href="#g1"'), 'the internal reference stays');
  assert.deepEqual(svgProblems(clean), []);
});

test('structureError reports XML that the browser could not draw', () => {
  assert.equal(structureError('<svg xmlns="http://www.w3.org/2000/svg"><g><path d="M0 0"/></g></svg>'), '');
  assert.match(
    structureError('<svg xmlns="http://www.w3.org/2000/svg"><g><path d="M0 0"/></svg>'),
    /unexpected closing/
  );
  assert.match(
    structureError('<svg xmlns="http://www.w3.org/2000/svg"><g></g></sodipodi:namedview></svg>'),
    /prefix|closing/
  );
  assert.match(structureError('<svg xmlns="http://www.w3.org/2000/svg"><g>'), /was not closed/);
  assert.match(
    structureError('<svg xmlns="http://www.w3.org/2000/svg"><use xlink:href="#a"/></svg>'),
    /prefix "xlink:"/
  );
  assert.match(structureError('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0" < /></svg>'), /stray/);
  // Editor file (Inkscape) with a namedview that has children: the cleaning removes the whole block.
  const inkscape =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" sodipodi:docname="x.svg"><sodipodi:namedview id="base"><inkscape:grid type="xygrid" id="g1"/></sodipodi:namedview><path sodipodi:nodetypes="cc" inkscape:r_cx="true" d="M0 0h1"/></svg>';
  const clean = cleanSvg(inkscape);
  assert.equal(clean, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1"/></svg>');
});

test('every published sign (from Commons and drawn by code) is clean', () => {
  const folder = join(ROOT, 'content', 'signs', 'commons');
  const files = readdirSync(folder).filter(f => f.endsWith('.svg'));
  assert.ok(files.length > 0);
  for (const f of files) assert.deepEqual(svgProblems(readFileSync(join(folder, f), 'utf8')), [], f);
  assert.deepEqual(svgProblems(readFileSync(join(ROOT, 'static', 'favicon.svg'), 'utf8')), []);
});

// ------------------------------------------------------------------ browser code and repository
const ignore = new Set(['node_modules', 'dist', '.git', 'coverage']);
const walk = dir =>
  readdirSync(dir).flatMap(name =>
    ignore.has(name) ? [] : statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]
  );

test('browser code: no innerHTML, eval, document.write or script loading outside the consent', () => {
  const folder = join(ROOT, 'src', 'js');
  const forbidden = [
    /\.innerHTML\b/,
    /\.outerHTML\b/,
    /insertAdjacentHTML/,
    /document\.write/,
    /\beval\s*\(/,
    /new\s+Function\b/,
    /setTimeout\s*\(\s*['"`]/,
    /setInterval\s*\(\s*['"`]/,
    /\.setAttribute\(\s*['"]on/,
    /location\s*(?:\.href)?\s*=\s*[^=]/,
    /location\.(?:assign|replace)\(/,
    /window\.open\(/,
    /createContextualFragment|DOMParser|srcdoc/,
    /postMessage/,
  ];
  for (const name of readdirSync(folder)) {
    const code = readFileSync(join(folder, name), 'utf8')
      .replace(/(?<!:)\/\/.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    for (const re of forbidden) assert.ok(!re.test(code), `${name} uses ${re}`);
    const urls = [...code.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]);
    if (name !== 'privacy.mjs') assert.deepEqual(urls, [], `${name} cannot mention an external address`);
    else
      for (const url of urls)
        assert.ok(
          /^https:\/\/(www\.googletagmanager\.com\/gtag\/js|pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js)/.test(
            url
          ),
          url
        );
  }
  const privacy = readFileSync(join(folder, 'privacy.mjs'), 'utf8');
  assert.equal(
    (privacy.match(/loadScript\(/g) || []).length,
    3,
    'loadScript: the definition and the two calls, both inside applyConsent'
  );
  assert.ok(
    privacy.indexOf("gtag('consent', 'default'") < privacy.indexOf('loadScript(`https://www.googletagmanager.com'),
    'the denied default comes before any Google script'
  );
});

test('repository: no secret, personal e-mail or machine path; minimal dependencies', () => {
  const suspicious = [
    new RegExp('/U' + 'sers/'),
    new RegExp('/ho' + 'me/[a-z]'),
    new RegExp('[A-Za-z0-9._-]+@(g' + 'mail|hot' + 'mail|out' + 'look|ya' + 'hoo)\\.'),
    new RegExp('-----BEGIN [A-Z ]*PRIV' + 'ATE KEY'),
    new RegExp('gh[pousr]_[A-Za-z0-9]{30,}'),
    new RegExp('AK' + 'IA[0-9A-Z]{16}'),
    new RegExp('(?:api[_-]?key|secret|passw(?:or)?d|token)\\s*[:=]\\s*[\'"][A-Za-z0-9/+_-]{16,}[\'"]', 'i'),
  ];
  for (const file of walk(ROOT)) {
    if (/\.(png|ico)$/.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    for (const re of suspicious) assert.ok(!re.test(text), `${file.slice(ROOT.length)} matches ${re}`);
  }
  assert.ok(!existsSync(join(ROOT, '.env')));
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pkg.dependencies || {}), [], 'the site has no runtime dependency');
  assert.deepEqual(Object.keys(pkg.devDependencies || {}), [
    '@eslint/js',
    'c8',
    'eslint',
    'eslint-config-prettier',
    'globals',
    'husky',
    'jsdom',
    'lint-staged',
    'prettier',
    'puppeteer-core',
  ]);
  assert.ok(existsSync(join(ROOT, 'package-lock.json')), 'lockfile present');
  const ignored = readFileSync(join(ROOT, '.gitignore'), 'utf8');
  assert.ok(ignored.includes('node_modules') && ignored.includes('dist') && ignored.includes('.env'));
});

test('GitHub Actions: minimal permissions, actions pinned by commit, no dangerous trigger; weekly dependabot', () => {
  const workflow = readFileSync(join(ROOT, '.github', 'workflows', 'deploy.yml'), 'utf8');
  assert.ok(!/pull_request_target|workflow_run|issue_comment/.test(workflow));
  assert.ok(/^permissions:\n {2}contents: read\n/m.test(workflow), 'workflow default: read only');
  assert.equal((workflow.match(/pages: write/g) || []).length, 1, 'pages: write only in the deploy job');
  assert.equal((workflow.match(/id-token: write/g) || []).length, 1, 'id-token: write only in the deploy job');
  assert.ok(
    workflow.indexOf('pages: write') > workflow.indexOf('  deploy:'),
    'the write permission is in the deploy job'
  );
  const uses = [...workflow.matchAll(/uses:\s*(\S+)/g)].map(m => m[1]);
  assert.ok(uses.length >= 5);
  for (const use of uses)
    assert.match(use, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${use}: use an official action pinned by commit`);
  assert.ok(!/\$\{\{\s*(github\.event|github\.head_ref|inputs)\b/.test(workflow), 'no untrusted input interpolated');
  assert.ok(workflow.includes('npm ci') && workflow.includes('npm audit'));
  const bot = readFileSync(join(ROOT, '.github', 'dependabot.yml'), 'utf8');
  assert.ok(bot.includes('package-ecosystem: npm') && bot.includes('package-ecosystem: github-actions'));
  assert.equal((bot.match(/interval: weekly/g) || []).length, 2);
});

test('validateConfig: an unknown field only warns; a malformed affiliate is refused; a broken URL does not pass', () => {
  const { errors, warnings } = validateConfig({
    ...c.config,
    invented: 1,
    affiliates: {
      a: null,
      b: { label: 'B', url: 'https://exemplo.com.br/', description: 'x'.repeat(201) },
      c: { label: 'C', url: 'https://exemplo.com.br/', description: 5 },
      d: { label: 'D', url: 'https://exemplo.com.br/', description: 'ok' },
    },
  });
  assert.ok(warnings.some(a => a.includes('unknown field "invented"')));
  assert.equal(errors.length, 3);
  assert.match(errors[0], /affiliate "a" must be an object/);
  for (const i of [1, 2]) assert.match(errors[i], /"description" must be a text of up to 200/);
  assert.equal(isHttpsUrl('https://['), false);
  assert.ok(securityTxt({ contactEmail: 'contato@exemplo.com.br' }).includes('Canonical: /.well-known/security.txt'));
});

test('SVG: an attribute with single quotes and a loose declaration are converted; a self-closing tag stays closed', () => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg'><g style="fill:#fff; loose ;stroke:#000"><path style='fill:red' d='M0 0'/></g></svg>`;
  assert.equal(
    cleanSvg(svg),
    `<svg xmlns='http://www.w3.org/2000/svg'><g fill="#fff" stroke="#000"><path d="M0 0" fill="red"/></g></svg>`
  );
  assert.ok(svgProblems(svg).includes('style attribute'));
});

test('every GitHub Actions workflow: read only by default, pinned actions, time limit and no stored credential', () => {
  const folder = join(ROOT, '.github', 'workflows');
  const workflows = readdirSync(folder);
  assert.ok(workflows.includes('ci.yml') && workflows.includes('deploy.yml'));
  for (const name of workflows) {
    const workflow = readFileSync(join(folder, name), 'utf8');
    assert.match(workflow, /^permissions:\n {2}contents: read\n/m, name);
    assert.ok(!/pull_request_target|workflow_run/.test(workflow), name);
    for (const [, use] of workflow.matchAll(/uses:\s*(\S+)/g))
      assert.match(use, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${name}: ${use}`);
    const countOf = snippet => workflow.split(snippet).length - 1;
    assert.equal(countOf('timeout-minutes:'), countOf('runs-on:'), `${name}: every job has a time limit`);
    assert.equal(countOf('persist-credentials: false'), countOf('actions/checkout@'), name);
  }
});
