// Command-line scripts: build, check of the generated site and validator. The site is generated only
// once, in a temporary folder; dist/ is neither read nor changed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BuildAborted, buildSite, bankData } from '../scripts/build.mjs';
import { checkSite } from '../scripts/check-links.mjs';
import { validate } from '../scripts/validate.mjs';
import { createSiteServer } from '../scripts/serve.mjs';
import { calledDirectly } from '../scripts/lib/cli.mjs';
import { loadContent, loadLicenses, siteFolder, ROOT } from '../scripts/lib/content.mjs';

const c = loadContent();
let folder;
let dist;
const newFolder = name => join(folder, name);
const run = (script, env = {}) => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts', script)], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { code: r.status, output: r.stdout, error: r.stderr };
};
const replaceAt = (list, i, changes) => list.map((x, j) => (j === i ? { ...x, ...changes } : x));

before(() => {
  folder = mkdtempSync(join(tmpdir(), 'cnm-test-'));
  dist = newFolder('site');
});
after(() => rmSync(folder, { recursive: true, force: true }));

test('build from the command line generates the whole site, leaving nothing from the previous build', () => {
  mkdirSync(dist);
  writeFileSync(join(dist, 'old.html'), 'x');
  const r = run('build.mjs', { CNM_DIST: dist });
  assert.equal(r.code, 0, r.error);
  assert.match(r.output, /Build finished in \d+ ms: \d+ HTML pages/);
  assert.match(r.error, /ATTENTION {2}"contactEmail" is empty/);
  assert.equal(existsSync(join(dist, 'old.html')), false);
  const data = JSON.parse(readFileSync(join(dist, 'data', 'bank.json'), 'utf8'));
  assert.deepEqual(data, JSON.parse(JSON.stringify(bankData(c, data.version))));
  assert.ok(
    readFileSync(join(dist, 'assets', 'js', 'mock-exam.js'), 'utf8').includes(`from './common.js?v=${data.version}'`),
    'the modules import the right version'
  );
  assert.equal(existsSync(join(dist, '.well-known')), false, 'without an e-mail there is no security.txt');
});

test('check from the command line approves the site just generated', () => {
  const r = run('check-links.mjs', { CNM_DIST: dist });
  assert.equal(r.code, 0, r.error);
  assert.match(r.output, /No broken link/);
});

test('check from the command line exits with an error if there is no site or if there is a problem', () => {
  const noSite = run('check-links.mjs', { CNM_DIST: newFolder('does-not-exist') });
  assert.equal(noSite.code, 1);
  assert.match(noSite.error, /Run "npm run build" first/);
  const almostEmpty = newFolder('almost-empty');
  mkdirSync(almostEmpty);
  for (let i = 0; i < 12; i++) writeFileSync(join(almostEmpty, `p${i}.html`), '<p>nothing</p>');
  const r = run('check-links.mjs', { CNM_DIST: almostEmpty });
  assert.equal(r.code, 1);
  assert.equal(r.error.match(/^PROBLEM /gm).length, 80, 'shows only the first 80');
  assert.match(r.error, /\.\.\. and \d+ more\./);
  writeFileSync(join(almostEmpty, 'just-one.txt'), '');
  for (let i = 1; i < 12; i++) rmSync(join(almostEmpty, `p${i}.html`));
  const short = run('check-links.mjs', { CNM_DIST: almostEmpty });
  assert.equal(short.code, 1);
  assert.doesNotMatch(short.error, /and \d+ more/);
});

