// Testes de segurança e de privacidade: entradas maliciosas (localStorage, URL, conteúdo
// importado, SVG de terceiros, configuração), Content-Security-Policy, consentimento e
// higiene do repositório.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import * as nucleo from '../src/js/nucleo.mjs';
import * as dadosExternos from '../src/js/dados-externos.mjs';
import { inline, renderizarBlocos, blocos, esc } from '../scripts/lib/markdown.mjs';
import { limparSvg, problemasDoSvg, erroDeEstrutura } from '../scripts/lib/svg.mjs';
import {
  validarConfig,
  cspMeta,
  cspCabecalho,
  diretivasCsp,
  arquivoHeaders,
  securityTxt,
  urlHttps,
} from '../scripts/lib/seguranca.mjs';
import { validarBanco, validarGuias } from '../scripts/lib/validacao.mjs';
import { carregarConteudo, RAIZ } from '../scripts/lib/conteudo.mjs';
import { criarSite } from '../scripts/lib/layout.mjs';
import { gerarPaginas, pagina404 } from '../scripts/lib/paginas.mjs';
import { lerHeaders } from '../scripts/servir.mjs';

const n = { ...nucleo, ...dadosExternos };

const XSS = [
  '<img src=x onerror=alert(1)>',
  '"><script>alert(1)</script>',
  "';alert(1);//",
  '</script><script>alert(1)</script>',
  'javascript:alert(1)',
  '<svg/onload=alert(1)>',
];
const c = carregarConteudo();
const CONFIG_LIGADA = {
  ...c.config,
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
  emailContato: 'contato@exemplo.com.br',
  pixChave: 'chave-de-teste',
  afiliados: { livro: { rotulo: 'Livro', url: 'https://exemplo.com.br/livro' } },
};
const paginasDe = (config, conteudo = c) => {
  const site = criarSite(config, 'teste', c.prova.conferidoEm);
  const { paginas } = gerarPaginas({ ...conteudo, config }, site);
  return new Map([
    ...paginas.map(p => [p.caminho, site.pagina(p)]),
    ['/404.html', site.pagina(pagina404(site, config))],
  ]);
};
const padrao = paginasDe(c.config);
const ligado = paginasDe(CONFIG_LIGADA);

// ------------------------------------------------------------------ localStorage
test('normalizarEstado: descarta __proto__, chaves com HTML e valores fora do formato', () => {
  const bruto = JSON.parse(`{"v":1,
    "q":{"__proto__":{"r":1,"a":1,"poluido":true},"constructor":{"r":1,"a":1},"<img src=x onerror=alert(1)>":{"r":1,"a":1},"sin-001":{"r":"9","a":-5,"u":"x"},"sin-002":{"r":3,"a":99,"u":1e400},"sin-003":null,"sin-004":{"r":2,"a":1,"u":1700000000000}},
    "erradas":{"__proto__":{"s":0,"d":0,"e":1},"sin-002":{"s":99,"d":-1,"e":-1},"javascript:alert(1)":{"s":0,"d":0,"e":1},"sin-005":"x"},
    "simulados":[{"t":"<script>","acertos":1e9,"total":30,"aprovado":"sim","seg":-4,"porModulo":{"__proto__":{"acertos":1,"total":1},"<b>":{"acertos":1,"total":1},"sinalizacao":{"acertos":99,"total":6}}},"lixo",{"total":0},{"t":1700000000000,"acertos":25,"total":30,"aprovado":true,"seg":1800,"porModulo":{}}],
    "placas":{"r":-1,"a":"x"}}`);
  const e = n.normalizarEstado(bruto);
  assert.equal({}.poluido, undefined, 'o protótipo global não foi alterado');
  assert.equal(Object.getPrototypeOf(e.q), Object.prototype);
  assert.deepEqual(Object.keys(e.q).sort(), ['sin-002', 'sin-004']);
  assert.deepEqual(e.q['sin-002'], { r: 3, a: 3, u: 0 }, 'acertos nunca passam das respostas; data impossível vira 0');
  assert.deepEqual(Object.keys(e.erradas), ['sin-002']);
  assert.deepEqual(e.erradas['sin-002'], { s: 0, d: 0, e: 1 });
  assert.equal(e.simulados.length, 2);
  assert.deepEqual(e.simulados[0], {
    t: 0,
    acertos: 0,
    total: 30,
    aprovado: false,
    seg: 0,
    porModulo: { sinalizacao: { acertos: 0, total: 6 } },
  });
  assert.equal(e.simulados[1].acertos, 25);
  assert.deepEqual(e.placas, { r: 0, a: 0 });
  // Nenhum texto malicioso sobrevive em nenhum lugar do estado.
  assert.ok(!/[<>]|javascript|__proto__|constructor/.test(JSON.stringify(e)));
});

test('normalizarEstado: limita o volume e aceita só a versão conhecida', () => {
  const q = Object.fromEntries(
    Array.from({ length: 20000 }, (_, i) => [`abc-${String(i).padStart(5, '0')}`, { r: 1, a: 1, u: 1 }])
  );
  const e = n.normalizarEstado({
    v: 1,
    q,
    simulados: Array.from({ length: 5000 }, () => ({
      t: 1,
      acertos: 1,
      total: 30,
      aprovado: true,
      seg: 1,
      porModulo: {},
    })),
  });
  assert.ok(Object.keys(e.q).length <= 5000);
  assert.ok(e.simulados.length <= n.MAX_HISTORICO);
  for (const lixo of [null, undefined, 0, 'x', [], [1], { v: 2 }, { v: '1' }, XSS[0]])
    assert.deepEqual(n.normalizarEstado(lixo), n.estadoInicial());
});

