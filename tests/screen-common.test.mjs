// Common code of the pages (jsdom): LGPD consent, third-party services, erasing data,
// copying the Pix key, safe creation of elements and unavailable storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, bank, htmlOf, settle, BASE, CONFIG_ENABLED } from './support/browser.mjs';

const NOW = Date.parse('2026-12-30T15:00:00Z');
const KEY = 'cnm:consent';
const choice = (ads, ga, at = NOW) => ({ v: 2, ads, ga, at });
const enabled = (path, options = {}) => open(path, { config: CONFIG_ENABLED, ...options });
const consent = (screen, value) => screen.$(`[data-consent="${value}"]`).click();
/** Commands sent to Google, in order: ['consent', 'default', {...}]. */
const commands = screen => (screen.window.dataLayer || []).map(a => [...a]);
const GTAG = 'https://www.googletagmanager.com/gtag/js?id=G-TESTE12345';
const ADSENSE = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000';

// ------------------------------------------------------------------ consent
test('without ads or analytics configured, there is no notice nor anything from third parties', async () => {
  const screen = await open('/privacidade/', { stored: { [KEY]: choice(true, true) } });
  assert.equal(screen.$('#consent'), null);
  assert.deepEqual(screen.thirdPartyScripts(), []);
  assert.equal(screen.window.dataLayer, undefined);
});

test('first visit: notice open, boxes unticked and no service loaded', async () => {
  const screen = await enabled('/privacidade/');
  assert.equal(screen.$('#consent').hidden, false);
  assert.equal(screen.$('#consent-options').hidden, true);
  assert.equal(screen.$('#consent-ads').checked || screen.$('#consent-ga').checked, false);
  assert.equal(
    screen.document.activeElement,
    screen.$('[data-consent="none"]'),
    'the keyboard focus starts at the notice, on a visible button'
  );
  assert.ok(screen.text('#preferences-status').startsWith('Você ainda não escolheu.'));
  assert.deepEqual(screen.thirdPartyScripts(), []);
  assert.equal(screen.window.dataLayer, undefined);
  assert.equal(screen.window.adsbygoogle, undefined);
});

test('refusing stores the choice, closes the notice and stays without third parties', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const screen = await enabled('/privacidade/');
  consent(screen, 'none');
  assert.equal(screen.$('#consent').hidden, true);
  assert.deepEqual(screen.stored(KEY), choice(false, false));
  assert.equal(
    screen.text('#preferences-status'),
    'Anúncios: recusado. Estatísticas de visita: recusado. Escolha feita em 30/12/2026.'
  );
  assert.deepEqual(screen.thirdPartyScripts(), []);
  assert.equal(screen.calls.reloads, 0);
});