test('check reports each kind of problem of a tampered page', () => {
  const bad = newFolder('bad');
  cpSync(dist, bad, { recursive: true });
  const edit = (file, transform) => writeFileSync(join(bad, file), transform(readFileSync(join(bad, file), 'utf8')));
  const base = c.config.basePath;
  const origin = c.config.baseUrl;
  edit('sobre/index.html', () => '<html><body><style>a{}</style><p onclick="x()">oi</p></body></html>');
  edit('termos/index.html', h =>
    h
      .replace('<h1>', '<script>alert(1)</script><script type="application/ld+json">{bad</script><h1>')
      .replace(
        '</main>',
        [
          '<a href="http://exemplo.com.br/">without https</a>',
          '<a>without target</a>',
          '<a href="https://exemplo.com.br/" rel="noopener">without noreferrer</a>',
          '<img src="https://exemplo.com.br/x.png">',
          '<a href="mailto:contato@exemplo.com.br" rel="noopener noreferrer">e-mail</a>',
          '<a href="#does-not-exist">anchor</a><a href="#">top</a>',
          '<a href="/other-site/">outside</a>',
          `<a href="${base}/does-not-exist/">broken</a><a href="${base}/does-not-exist.png">broken</a>`,
          `<a href="${base}/privacidade/#nothing">anchor of another page</a>`,
          `<a href="${origin}/sobre/">absolute</a></main>`,
        ].join('')
      )
  );
  edit('contato/index.html', h =>
    h.replace(
      /<title>[^<]*<\/title>/,
      /<title>[^<]*<\/title>/.exec(readFileSync(join(dist, 'detran', 'index.html'), 'utf8'))[0]
    )
  );
  edit('sitemap.xml', x =>
    x.replace(
      '</urlset>',
      `<url><loc>https://exemplo.com.br/</loc></url><url><loc>${origin}/gone/</loc></url></urlset>`
    )
  );
  edit('manifest.webmanifest', m =>
    JSON.stringify({ ...JSON.parse(m), start_url: '/', icons: [{ src: `${base}/gone.png` }] })
  );
  edit('assets/js/practice.js', j => `${j}\nimport { x } from './gone.js?v=1';`);
  rmSync(join(bad, 'og.png'));
  const { problems } = checkSite(bad, c.config);
  for (const expected of [
    '/sobre/index.html: missing lang="pt-BR"',
    '/sobre/index.html: missing <title>',
    '/sobre/index.html: missing meta description',
    '/sobre/index.html: missing canonical',
    '/sobre/index.html: must have exactly one <h1>',
    '/sobre/index.html: missing Content-Security-Policy',
    '/sobre/index.html: missing meta referrer',
    '/sobre/index.html: inline style',
    '/sobre/index.html: inline event attribute',
    '/termos/index.html: inline script',
    '/termos/index.html: invalid JSON-LD',
    '/termos/index.html: external link without https: http://exemplo.com.br/',
    '/termos/index.html: external link without rel="noopener noreferrer": https://exemplo.com.br/',
    '/termos/index.html: resource loaded from another domain: https://exemplo.com.br/x.png',
    '/termos/index.html: missing anchor #does-not-exist',
    '/termos/index.html: internal link outside the basePath: /other-site/',
    `/termos/index.html: broken link: ${base}/does-not-exist/`,
    `/termos/index.html: broken link: ${base}/does-not-exist.png`,
    `/termos/index.html: missing anchor in ${base}/privacidade/#nothing`,
    'sitemap: URL outside the baseUrl: https://exemplo.com.br/',
    `sitemap: missing page: ${origin}/gone/`,
    'missing og.png',
    'manifest: start_url does not respect the basePath',
    `manifest: missing icon ${base}/gone.png`,
    '/assets/js/practice.js: missing import ./gone.js',
  ])
    assert.ok(problems.includes(expected), `missing: ${expected}`);
  assert.ok(problems.some(p => p.includes('repeated title')));
  assert.ok(problems.some(p => /^sitemap has \d+ URLs, but there are \d+ pages$/.test(p)));
  assert.ok(!problems.some(p => p.includes(`${origin}/sobre/`)), 'an absolute link to the site itself is resolved');
});

test('check on a nearly empty folder reports the required files that are missing', () => {
  const nearlyEmpty = newFolder('nearly');
  mkdirSync(nearlyEmpty);
  writeFileSync(join(nearlyEmpty, 'manifest.webmanifest'), '{"start_url":"/"}');
  const { problems } = checkSite(nearlyEmpty, {});
  assert.ok(problems.includes('sitemap.xml empty or missing'));
  assert.ok(problems.includes('missing robots.txt'));
  assert.ok(!problems.some(p => p.startsWith('manifest:')));
});

test('build with ads, e-mail and its own domain: security.txt, _headers and links at the root', t => {
  t.mock.method(console, 'log', () => {});
  const notice = t.mock.method(console, 'warn', () => {});
  const target = newFolder('enabled');
  const config = {
    ...c.config,
    baseUrl: 'https://www.exemplo.com.br',
    basePath: '',
    contactEmail: 'contato@exemplo.com.br',
    adsenseClient: 'ca-pub-0000000000000000',
    ga4Id: 'G-TESTE12345',
  };
  buildSite({ dist: target, content: { ...c, config }, staticFolder: newFolder('no-static') });
  assert.match(
    readFileSync(join(target, '.well-known', 'security.txt'), 'utf8'),
    /^Contact: mailto:contato@exemplo\.com\.br\n/
  );
  assert.match(readFileSync(join(target, '_headers'), 'utf8'), /googlesyndication/);
  assert.equal(JSON.parse(readFileSync(join(target, 'manifest.webmanifest'), 'utf8')).start_url, '/');
  assert.ok(
    notice.mock.calls.some(x => /missing static\/og\.png/.test(x.arguments[0])),
    'warns that the images are missing'
  );
  assert.ok(!notice.mock.calls.some(x => /ATTENTION/.test(x.arguments[0])));
});