test('registrarResposta ignora id fora do formato (não grava chave arbitrária no estado)', () => {
  for (const id of ['__proto__', 'constructor', XSS[0], '', null, 'sin-1', 'SIN-001']) {
    const e = n.registrarResposta(n.estadoInicial(), id, false, 1);
    assert.deepEqual(e, n.estadoInicial(), String(id));
  }
  assert.equal({}.r, undefined);
});

test('normalizarSimulado: só aceita simulado coerente com o banco', () => {
  const banco = new Map([
    ['sin-001', 4],
    ['sin-002', 4],
    ['inf-001', 4],
  ]);
  const agora = 1_800_000_000_000;
  const bom = {
    ids: ['sin-001', 'inf-001'],
    ordens: { 'sin-001': [3, 1, 0, 2], 'inf-001': [0, 1, 2, 3] },
    respostas: { 'sin-001': 2 },
    inicio: agora - 60000,
    fim: agora + 3540000,
    limite: 3600,
    atual: 1,
  };
  assert.deepEqual(n.normalizarSimulado(bom, banco, agora), bom);
  const ruim = mudanca => n.normalizarSimulado({ ...bom, ...mudanca }, banco, agora);
  assert.equal(ruim({ ids: ['sin-001', 'xxx-999'] }), null, 'id que não existe no banco');
  assert.equal(ruim({ ids: ['sin-001', 'sin-001'] }), null, 'id repetido');
  assert.equal(ruim({ ids: [XSS[0]] }), null);
  assert.equal(ruim({ ids: ['__proto__'] }), null);
  assert.equal(ruim({ ids: [] }), null);
  assert.equal(ruim({ ids: 'sin-001' }), null);
  assert.equal(ruim({ ids: Array.from({ length: 5000 }, () => 'sin-001') }), null);
  assert.equal(ruim({ fim: agora - 1 }), null, 'tempo esgotado');
  assert.equal(ruim({ fim: agora + 9e12 }), null, 'prazo maior que o limite: relógio adulterado');
  assert.equal(ruim({ fim: agora + 3600001 }), null, 'um milissegundo além do limite já não vale');
  assert.ok(ruim({ fim: agora + 3600000 }), 'exatamente no limite vale');
  assert.equal(ruim({ fim: '9999999999999' }), null);
  assert.equal(ruim({ limite: 1e9 }), null);
  for (const lixo of [null, 'x', [], 42]) assert.equal(n.normalizarSimulado(lixo, banco, agora), null);
  // Partes inválidas são corrigidas, não usadas como vieram.
  const s = ruim({
    ordens: JSON.parse('{"__proto__":[0,1,2,3],"sin-001":[0,0,0,0],"inf-001":"<b>"}'),
    respostas: JSON.parse('{"__proto__":1,"sin-001":7,"inf-001":"1","sin-002":1,"<img>":0}'),
    atual: 99,
    inicio: 'x',
  });
  assert.deepEqual(s.ordens, { 'sin-001': [0, 1, 2, 3], 'inf-001': [0, 1, 2, 3] });
  assert.deepEqual(s.respostas, { 'inf-001': 1 });
  assert.equal(s.atual, 0);
  assert.equal(s.inicio, s.fim - 3600000);
  assert.equal({}.ids, undefined);
});