test('accept all: the denied default goes before the permission, and the scripts enter only once', async () => {
  const screen = await enabled('/');
  consent(screen, 'all');
  assert.deepEqual(screen.thirdPartyScripts(), [GTAG, ADSENSE]);
  const [fallback, update] = commands(screen);
  assert.deepEqual(fallback, [
    'consent',
    'default',
    { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' },
  ]);
  assert.deepEqual(update, [
    'consent',
    'update',
    { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' },
  ]);
  assert.ok(screen.$$('.ad-slot').length > 0 && screen.$$('.ad-slot').every(v => v.classList.contains('active')));
  assert.equal(screen.window.adsbygoogle.length, screen.$$('.ad-slot').length);
  consent(screen, 'all');
  assert.equal(screen.thirdPartyScripts().length, 2, 'repeating the choice does not load again');
});

test('choosing only analytics does not load ads, and vice versa', async () => {
  const ga = await enabled('/');
  consent(ga, 'choose');
  assert.equal(ga.$('#consent-options').hidden, false);
  ga.$('#consent-ga').click();
  consent(ga, 'save');
  assert.deepEqual(ga.thirdPartyScripts(), [GTAG]);
  assert.equal(commands(ga)[1][2].ad_storage, 'denied');
  const ads = await enabled('/', { stored: { [KEY]: choice(true, false, Date.now()) } });
  assert.deepEqual(ads.thirdPartyScripts(), [ADSENSE]);
  assert.equal(commands(ads)[1][2].analytics_storage, 'denied');
  assert.equal(ads.$('#consent').hidden, true, 'whoever already chose does not see the notice again');
});

test('ads accepted on a page without an ad slot do not load AdSense', async () => {
  const screen = await enabled('/simulado-para-imprimir/', { stored: { [KEY]: choice(true, false, Date.now()) } });
  assert.deepEqual(screen.thirdPartyScripts(), []);
});

test('revoking tells Google, erases its cookies and reloads the page', async () => {
  const screen = await enabled('/privacidade/', { stored: { [KEY]: choice(true, true, Date.now()) } });
  screen.document.cookie = '_ga=GA1.1.1; path=/';
  screen.document.cookie = '__gads=x; path=/';
  screen.document.cookie = 'mine=stays; path=/';
  screen.$('[data-open-preferences]').click();
  assert.equal(screen.$('#consent-ads').checked && screen.$('#consent-ga').checked, true, 'shows the current choice');
  screen.$('#consent-ga').click();
  consent(screen, 'save');
  assert.equal(screen.calls.reloads, 1);
  assert.equal(screen.document.cookie, 'mine=stays');
  assert.equal(commands(screen).at(-1)[2].analytics_storage, 'denied');
  assert.equal(screen.stored(KEY).ga, false);
});

test('revoking what never loaded on this page also reloads, without talking to Google', async () => {
  const screen = await enabled('/simulado-para-imprimir/', { stored: { [KEY]: choice(true, false, Date.now()) } });
  delete screen.window.dataLayer;
  consent(screen, 'none');
  assert.equal(screen.calls.reloads, 1);
  assert.equal(screen.window.dataLayer, undefined);
});

test('a tampered or expired choice is not valid: it asks again and nothing loads', async () => {
  for (const bad of [
    { v: 2, ads: 'true', ga: 1, at: Date.now() },
    choice(true, true, Date.now() - 400 * 86_400_000),
    '{"v":2,',
  ]) {
    const screen = await enabled('/', { stored: { [KEY]: bad } });
    assert.equal(screen.$('#consent').hidden, false);
    assert.deepEqual(screen.thirdPartyScripts(), []);
  }
});

test('only one service configured: the notice and the text mention only that one', async () => {
  const onlyGa = await enabled('/privacidade/', { config: { ...CONFIG_ENABLED, adsenseClient: '' } });
  assert.equal(onlyGa.$('#consent-ads'), null);
  consent(onlyGa, 'choose');
  consent(onlyGa, 'save');
  assert.equal(onlyGa.stored(KEY).ga, false, 'saving without ticking is refusing');
  consent(onlyGa, 'all');
  assert.deepEqual(onlyGa.thirdPartyScripts(), [GTAG]);
  assert.equal(onlyGa.stored(KEY).ads, false, 'records no permission for what does not exist');
  assert.match(onlyGa.text('#preferences-status'), /^Estatísticas de visita: aceito\. Escolha/);
  const onlyAds = await enabled('/privacidade/', { config: { ...CONFIG_ENABLED, ga4Id: '' } });
  assert.equal(onlyAds.$('#consent-ga'), null);
  consent(onlyAds, 'choose');
  onlyAds.$('#consent-ads').click();
  consent(onlyAds, 'save');
  assert.deepEqual(onlyAds.thirdPartyScripts(), [ADSENSE]);
  assert.match(onlyAds.text('#preferences-status'), /^Anúncios: aceito\. Escolha/);
});

test('a tampered identifier in the HTML is ignored; without the notice on the page, nothing loads', async () => {
  const html = htmlOf('/', CONFIG_ENABLED);
  const tampered = html
    .replace(/data-ads="[^"]*"/, 'data-ads="ca-pub-1&quot;><script>"')
    .replace(/data-ga="[^"]*"/, 'data-ga="//evil.example"');
  const a = await open('/', { html: tampered, stored: { [KEY]: choice(true, true, Date.now()) } });
  assert.deepEqual(a.thirdPartyScripts(), []);
  const noNotice = await open('/', {
    html: html.replace('id="consent"', 'id="x"'),
    stored: { [KEY]: choice(true, true, Date.now()) },
  });
  assert.deepEqual(noNotice.thirdPartyScripts(), []);
});

test('a notice without the options area still allows refusing', async () => {
  const html = htmlOf('/', CONFIG_ENABLED).replace(/<fieldset id="consent-options"[\s\S]*?<\/fieldset>/, '');
  const screen = await open('/', { html });
  consent(screen, 'choose');
  assert.equal(screen.$('#consent').hidden, false);
  consent(screen, 'none');
  assert.equal(screen.$('#consent').hidden, true);
  assert.deepEqual(screen.thirdPartyScripts(), []);
});

test('without storage, the notice appears and refusing gives no error', async () => {
  const screen = await enabled('/', { noStorage: true });
  assert.equal(screen.$('#consent').hidden, false);
  consent(screen, 'none');
  assert.equal(screen.$('#consent').hidden, true);
  assert.deepEqual(screen.thirdPartyScripts(), []);
});

// ------------------------------------------------------------------ erase data and copy
test('erasing data asks for confirmation and clears only what belongs to the site', async () => {
  const stored = { 'cnm:state': { v: 2 }, 'cnm:daily-question': {}, other: 'stays' };
  const screen = await open('/privacidade/', { stored });
  const button = screen.$('[data-erase-data]');
  screen.window.sessionStorage.setItem('cnm:x', '1');
  button.click();
  assert.equal(button.textContent, 'Confirmar: apagar tudo deste aparelho');
  assert.ok(screen.text('#erase-notice').includes('Não dá para desfazer.'));
  assert.ok(screen.stored('cnm:state'), 'the first tap does not erase');
  button.click();
  assert.equal(button.textContent, 'Dados apagados');
  assert.equal(button.disabled, true);
  assert.deepEqual(Object.keys(screen.window.localStorage), ['other']);
  assert.equal(screen.window.sessionStorage.length, 0);
});

test('erasing data without the notice text, without storage and without cookies gives no error', async () => {
  const html = htmlOf('/privacidade/').replace('id="erase-notice"', 'id="x"');
  const screen = await open('/privacidade/', {
    html,
    noStorage: true,
    before: w =>
      Object.defineProperty(w.document, 'cookie', {
        get() {
          throw new Error('blocked');
        },
      }),
  });
  const button = screen.$('[data-erase-data]');
  button.click();
  button.click();
  assert.equal(button.textContent, 'Dados apagados');
  assert.deepEqual(screen.errors, []);
});

test('copying the Pix key: confirms, explains if the browser refuses and ignores a missing target', async () => {
  const screen = await enabled('/');
  const button = screen.$('[data-copy]');
  button.click();
  await settle();
  assert.deepEqual(screen.calls.copied, ['chave-de-teste']);
  assert.equal(button.textContent, 'Chave copiada');
  navigator.clipboard.writeText = async () => {
    throw new Error('denied');
  };
  button.click();
  await settle();
  assert.equal(button.textContent, 'Selecione e copie a chave');
  button.textContent = 'Copiar chave';
  button.dataset.copy = '#does-not-exist';
  button.click();
  await settle();
  assert.equal(button.textContent, 'Copiar chave');
});

// ------------------------------------------------------------------ building blocks
test('el: text goes in as text and a dangerous attribute is refused', async t => {
  const notice = t.mock.method(console, 'warn', () => {});
  const screen = await open('/');
  const { el } = await screen.importModule('dom');
  const node = el(
    'a',
    { href: 'javascript:alert(1)', onclick: 'alert(1)', style: 'x', title: '<b>', hidden: true, id: null },
    '<img src=x>',
    null,
    undefined,
    false,
    [0, [el('b', null, 'n')]]
  );
  assert.equal(node.outerHTML, '<a title="&lt;b&gt;" hidden="">&lt;img src=x&gt;0<b>n</b></a>');
  assert.equal(notice.mock.callCount(), 3);
  assert.equal(el('a', { href: `${BASE}/treino/` }).getAttribute('href'), `${BASE}/treino/`);
});

test('the question card works without a bank, without a known sign and without anyone listening to the choice', async () => {
  const screen = await open('/');
  const { questionCard } = await screen.importModule('question-card');
  const q = bank.questions.find(x => x.sign);
  const card = questionCard(q, { number: 2 });
  assert.equal(card.root.querySelector('.question-meta').textContent.startsWith('Questão 2 · '), true);
  assert.equal(card.root.querySelector('img'), null);
  assert.equal(card.chosen(), null);
  card.root.querySelector(`input[value="${q.correctOption}"]`).click();
  assert.equal(card.chosen(), q.correctOption);
  assert.equal(card.reveal(), true, 'without an argument, it grades what is ticked');
  assert.ok(card.root.querySelector('.feedback a').href.endsWith(`/questoes/${q.id}/`));
  assert.equal(questionCard(q).root.querySelector('.question-meta').textContent.startsWith('Questão'), false);
});

test('a page without basePath (own domain) builds addresses from the root', async () => {
  const screen = await open('/', { html: htmlOf('/').replace(/data-base="[^"]*"/, 'data-base=""') });
  const { u } = await screen.importModule('dom');
  assert.equal(u('/treino/'), '/treino/');
});