test('build refuses a configuration, address and licence outside the format, before writing', () => {
  const target = newFolder('refused');
  const licenses = { ...c.licenses, 'A-1': { page: 'javascript:alert(1)' }, 'A-2': {} };
  assert.throws(
    () =>
      buildSite({
        dist: target,
        content: {
          ...c,
          config: { ...c.config, adsenseClient: '"><script>' },
          states: replaceAt(c.states, 0, { url: 'http://exemplo.gov.br' }),
          licenses,
        },
      }),
    e => {
      assert.ok(e instanceof BuildAborted);
      assert.match(
        e.errors.join('\n'),
        /adsenseClient[\s\S]*"url" must be https[\s\S]*LICENSES\.json \[A-1\][\s\S]*LICENSES\.json \[A-2\]/
      );
      return true;
    }
  );
  assert.equal(existsSync(target), false);
});

test('build from the command line with an invalid configuration lists the errors and exits with 1', () => {
  const config = newFolder('config.json');
  writeFileSync(config, JSON.stringify({ ...c.config, baseUrl: 'http://exemplo.com.br' }));
  const r = run('build.mjs', { CNM_DIST: newFolder('refused'), CNM_CONFIG: config });
  assert.equal(r.code, 1);
  assert.match(r.error, /ERROR {3}site\.config\.json: "baseUrl"[\s\S]*Build aborted: fix the configuration\./);
});

test('build refuses a bank with an error and a guide with a link to a page that does not exist', () => {
  const target = newFolder('refused');
  const banks = replaceAt(c.banks, 0, { questions: replaceAt(c.banks[0].questions, 0, { explanation: 'short' }) });
  assert.throws(
    () => buildSite({ dist: target, content: { ...c, banks } }),
    e => e.errors.length === 1 && /1 content error\(s\)/.test(e.message)
  );
  assert.equal(existsSync(target), false);
  const guides = replaceAt(c.guides, 0, {
    text: c.guides[0].text.replace('## Fontes', '[x](/does-not-exist/)\n\n## Fontes'),
  });
  assert.throws(
    () => buildSite({ dist: target, content: { ...c, guides } }),
    e => /page that does not exist: \/does-not-exist\//.test(e.errors.join()) && e.message === 'Build aborted.'
  );
});