test('normalizarQuestaoDoDia e inteiroEntre recusam o que não é exatamente o esperado', () => {
  assert.deepEqual(n.normalizarQuestaoDoDia({ data: '2026-12-30', id: 'sin-001', marcada: 2 }), {
    data: '2026-12-30',
    id: 'sin-001',
    marcada: 2,
  });
  for (const lixo of [
    null,
    'x',
    { data: XSS[0], id: 'sin-001', marcada: 1 },
    { data: '2026-12-30', id: XSS[0], marcada: 1 },
    { data: '2026-12-30', id: 'sin-001', marcada: 'x' },
    { data: '2026-12-30', id: 'sin-001', marcada: 1.5 },
    { data: '2026-12-30', id: 'sin-001', marcada: -1 },
  ]) {
    assert.equal(n.normalizarQuestaoDoDia(lixo), null);
  }
  assert.equal(n.inteiroEntre('10', 0, 500, 7), 10);
  assert.equal(n.inteiroEntre(' 20 ', 0, 500, 7), 20);
  for (const lixo of [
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
    assert.equal(n.inteiroEntre(lixo, 0, 500, 7), 7, String(lixo));
});

// ------------------------------------------------------------------ URLs e atributos
test('urlInternaSegura: só endereço interno do site; javascript:, data:, // e afins são recusados', () => {
  const base = '/carteira-na-mao';
  for (const ok of [
    '/carteira-na-mao/',
    '/carteira-na-mao/questoes/sin-001/',
    '/carteira-na-mao/treino/?m=sinalizacao&n=10',
    '/carteira-na-mao/assets/placas/r-1.svg',
  ])
    assert.equal(n.urlInternaSegura(ok, base), true, ok);
  assert.equal(n.urlInternaSegura('/simulado/', ''), true);
  const ruins = [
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
  for (const ruim of ruins) assert.equal(n.urlInternaSegura(ruim, base), false, String(ruim));
  assert.equal(n.urlInternaSegura('//evil.example', ''), false);
  assert.equal(n.urlInternaSegura('/\\evil.example', ''), false);
});

test('atributoSeguro: lista fechada de atributos; nada de eventos, style, srcdoc ou formaction', () => {
  const base = '/carteira-na-mao';
  for (const nome of [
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
    assert.equal(n.atributoSeguro(nome, 'alert(1)', base), false, nome);
  assert.equal(n.atributoSeguro('href', 'javascript:alert(1)', base), false);
  assert.equal(n.atributoSeguro('src', 'https://evil.example/x.js', base), false);
  assert.equal(n.atributoSeguro('HREF', 'javascript:alert(1)', base), false);
  assert.equal(n.atributoSeguro('href', '/carteira-na-mao/treino/', base), true);
  for (const nome of ['id', 'type', 'aria-label', 'aria-pressed', 'tabindex', 'alt', 'role'])
    assert.equal(n.atributoSeguro(nome, XSS[0], base), true, `${nome} é texto inerte`);
});

// ------------------------------------------------------------------ consentimento
test('consentimento: sem escolha explícita e válida, tudo negado', () => {
  const agora = 1_800_000_000_000;
  assert.deepEqual(n.sinaisDeConsentimento(null), {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  assert.deepEqual(
    n.sinaisDeConsentimento({ ads: 'true', ga: 1 }),
    n.sinaisDeConsentimento(null),
    'só o booleano true concede'
  );
  assert.deepEqual(n.sinaisDeConsentimento({ ads: true, ga: false }), {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'denied',
  });
  assert.deepEqual(n.sinaisDeConsentimento({ ads: false, ga: true }).analytics_storage, 'granted');
  assert.deepEqual(n.normalizarConsentimento({ v: 1, ads: true, ga: false, em: agora - 1000 }, agora), {
    v: 1,
    ads: true,
    ga: false,
    em: agora - 1000,
  });
  const invalidos = [
    'sim',
    'nao',
    true,
    1,
    null,
    [],
    { v: 1, ads: 'true', ga: 'true', em: agora },
    { v: 1, ads: 1, ga: 0, em: agora },
    { v: 2, ads: true, ga: true, em: agora },
    { v: 1, ads: true, em: agora },
    { v: 1, ads: true, ga: true },
    { v: 1, ads: true, ga: true, em: 'ontem' },
    { v: 1, ads: true, ga: true, em: agora + 10 * n.DIA_MS },
    { v: 1, ads: true, ga: true, em: agora - 366 * n.DIA_MS },
  ];
  for (const lixo of invalidos) assert.equal(n.normalizarConsentimento(lixo, agora), null, JSON.stringify(lixo));
});

test('página com AdSense e GA4: nenhum script do Google no HTML, caixas desmarcadas, recusar tão fácil quanto aceitar', () => {
  for (const [caminho, html] of ligado) {
    assert.ok(!/<script[^>]+src="https?:/.test(html), `${caminho}: script externo no HTML`);
    assert.ok(
      !/googletagmanager|googlesyndication\.com\/pagead\/js/.test(
        html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')
      ),
      `${caminho}: endereço de script do Google fora da CSP`
    );
    assert.ok(!/<input[^>]*\schecked/.test(html), `${caminho}: caixa pré-marcada`);
    const aviso = /<div class="consentimento"[\s\S]*?<\/div><\/div>/.exec(html)?.[0] || '';
    assert.ok(aviso.includes(' hidden '), `${caminho}: o aviso nasce escondido e só o JavaScript mostra`);
    assert.ok(aviso.includes('<button type="button" class="botao" data-consentir="tudo">Aceitar tudo</button>'));
    assert.ok(
      aviso.includes('<button type="button" class="botao" data-consentir="nada">Recusar tudo</button>'),
      'recusar tem o mesmo destaque de aceitar'
    );
    assert.ok(aviso.includes('id="consentir-ads"') && aviso.includes('id="consentir-ga"'), 'opções separadas');
    assert.ok(
      html.includes('/privacidade/#preferencias">Preferências de privacidade</a>'),
      `${caminho}: link permanente no rodapé`
    );
  }
  const politica = ligado.get('/privacidade/');
  assert.ok(politica.includes('data-abrir-preferencias') && politica.includes('id="preferencias"'));
});

test('política de privacidade cobre os itens da LGPD, com e sem terceiros', () => {
  for (const html of [padrao.get('/privacidade/'), ligado.get('/privacidade/')]) {
    for (const trecho of [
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
      'data-apagar-dados',
      'Crianças e adolescentes',
      'GitHub Pages',
      'Estados Unidos',
      'id="preferencias"',
    ]) {
      assert.ok(html.includes(trecho), `falta "${trecho}"`);
    }
  }
  assert.ok(padrao.get('/privacidade/').includes('não usa cookies'));
  assert.ok(padrao.get('/privacidade/').includes('ainda não foi publicado'), 'sem e-mail, a política avisa');
  assert.ok(!padrao.get('/privacidade/').includes('Google AdSense'));
  const comTerceiros = ligado.get('/privacidade/');
  assert.ok(
    comTerceiros.includes('Google AdSense') &&
      comTerceiros.includes('Google Analytics 4') &&
      comTerceiros.includes('art. 7º, I') &&
      comTerceiros.includes('mailto:contato@exemplo.com.br')
  );
});

// ------------------------------------------------------------------ CSP e cabeçalhos
test('CSP padrão: só o próprio site, sem unsafe-inline, sem unsafe-eval, sem domínio de terceiros', () => {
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
    assert.ok(csp.split('; ').includes(d), `falta ${d}`);
  assert.ok(!/unsafe-inline|unsafe-eval|https?:|data:|\*/.test(csp), csp);
  assert.ok(!csp.includes('frame-ancestors'), 'frame-ancestors não funciona em <meta>');
  assert.ok(cspCabecalho(c.config).endsWith("frame-ancestors 'none'"));
});

test('CSP com AdSense/GA4: domínios do Google entram só com o serviço configurado, e script nunca ganha unsafe-inline/eval', () => {
  const soGa = diretivasCsp({ ga4Id: 'G-TESTE12345' });
  assert.ok(soGa['script-src'].includes('https://*.googletagmanager.com'));
  assert.ok(!soGa['script-src'].some(x => x.includes('googlesyndication')));
  assert.deepEqual(soGa['style-src'], ["'self'"]);
  assert.deepEqual(soGa['frame-src'], ["'none'"]);
  const soAds = diretivasCsp({ adsenseClient: 'ca-pub-0000000000000000' });
  assert.ok(soAds['script-src'].includes('https://pagead2.googlesyndication.com'));
  assert.ok(!soAds['script-src'].some(x => x.includes('googletagmanager')));
  for (const config of [{}, { ga4Id: 'G-TESTE12345' }, { adsenseClient: 'ca-pub-0000000000000000' }, CONFIG_LIGADA]) {
    const d = diretivasCsp(config);
    assert.ok(!d['script-src'].some(x => /unsafe|\*$|^https:$|^data:|^blob:/.test(x)), JSON.stringify(d['script-src']));
    assert.deepEqual(d['object-src'], ["'none'"]);
    assert.deepEqual(d['base-uri'], ["'self'"]);
  }
  // Identificador fora do formato não abre a CSP nem vira atributo na página.
  for (const ruim of ['ca-pub-1"><script>alert(1)</script>', 'ca-pub-12', "G-X'; alert(1)", 'UA-123', '<img>']) {
    assert.equal(cspMeta({ adsenseClient: ruim, ga4Id: ruim }), cspMeta({}), ruim);
    const site = criarSite({ ...c.config, adsenseClient: ruim, ga4Id: ruim }, 'teste', '2026-12-30');
    assert.equal(site.temAds || site.temGa, false);
  }
});

test('todas as páginas: CSP por <meta> antes de qualquer recurso, referrer, e nada embutido que a CSP teria de liberar', () => {
  for (const [conjunto, config] of [
    [padrao, c.config],
    [ligado, CONFIG_LIGADA],
  ]) {
    const csp = cspMeta(config);
    for (const [caminho, html] of conjunto) {
      const posCsp = html.indexOf('<meta http-equiv="Content-Security-Policy"');
      assert.ok(
        posCsp > 0 && html.includes(`<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">`),
        `${caminho}: sem a CSP esperada`
      );
      for (const recurso of ['<link ', '<script', '<img', '<style']) {
        const pos = html.indexOf(recurso);
        assert.ok(pos === -1 || pos > posCsp, `${caminho}: ${recurso} antes da CSP`);
      }
      assert.ok(
        html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'),
        `${caminho}: sem referrer`
      );
      for (const m of html.matchAll(/<script\b([^>]*)>/g)) {
        assert.ok(
          /type="application\/(ld\+)?json"/.test(m[1]) || /type="module" src="\/[^"]+"/.test(m[1]),
          `${caminho}: script embutido executável (${m[0]})`
        );
      }
      assert.ok(!/<style[\s>]/.test(html), `${caminho}: <style> embutido`);
      assert.ok(!/<[a-z][^>]*\sstyle="/i.test(html), `${caminho}: atributo style`);
      assert.ok(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), `${caminho}: atributo de evento`);
      assert.ok(
        !/(?:href|src|action)="\s*(?:javascript|data|vbscript):/i.test(html),
        `${caminho}: esquema perigoso em link`
      );
      assert.ok(!/<(?:iframe|object|embed|base|form)\b/i.test(html), `${caminho}: elemento não esperado`);
      for (const m of html.matchAll(/<(?:link|img|script|source|video|audio)\b[^>]*\s(?:href|src)="(https?:[^"]+)"/g)) {
        assert.ok(/<link rel="canonical"/.test(m[0]), `${caminho}: recurso de outro domínio (${m[1]})`);
      }
    }
  }
});

test('todo link externo usa https e rel="noopener noreferrer"', () => {
  let externos = 0;
  for (const conjunto of [padrao, ligado]) {
    for (const [caminho, html] of conjunto) {
      for (const m of html.matchAll(/<a\b([^>]*)>/g)) {
        const href = /\shref="([^"]*)"/.exec(m[1])?.[1] ?? '';
        if (href.startsWith('/') || href.startsWith('#') || href.startsWith('mailto:')) continue;
        externos++;
        assert.ok(href.startsWith('https://'), `${caminho}: link que não é https (${href})`);
        const rel = /\srel="([^"]*)"/.exec(m[1])?.[1] ?? '';
        assert.ok(
          rel.includes('noopener') && rel.includes('noreferrer'),
          `${caminho}: link externo sem noopener noreferrer (${href})`
        );
      }
    }
  }
  assert.ok(externos > 100);
});

test('arquivo _headers e security.txt', () => {
  const texto = arquivoHeaders(c.config);
  const h = lerHeaders(texto);
  assert.equal(h['Content-Security-Policy'], cspCabecalho(c.config));
  assert.equal(h['X-Content-Type-Options'], 'nosniff');
  assert.equal(h['X-Frame-Options'], 'DENY');
  assert.equal(h['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.ok(h['Permissions-Policy'].includes('camera=()') && h['Permissions-Policy'].includes('geolocation=()'));
  assert.ok(texto.includes('Strict-Transport-Security: max-age=31536000'));
  assert.equal(securityTxt(c.config), null, 'sem e-mail não há security.txt');
  const agora = new Date('2026-12-30T12:00:00Z');
  const sec = securityTxt(CONFIG_LIGADA, agora);
  assert.ok(sec.startsWith('Contact: mailto:contato@exemplo.com.br\n'));
  assert.ok(sec.includes('Expires: 2027-12-30T12:00:00Z'));
  assert.equal(
    securityTxt({ ...CONFIG_LIGADA, emailContato: 'a@b\nContact: https://evil.example' }, agora),
    null,
    'e-mail com quebra de linha não vira cabeçalho'
  );
});

// ------------------------------------------------------------------ configuração
test('validarConfig: a configuração padrão passa, com aviso de e-mail vazio', () => {
  const r = validarConfig(c.config);
  assert.deepEqual(r.erros, []);
  assert.ok(r.avisos.some(a => a.includes('emailContato')));
  assert.deepEqual(validarConfig(CONFIG_LIGADA), { erros: [], avisos: [] });
});

test('validarConfig: recusa valores que virariam código, link perigoso ou CSP aberta', () => {
  const erro = (mudanca, trecho) => {
    const r = validarConfig({ ...CONFIG_LIGADA, ...mudanca });
    assert.ok(
      r.erros.some(e => e.includes(trecho)),
      `${JSON.stringify(mudanca)} deveria dar erro com "${trecho}": ${JSON.stringify(r.erros)}`
    );
  };
  erro({ afiliados: { x: { rotulo: 'X', url: 'javascript:alert(1)' } } }, 'https://');
  erro({ afiliados: { x: { rotulo: 'X', url: 'data:text/html,<script>alert(1)</script>' } } }, 'https://');
  erro({ afiliados: { x: { rotulo: 'X', url: 'http://exemplo.com.br' } } }, 'https://');
  erro({ afiliados: { x: { rotulo: 'X', url: 'https://exemplo.com.br/"onmouseover="alert(1)' } } }, 'https://');
  erro({ afiliados: { x: { rotulo: '', url: 'https://exemplo.com.br' } } }, 'rotulo');
  erro({ afiliados: [] }, 'afiliados');
  erro({ adsenseClient: 'ca-pub-1"><script>alert(1)</script>' }, 'adsenseClient');
  erro({ ga4Id: "G-X';alert(1)//" }, 'ga4Id');
  erro({ ga4Id: 'UA-12345-1' }, 'ga4Id');
  erro({ baseUrl: 'http://exemplo.com.br' }, 'baseUrl');
  erro({ baseUrl: 'javascript:alert(1)' }, 'baseUrl');
  erro({ baseUrl: 'https://exemplo.com.br/' }, 'baseUrl');
  erro({ basePath: '/carteira-na-mao/' }, 'basePath');
  erro({ basePath: '//evil.example' }, 'basePath');
  erro({ basePath: '/outro' }, 'basePath');
  erro({ emailContato: 'nao-e-email' }, 'emailContato');
  erro({ emailContato: 'a@b.c\nBcc: x@y.z' }, 'emailContato');
  erro({ emailContato: '' }, 'é obrigatório preencher "emailContato"');
  erro({ emailContato: '', ga4Id: '' }, 'é obrigatório preencher "emailContato"');
  erro({ emailContato: '', adsenseClient: '' }, 'é obrigatório preencher "emailContato"');
  erro({ pixChave: '<script>alert(1)</script>' }, 'pixChave');
  erro({ nome: '<b>x</b>' }, 'nome');
  erro({ nome: 42 }, 'nome');
  assert.ok(validarConfig(null).erros.length > 0);
  assert.equal(urlHttps('https://user:senha@exemplo.com.br/'), false);
  assert.equal(urlHttps('https://exemplo.com.br/caminho?a=1'), true);
});

// ------------------------------------------------------------------ conteúdo importado
test('markdown dos guias: HTML é escapado e só entram links https ou internos', () => {
  for (const payload of XSS) {
    const html = renderizarBlocos(
      blocos(`Texto ${payload} fim.\n\n## Título ${payload}\n\n- item ${payload}`),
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
    'relativo/sem/barra',
  ]) {
    assert.ok(!inline(`[clique](${url})`, link).includes('<a '), `${url} não pode virar link`);
  }
  assert.equal(
    inline('[ok](https://www.gov.br/x)', link),
    '<a href="https://www.gov.br/x" rel="noopener noreferrer external">ok</a>'
  );
  assert.equal(inline('[ok](/simulado/)', link), '<a href="/base/simulado/">ok</a>');
  const escapado = inline('[<img src=x onerror=alert(1)>](https://exemplo.com.br/"onmouseover="alert(1))', link);
  assert.ok(!/<img/.test(escapado) && !/<a[^>]*\sonmouseover=/.test(escapado), escapado);
  const guia = corpo =>
    `---\ntitulo: T\ndescricao: ${'d'.repeat(100)}\nresumo: R\natualizado: 2026-12-30\nordem: 1\n---\n${corpo}\n\n## Perguntas frequentes\n### P?\nR.\n\n## Fontes\n- [F](https://www.gov.br/)\n`;
  assert.deepEqual(validarGuias([{ slug: 'g', texto: guia('Texto.') }]).erros, []);
  assert.ok(
    validarGuias([{ slug: 'g', texto: guia('[x](javascript:alert(1))') }]).erros.some(e =>
      e.includes('link não permitido')
    )
  );
  assert.ok(
    validarGuias([{ slug: 'g', texto: guia('[x](http://exemplo.com.br)') }]).erros.some(e =>
      e.includes('link não permitido')
    )
  );
  assert.ok(
    validarGuias([{ slug: 'g', texto: guia('<script>alert(1)</script>') }]).erros.some(e => e.includes('HTML'))
  );
});

test('validador do banco recusa questão com HTML, script ou caractere invisível', () => {
  const modulos = [{ id: 'teste', prefixo: 'tes', nome: 'Teste', temas: [{ id: 't', nome: 'T' }] }];
  const prova = { questoes: 1, acertos: 1, alternativas: 4, distribuicao: { teste: 1 } };
  const q = extra => ({
    id: 'tes-001',
    modulo: 'teste',
    tema: 't',
    enunciado: 'Qual é a resposta correta desta questão?',
    alternativas: ['Primeira opção.', 'Segunda opção.', 'Terceira opção.', 'Quarta opção.'],
    correta: 0,
    explicacao: 'Explicação comprida o bastante para passar na regra de tamanho mínimo do validador.',
    base: 'CTB, art. 1º',
    placa: null,
    dificuldade: 1,
    ...extra,
  });
  const erros = extra =>
    validarBanco({
      bancos: [{ arquivo: 'teste.json', questoes: [q(extra)] }],
      modulos,
      prova,
      codigosPlacas: new Set(),
    }).erros;
  assert.deepEqual(erros({}), []);
  for (const payload of XSS.filter(p => /[<]|javascript:/.test(p))) {
    assert.ok(
      erros({ enunciado: `Qual é a resposta ${payload} correta?` }).some(e => e.includes('não use HTML')),
      payload
    );
    assert.ok(
      erros({ explicacao: `${'x'.repeat(70)} ${payload}` }).some(e => e.includes('não use HTML')),
      payload
    );
    assert.ok(
      erros({ alternativas: ['Primeira opção.', `Segunda ${payload}`, 'Terceira opção.', 'Quarta opção.'] }).some(e =>
        e.includes('não use HTML')
      ),
      payload
    );
    assert.ok(
      erros({ base: `CTB, art. 1º ${payload}` }).some(e => e.includes('não use HTML')),
      payload
    );
  }
  assert.ok(
    erros({ enunciado: 'Qual é a resposta\u202e correta desta questão?' }).some(e =>
      e.includes('caractere de controle')
    )
  );
  assert.ok(erros({ explicacao: 'x'.repeat(5000) }).some(e => e.includes('máximo')));
  assert.ok(erros({ id: '__proto__' }).length > 0);
  assert.deepEqual(
    erros({ enunciado: 'A velocidade de 80 km/h é > 60 km/h e 40 < 60: qual vale na via arterial?' }),
    [],
    'os sinais < e > soltos continuam permitidos'
  );
});

test('mesmo que uma questão maliciosa chegasse ao build, as páginas a exibem como texto', () => {
  const ruim = {
    ...c.questoes[0],
    id: 'sin-999',
    enunciado: 'Pergunta <img src=x onerror=alert(1)> com "aspas" e </script><script>alert(2)</script>?',
    alternativas: ['<svg/onload=alert(3)>', '"><script>alert(4)</script>', 'javascript:alert(5)', "';alert(6);//"],
    explicacao: '</script><script>alert(7)</script> <b>negrito</b> e mais texto para completar.',
    base: 'CTB <i>art. 1º</i>',
  };
  const paginas = paginasDe(c.config, { ...c, questoes: [...c.questoes, ruim] });
  const html = paginas.get('/questoes/sin-999/');
  assert.ok(html, 'a página da questão foi gerada');
  assert.ok(!/<img src=x|<svg\/onload|<b>negrito|<i>art/.test(html), 'nenhuma tag do conteúdo chegou ao HTML');
  assert.equal(
    (html.match(/<script\b/g) || []).length,
    (padrao.get(`/questoes/${c.questoes[0].id}/`).match(/<script\b/g) || []).length,
    'o conteúdo não criou nenhum <script> a mais'
  );
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  for (const m of html.matchAll(/<script type="application\/(?:ld\+)?json"[^>]*>([\s\S]*?)<\/script>/g)) {
    assert.ok(!m[1].includes('<'), 'JSON embutido não contém "<" (não dá para fechar a tag script por dentro)');
    JSON.parse(m[1]);
  }
  const dados = JSON.parse(/<script type="application\/json" id="dados-questao">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(dados.q.enunciado, ruim.enunciado, 'o texto chega intacto ao JavaScript, que o exibe com textContent');
  // As outras páginas que listam a questão também escapam.
  for (const [caminho, outra] of paginas) assert.ok(!/<img src=x onerror|<svg\/onload/.test(outra), caminho);
});

// ------------------------------------------------------------------ SVG de terceiros
test('limparSvg recusa conteúdo ativo ou externo', () => {
  const ruins = [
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
    '<html><body>não é svg</body></html>',
    '',
    null,
    `<svg xmlns="http://www.w3.org/2000/svg">${'<rect/>'.repeat(80000)}</svg>`,
  ];
  for (const ruim of ruins)
    assert.throws(() => limparSvg(ruim), /não permitido|SVG ausente/, String(ruim).slice(0, 90));
});

test('limparSvg limpa metadados e troca estilo embutido por atributos', () => {
  const sujo =
    '<?xml version="1.0"?>\n<!-- comentário <script>alert(1)</script> -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 10 10"><metadata><x>y</x></metadata><path inkscape:label="a" fill="#000" style="fill:#ffd700;stroke:none;-inkscape-font-specification:x" d="M0 0h10"/><g id="g1"><use xlink:href="#g1"/></g></svg>';
  const limpo = limparSvg(sujo);
  assert.ok(!/<!--|DOCTYPE|metadata|inkscape|style=/.test(limpo), limpo);
  assert.ok(limpo.includes('<path fill="#ffd700" d="M0 0h10" stroke="none"/>'), limpo);
  assert.ok(limpo.includes('xlink:href="#g1"'), 'referência interna continua');
  assert.deepEqual(problemasDoSvg(limpo), []);
});

test('erroDeEstrutura acusa XML que o navegador não conseguiria desenhar', () => {
  assert.equal(erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><g><path d="M0 0"/></g></svg>'), '');
  assert.match(
    erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><g><path d="M0 0"/></svg>'),
    /fechamento inesperado/
  );
  assert.match(
    erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><g></g></sodipodi:namedview></svg>'),
    /prefixo|fechamento/
  );
  assert.match(erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><g>'), /não foi fechada/);
  assert.match(
    erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><use xlink:href="#a"/></svg>'),
    /prefixo "xlink:"/
  );
  assert.match(erroDeEstrutura('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0" < /></svg>'), /sobra/);
  // Arquivo de editor (Inkscape) com namedview que tem filhos: a limpeza tira o bloco inteiro.
  const inkscape =
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" sodipodi:docname="x.svg"><sodipodi:namedview id="base"><inkscape:grid type="xygrid" id="g1"/></sodipodi:namedview><path sodipodi:nodetypes="cc" inkscape:r_cx="true" d="M0 0h1"/></svg>';
  const limpo = limparSvg(inkscape);
  assert.equal(limpo, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1"/></svg>');
});

test('todas as placas publicadas (Commons e desenhadas por código) estão limpas', () => {
  const pasta = join(RAIZ, 'conteudo', 'placas', 'commons');
  const arquivos = readdirSync(pasta).filter(f => f.endsWith('.svg'));
  assert.ok(arquivos.length > 0);
  for (const f of arquivos) assert.deepEqual(problemasDoSvg(readFileSync(join(pasta, f), 'utf8')), [], f);
  assert.deepEqual(problemasDoSvg(readFileSync(join(RAIZ, 'static', 'favicon.svg'), 'utf8')), []);
});

// ------------------------------------------------------------------ código do navegador e repositório
const ignorar = new Set(['node_modules', 'dist', '.git', 'coverage']);
const andar = dir =>
  readdirSync(dir).flatMap(nome =>
    ignorar.has(nome) ? [] : statSync(join(dir, nome)).isDirectory() ? andar(join(dir, nome)) : [join(dir, nome)]
  );

test('código do navegador: sem innerHTML, eval, document.write nem carga de script fora do consentimento', () => {
  const pasta = join(RAIZ, 'src', 'js');
  const proibido = [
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
  for (const nome of readdirSync(pasta)) {
    const codigo = readFileSync(join(pasta, nome), 'utf8')
      .replace(/(?<!:)\/\/.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    for (const re of proibido) assert.ok(!re.test(codigo), `${nome} usa ${re}`);
    const urls = [...codigo.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]);
    if (nome !== 'privacidade.mjs') assert.deepEqual(urls, [], `${nome} não pode citar endereço externo`);
    else
      for (const url of urls)
        assert.ok(
          /^https:\/\/(www\.googletagmanager\.com\/gtag\/js|pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js)/.test(
            url
          ),
          url
        );
  }
  const privacidade = readFileSync(join(pasta, 'privacidade.mjs'), 'utf8');
  assert.equal(
    (privacidade.match(/carregarScript\(/g) || []).length,
    3,
    'carregarScript: a definição e as duas chamadas, ambas dentro de aplicarConsentimento'
  );
  assert.ok(
    privacidade.indexOf("gtag('consent', 'default'") <
      privacidade.indexOf('carregarScript(`https://www.googletagmanager.com'),
    'o padrão negado vem antes de qualquer script do Google'
  );
});

test('repositório: sem segredo, e-mail pessoal ou caminho da máquina; dependências mínimas', () => {
  const suspeitos = [
    new RegExp('/U' + 'sers/'),
    new RegExp('/ho' + 'me/[a-z]'),
    new RegExp('[A-Za-z0-9._-]+@(g' + 'mail|hot' + 'mail|out' + 'look|ya' + 'hoo)\\.'),
    new RegExp('-----BEGIN [A-Z ]*PRIV' + 'ATE KEY'),
    new RegExp('gh[pousr]_[A-Za-z0-9]{30,}'),
    new RegExp('AK' + 'IA[0-9A-Z]{16}'),
    new RegExp('(?:api[_-]?key|secret|passw(?:or)?d|token)\\s*[:=]\\s*[\'"][A-Za-z0-9/+_-]{16,}[\'"]', 'i'),
  ];
  for (const arquivo of andar(RAIZ)) {
    if (/\.(png|ico)$/.test(arquivo)) continue;
    const texto = readFileSync(arquivo, 'utf8');
    for (const re of suspeitos) assert.ok(!re.test(texto), `${arquivo.slice(RAIZ.length)} casa com ${re}`);
  }
  assert.ok(!existsSync(join(RAIZ, '.env')));
  const pacote = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pacote.dependencies || {}), [], 'o site não tem dependência de execução');
  assert.deepEqual(Object.keys(pacote.devDependencies || {}), [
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
  assert.ok(existsSync(join(RAIZ, 'package-lock.json')), 'lockfile presente');
  const ignorados = readFileSync(join(RAIZ, '.gitignore'), 'utf8');
  assert.ok(ignorados.includes('node_modules') && ignorados.includes('dist') && ignorados.includes('.env'));
});

test('GitHub Actions: permissões mínimas, actions fixadas por commit, sem gatilho perigoso; dependabot semanal', () => {
  const fluxo = readFileSync(join(RAIZ, '.github', 'workflows', 'deploy.yml'), 'utf8');
  assert.ok(!/pull_request_target|workflow_run|issue_comment/.test(fluxo));
  assert.ok(/^permissions:\n {2}contents: read\n/m.test(fluxo), 'padrão do fluxo: só leitura');
  assert.equal((fluxo.match(/pages: write/g) || []).length, 1, 'pages: write só no job de deploy');
  assert.equal((fluxo.match(/id-token: write/g) || []).length, 1, 'id-token: write só no job de deploy');
  assert.ok(fluxo.indexOf('pages: write') > fluxo.indexOf('  deploy:'), 'a permissão de escrita fica no job de deploy');
  const usos = [...fluxo.matchAll(/uses:\s*(\S+)/g)].map(m => m[1]);
  assert.ok(usos.length >= 5);
  for (const uso of usos)
    assert.match(uso, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${uso}: use action oficial fixada pelo commit`);
  assert.ok(
    !/\$\{\{\s*(github\.event|github\.head_ref|inputs)\b/.test(fluxo),
    'nada de entrada não confiável interpolada'
  );
  assert.ok(fluxo.includes('npm ci') && fluxo.includes('npm audit'));
  const bot = readFileSync(join(RAIZ, '.github', 'dependabot.yml'), 'utf8');
  assert.ok(bot.includes('package-ecosystem: npm') && bot.includes('package-ecosystem: github-actions'));
  assert.equal((bot.match(/interval: weekly/g) || []).length, 2);
});

test('validarConfig: campo desconhecido só avisa; afiliado malformado é recusado; URL quebrada não passa', () => {
  const { erros, avisos } = validarConfig({
    ...c.config,
    inventado: 1,
    afiliados: {
      a: null,
      b: { rotulo: 'B', url: 'https://exemplo.com.br/', descricao: 'x'.repeat(201) },
      c: { rotulo: 'C', url: 'https://exemplo.com.br/', descricao: 5 },
      d: { rotulo: 'D', url: 'https://exemplo.com.br/', descricao: 'ok' },
    },
  });
  assert.ok(avisos.some(a => a.includes('campo desconhecido "inventado"')));
  assert.equal(erros.length, 3);
  assert.match(erros[0], /afiliado "a" deve ser um objeto/);
  for (const i of [1, 2]) assert.match(erros[i], /"descricao" deve ser texto de até 200/);
  assert.equal(urlHttps('https://['), false);
  assert.ok(securityTxt({ emailContato: 'contato@exemplo.com.br' }).includes('Canonical: /.well-known/security.txt'));
});

test('SVG: atributo com aspas simples e declaração solta são convertidos; tag que se fecha continua fechada', () => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg'><g style="fill:#fff; solta ;stroke:#000"><path style='fill:red' d='M0 0'/></g></svg>`;
  assert.equal(
    limparSvg(svg),
    `<svg xmlns='http://www.w3.org/2000/svg'><g fill="#fff" stroke="#000"><path d="M0 0" fill="red"/></g></svg>`
  );
  assert.ok(problemasDoSvg(svg).includes('atributo style'));
});

test('todo fluxo do GitHub Actions: só leitura por padrão, actions fixadas, tempo limite e sem credencial guardada', () => {
  const pasta = join(RAIZ, '.github', 'workflows');
  const fluxos = readdirSync(pasta);
  assert.ok(fluxos.includes('ci.yml') && fluxos.includes('deploy.yml'));
  for (const nome of fluxos) {
    const fluxo = readFileSync(join(pasta, nome), 'utf8');
    assert.match(fluxo, /^permissions:\n {2}contents: read\n/m, nome);
    assert.ok(!/pull_request_target|workflow_run/.test(fluxo), nome);
    for (const [, uso] of fluxo.matchAll(/uses:\s*(\S+)/g))
      assert.match(uso, /^actions\/[a-z-]+@[0-9a-f]{40}$/, `${nome}: ${uso}`);
    const contar = trecho => fluxo.split(trecho).length - 1;
    assert.equal(contar('timeout-minutes:'), contar('runs-on:'), `${nome}: todo job tem tempo limite`);
    assert.equal(contar('persist-credentials: false'), contar('actions/checkout@'), nome);
  }
});