test('build refuses a repeated path, title or description, a short description and a sign with a dangerous SVG', () => {
  const withChanges = changes => () => buildSite({ dist: newFolder('refused'), content: { ...c, ...changes } });
  const guide = (i, key, value) =>
    replaceAt(c.guides, i, { text: c.guides[i].text.replace(new RegExp(`^${key}: .*$`, 'm'), `${key}: ${value}`) });
  const field = (i, key) => new RegExp(`^${key}: (.*)$`, 'm').exec(c.guides[i].text)[1];
  assert.throws(withChanges({ guides: [...c.guides, c.guides[0]] }), /Repeated path: \/guias\//);
  assert.throws(withChanges({ guides: guide(1, 'title', field(0, 'title')) }), /Repeated title in/);
  assert.throws(withChanges({ guides: guide(1, 'description', field(0, 'description')) }), /Repeated description in/);
  assert.throws(withChanges({ guides: guide(1, 'description', 'Curta.') }), /Description too short in/);
  const i = c.signs.findIndex(p => p.origin === 'code');
  assert.throws(withChanges({ signs: replaceAt(c.signs, i, { name: '<script>' }) }), /SVG with forbidden content/);
});

test('validate: approves the real bank, rejects with the list of errors and withstands an empty bank', t => {
  const log = t.mock.method(console, 'log', () => {});
  const error = t.mock.method(console, 'error', () => {});
  const written = m => m.mock.calls.map(x => x.arguments[0]).join('\n');
  assert.equal(validate(c), true);
  assert.match(written(log), new RegExp(`Questions: ${c.questions.length}\\n[\\s\\S]*All good: 0 errors`));
  const guides = replaceAt(c.guides, 0, {
    text: c.guides[0].text.replace(/^description: .*$/m, 'description: Curta.'),
  });
  assert.equal(validate({ ...c, banks: [], guides }), false);
  assert.match(written(log), /WARNING {2}guides\//);
  assert.match(written(error), /ERROR {3}Module/);
  assert.match(written(error), /error\(s\)\. Fix them before publishing\./);
});

test('validate from the command line exits with 0 on the real bank', () => {
  const r = run('validate.mjs');
  assert.equal(r.code, 0, r.error);
  assert.match(r.output, /All good/);
});

test('content: a licence without a file is ignored; a question from an unknown module goes to the end', () => {
  const root = newFolder('content');
  cpSync(join(ROOT, 'content'), join(root, 'content'), { recursive: true });
  cpSync(join(ROOT, 'site.config.json'), join(root, 'site.config.json'));
  const questions = join(root, 'content', 'questions');
  const inModule = f => JSON.parse(readFileSync(join(questions, f), 'utf8'));
  const [firstFile] = readdirSync(questions);
  writeFileSync(
    join(questions, 'aaa.json'),
    JSON.stringify([
      { ...inModule(firstFile)[0], id: 'aaa-002', module: 'aaa' },
      { ...inModule(firstFile)[0], id: 'aaa-001', module: 'aaa' },
    ])
  );
  const licenses = join(root, 'content', 'signs', 'LICENSES.json');
  const [code, item] = Object.entries(c.licenses)[0];
  rmSync(join(root, 'content', 'signs', 'commons', item.file));
  const loadedContent = loadContent(root);
  assert.deepEqual(
    loadedContent.questions.slice(-2).map(q => q.id),
    ['aaa-001', 'aaa-002']
  );
  assert.equal(code in loadedContent.licenses, false);
  assert.equal(Object.keys(loadedContent.licenses).length, Object.keys(c.licenses).length - 1);
  writeFileSync(licenses, '{}');
  assert.deepEqual(loadLicenses(root), {});
  rmSync(licenses);
  assert.deepEqual(loadLicenses(root), {});
});

test('calledDirectly is only true for the script itself', () => {
  const url = new URL('../scripts/validate.mjs', import.meta.url).href;
  assert.equal(calledDirectly(url, join(ROOT, 'scripts', 'validate.mjs')), true);
  assert.equal(calledDirectly(url, join(ROOT, 'scripts', 'build.mjs')), false);
  assert.equal(calledDirectly(url, ''), false);
});

test('local server: does not leave the site folder, only accepts reads and sends the security headers', async t => {
  const server = createSiteServer({ dist, basePath: c.config.basePath });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  const request = (path, options) =>
    fetch(`http://127.0.0.1:${server.address().port}${path}`, { redirect: 'manual', ...options });
  const base = c.config.basePath;
  const home = await request(`${base}/`);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await home.text(), /<html lang="pt-BR"/);
  assert.equal((await request('/')).headers.get('location'), `${base}/`);
  assert.equal((await request(`${base}/treino?m=x`)).headers.get('location'), `${base}/treino/?m=x`);
  assert.equal((await request(`${base}/`, { method: 'POST' })).status, 405);
  for (const outside of [`${base}/..%2f..%2fpackage.json`, '/other/', `${base}/does-not-exist`])
    assert.equal((await request(outside)).status, 404, outside);
});

test('siteFolder: dist/ by default, or the folder given in CNM_DIST', () => {
  assert.equal(siteFolder({}), join(ROOT, 'dist'));
  assert.equal(siteFolder({ CNM_DIST: '/x' }), '/x');
});

test('build from the command line does not hide an unexpected error', () => {
  const r = run('build.mjs', { CNM_DIST: newFolder('refused'), CNM_CONFIG: newFolder('does-not-exist.json') });
  assert.equal(r.code, 1);
  assert.match(r.error, /ENOENT/);
});

test('in a copy of the project with a broken bank, validate and build exit with 1 and list the error; a warning does not block', () => {
  const copy = newFolder('copy');
  for (const item of ['scripts', 'src', 'content', 'static', 'site.config.json', 'package.json'])
    cpSync(join(ROOT, item), join(copy, item), { recursive: true });
  const runCopy = script => spawnSync(process.execPath, [join(copy, 'scripts', script)], { encoding: 'utf8' });
  const guide = join(copy, 'content', 'guides', `${c.guides[0].slug}.md`);
  writeFileSync(
    guide,
    c.guides[0].text.replace(
      /^description: .*$/m,
      'description: Descrição com cinquenta letras ou mais, mas curta para o Google.'
    )
  );
  const withNotice = runCopy('build.mjs');
  assert.equal(withNotice.status, 0, withNotice.stderr);
  assert.match(withNotice.stdout, /WARNING {2}guides\//);
  const bank = join(copy, 'content', 'questions', c.banks[0].file);
  writeFileSync(bank, JSON.stringify(replaceAt(c.banks[0].questions, 0, { legalBasis: '' })));
  for (const script of ['validate.mjs', 'build.mjs']) {
    const r = runCopy(script);
    assert.equal(r.status, 1, script);
    assert.match(r.stderr, /ERROR {3}.*legal basis missing/, script);
  }
});

test('build shows the content warnings without aborting', t => {
  const log = t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'warn', () => {});
  const guides = replaceAt(c.guides, 0, {
    text: c.guides[0].text.replace(
      /^description: .*$/m,
      'description: Descrição com cinquenta letras ou mais, mas curta para o Google.'
    ),
  });
  buildSite({ dist: newFolder('with-warning'), content: { ...c, guides } });
  assert.ok(log.mock.calls.some(x => /^WARNING {2}guides\//.test(x.arguments[0])));
});
