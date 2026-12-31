// Código comum das páginas (jsdom): consentimento LGPD, serviços de terceiros, apagar dados,
// copiar a chave Pix, criação segura de elementos e armazenamento indisponível.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrir, banco, htmlDe, respirar, BASE, CONFIG_LIGADA } from './apoio/navegador.mjs';

const AGORA = Date.parse('2026-12-30T15:00:00Z');
const CHAVE = 'cnm:consentimento';
const escolha = (ads, ga, em = AGORA) => ({ v: 1, ads, ga, em });
const ligada = (caminho, opcoes = {}) => abrir(caminho, { config: CONFIG_LIGADA, ...opcoes });
const consentir = (tela, valor) => tela.$(`[data-consentir="${valor}"]`).click();
/** Comandos enviados ao Google, na ordem: ['consent', 'default', {...}]. */
const comandos = tela => (tela.window.dataLayer || []).map(a => [...a]);
const GTAG = 'https://www.googletagmanager.com/gtag/js?id=G-TESTE12345';
const ADSENSE = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-0000000000000000';

// ------------------------------------------------------------------ consentimento
test('sem anúncios nem estatísticas configurados, não há aviso nem nada de terceiros', async () => {
  const tela = await abrir('/privacidade/', { guardado: { [CHAVE]: escolha(true, true) } });
  assert.equal(tela.$('#consentimento'), null);
  assert.deepEqual(tela.deTerceiros(), []);
  assert.equal(tela.window.dataLayer, undefined);
});

test('primeira visita: aviso aberto, caixas desmarcadas e nenhum serviço carregado', async () => {
  const tela = await ligada('/privacidade/');
  assert.equal(tela.$('#consentimento').hidden, false);
  assert.equal(tela.$('#consentimento-opcoes').hidden, true);
  assert.equal(tela.$('#consentir-ads').checked || tela.$('#consentir-ga').checked, false);
  assert.equal(
    tela.document.activeElement,
    tela.$('[data-consentir="nada"]'),
    'o teclado já chega no aviso, em um botão visível'
  );
  assert.ok(tela.texto('#preferencias-estado').startsWith('Você ainda não escolheu.'));
  assert.deepEqual(tela.deTerceiros(), []);
  assert.equal(tela.window.dataLayer, undefined);
  assert.equal(tela.window.adsbygoogle, undefined);
});

test('recusar guarda a escolha, fecha o aviso e continua sem terceiros', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: AGORA });
  const tela = await ligada('/privacidade/');
  consentir(tela, 'nada');
  assert.equal(tela.$('#consentimento').hidden, true);
  assert.deepEqual(tela.guardado(CHAVE), escolha(false, false));
  assert.equal(
    tela.texto('#preferencias-estado'),
    'Anúncios: recusado. Estatísticas de visita: recusado. Escolha feita em 30/12/2026.'
  );
  assert.deepEqual(tela.deTerceiros(), []);
  assert.equal(tela.chamadas.recargas, 0);
});

test('aceitar tudo: padrão negado vai antes da permissão, e os scripts entram uma vez só', async () => {
  const tela = await ligada('/');
  consentir(tela, 'tudo');
  assert.deepEqual(tela.deTerceiros(), [GTAG, ADSENSE]);
  const [padrao, atualizacao] = comandos(tela);
  assert.deepEqual(padrao, [
    'consent',
    'default',
    { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' },
  ]);
  assert.deepEqual(atualizacao, [
    'consent',
    'update',
    { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' },
  ]);
  assert.ok(tela.$$('.ad-slot').length > 0 && tela.$$('.ad-slot').every(v => v.classList.contains('ativo')));
  assert.equal(tela.window.adsbygoogle.length, tela.$$('.ad-slot').length);
  consentir(tela, 'tudo');
  assert.equal(tela.deTerceiros().length, 2, 'repetir a escolha não carrega de novo');
});

test('escolher só estatísticas não carrega anúncios, e vice-versa', async () => {
  const ga = await ligada('/');
  consentir(ga, 'escolher');
  assert.equal(ga.$('#consentimento-opcoes').hidden, false);
  ga.$('#consentir-ga').click();
  consentir(ga, 'salvar');
  assert.deepEqual(ga.deTerceiros(), [GTAG]);
  assert.equal(comandos(ga)[1][2].ad_storage, 'denied');
  const ads = await ligada('/', { guardado: { [CHAVE]: escolha(true, false, Date.now()) } });
  assert.deepEqual(ads.deTerceiros(), [ADSENSE]);
  assert.equal(comandos(ads)[1][2].analytics_storage, 'denied');
  assert.equal(ads.$('#consentimento').hidden, true, 'quem já escolheu não vê o aviso de novo');
});

test('anúncios aceitos em página sem espaço de anúncio não carregam o AdSense', async () => {
  const tela = await ligada('/simulado-para-imprimir/', { guardado: { [CHAVE]: escolha(true, false, Date.now()) } });
  assert.deepEqual(tela.deTerceiros(), []);
});

test('revogar avisa o Google, apaga os cookies dele e recarrega a página', async () => {
  const tela = await ligada('/privacidade/', { guardado: { [CHAVE]: escolha(true, true, Date.now()) } });
  tela.document.cookie = '_ga=GA1.1.1; path=/';
  tela.document.cookie = '__gads=x; path=/';
  tela.document.cookie = 'meu=fica; path=/';
  tela.$('[data-abrir-preferencias]').click();
  assert.equal(tela.$('#consentir-ads').checked && tela.$('#consentir-ga').checked, true, 'mostra a escolha atual');
  tela.$('#consentir-ga').click();
  consentir(tela, 'salvar');
  assert.equal(tela.chamadas.recargas, 1);
  assert.equal(tela.document.cookie, 'meu=fica');
  assert.equal(comandos(tela).at(-1)[2].analytics_storage, 'denied');
  assert.equal(tela.guardado(CHAVE).ga, false);
});

test('revogar o que não chegou a carregar nesta página também recarrega, sem falar com o Google', async () => {
  const tela = await ligada('/simulado-para-imprimir/', { guardado: { [CHAVE]: escolha(true, false, Date.now()) } });
  delete tela.window.dataLayer;
  consentir(tela, 'nada');
  assert.equal(tela.chamadas.recargas, 1);
  assert.equal(tela.window.dataLayer, undefined);
});

test('escolha adulterada ou vencida não vale: pergunta de novo e nada carrega', async () => {
  for (const ruim of [
    { v: 1, ads: 'true', ga: 1, em: Date.now() },
    escolha(true, true, Date.now() - 400 * 86_400_000),
    '{"v":1,',
  ]) {
    const tela = await ligada('/', { guardado: { [CHAVE]: ruim } });
    assert.equal(tela.$('#consentimento').hidden, false);
    assert.deepEqual(tela.deTerceiros(), []);
  }
});

test('só um serviço configurado: o aviso e o texto falam só dele', async () => {
  const soGa = await ligada('/privacidade/', { config: { ...CONFIG_LIGADA, adsenseClient: '' } });
  assert.equal(soGa.$('#consentir-ads'), null);
  consentir(soGa, 'escolher');
  consentir(soGa, 'salvar');
  assert.equal(soGa.guardado(CHAVE).ga, false, 'salvar sem marcar é recusar');
  consentir(soGa, 'tudo');
  assert.deepEqual(soGa.deTerceiros(), [GTAG]);
  assert.equal(soGa.guardado(CHAVE).ads, false, 'não registra permissão para o que não existe');
  assert.match(soGa.texto('#preferencias-estado'), /^Estatísticas de visita: aceito\. Escolha/);
  const soAds = await ligada('/privacidade/', { config: { ...CONFIG_LIGADA, ga4Id: '' } });
  assert.equal(soAds.$('#consentir-ga'), null);
  consentir(soAds, 'escolher');
  soAds.$('#consentir-ads').click();
  consentir(soAds, 'salvar');
  assert.deepEqual(soAds.deTerceiros(), [ADSENSE]);
  assert.match(soAds.texto('#preferencias-estado'), /^Anúncios: aceito\. Escolha/);
});

test('identificador adulterado no HTML é ignorado; sem o aviso na página, nada carrega', async () => {
  const html = htmlDe('/', CONFIG_LIGADA);
  const adulterado = html
    .replace(/data-ads="[^"]*"/, 'data-ads="ca-pub-1&quot;><script>"')
    .replace(/data-ga="[^"]*"/, 'data-ga="//evil.example"');
  const a = await abrir('/', { html: adulterado, guardado: { [CHAVE]: escolha(true, true, Date.now()) } });
  assert.deepEqual(a.deTerceiros(), []);
  const semAviso = await abrir('/', {
    html: html.replace('id="consentimento"', 'id="x"'),
    guardado: { [CHAVE]: escolha(true, true, Date.now()) },
  });
  assert.deepEqual(semAviso.deTerceiros(), []);
});

test('aviso sem a área de opções continua permitindo recusar', async () => {
  const html = htmlDe('/', CONFIG_LIGADA).replace(/<fieldset id="consentimento-opcoes"[\s\S]*?<\/fieldset>/, '');
  const tela = await abrir('/', { html });
  consentir(tela, 'escolher');
  assert.equal(tela.$('#consentimento').hidden, false);
  consentir(tela, 'nada');
  assert.equal(tela.$('#consentimento').hidden, true);
  assert.deepEqual(tela.deTerceiros(), []);
});

test('sem armazenamento, o aviso aparece e recusar não dá erro', async () => {
  const tela = await ligada('/', { semArmazenamento: true });
  assert.equal(tela.$('#consentimento').hidden, false);
  consentir(tela, 'nada');
  assert.equal(tela.$('#consentimento').hidden, true);
  assert.deepEqual(tela.deTerceiros(), []);
});

// ------------------------------------------------------------------ apagar dados e copiar
test('apagar dados pede confirmação e limpa só o que é do site', async () => {
  const guardado = { 'cnm:v1': { v: 1 }, 'cnm:qdd': {}, outro: 'fica' };
  const tela = await abrir('/privacidade/', { guardado });
  const botao = tela.$('[data-apagar-dados]');
  tela.window.sessionStorage.setItem('cnm:x', '1');
  botao.click();
  assert.equal(botao.textContent, 'Confirmar: apagar tudo deste aparelho');
  assert.ok(tela.texto('#apagar-aviso').includes('Não dá para desfazer.'));
  assert.ok(tela.guardado('cnm:v1'), 'o primeiro toque não apaga');
  botao.click();
  assert.equal(botao.textContent, 'Dados apagados');
  assert.equal(botao.disabled, true);
  assert.deepEqual(Object.keys(tela.window.localStorage), ['outro']);
  assert.equal(tela.window.sessionStorage.length, 0);
});

test('apagar dados sem o texto de aviso, sem armazenamento e sem cookies não dá erro', async () => {
  const html = htmlDe('/privacidade/').replace('id="apagar-aviso"', 'id="x"');
  const tela = await abrir('/privacidade/', {
    html,
    semArmazenamento: true,
    antes: w =>
      Object.defineProperty(w.document, 'cookie', {
        get() {
          throw new Error('bloqueado');
        },
      }),
  });
  const botao = tela.$('[data-apagar-dados]');
  botao.click();
  botao.click();
  assert.equal(botao.textContent, 'Dados apagados');
  assert.deepEqual(tela.erros, []);
});

test('copiar a chave Pix: confirma, explica se o navegador recusar e ignora alvo inexistente', async () => {
  const tela = await ligada('/');
  const botao = tela.$('[data-copiar]');
  botao.click();
  await respirar();
  assert.deepEqual(tela.chamadas.copiado, ['chave-de-teste']);
  assert.equal(botao.textContent, 'Chave copiada');
  navigator.clipboard.writeText = async () => {
    throw new Error('negado');
  };
  botao.click();
  await respirar();
  assert.equal(botao.textContent, 'Selecione e copie a chave');
  botao.textContent = 'Copiar chave';
  botao.dataset.copiar = '#nao-existe';
  botao.click();
  await respirar();
  assert.equal(botao.textContent, 'Copiar chave');
});

// ------------------------------------------------------------------ blocos de montagem
test('el: texto entra como texto e atributo perigoso é recusado', async t => {
  const aviso = t.mock.method(console, 'warn', () => {});
  const tela = await abrir('/');
  const { el } = await tela.importar('dom');
  const no = el(
    'a',
    { href: 'javascript:alert(1)', onclick: 'alert(1)', style: 'x', title: '<b>', hidden: true, id: null },
    '<img src=x>',
    null,
    undefined,
    false,
    [0, [el('b', null, 'n')]]
  );
  assert.equal(no.outerHTML, '<a title="&lt;b&gt;" hidden="">&lt;img src=x&gt;0<b>n</b></a>');
  assert.equal(aviso.mock.callCount(), 3);
  assert.equal(el('a', { href: `${BASE}/treino/` }).getAttribute('href'), `${BASE}/treino/`);
});

test('cartão de questão funciona sem banco, sem placa conhecida e sem quem ouça a marcação', async () => {
  const tela = await abrir('/');
  const { cartaoQuestao } = await tela.importar('cartao-questao');
  const q = banco.questoes.find(x => x.placa);
  const cartao = cartaoQuestao(q, { numero: 2 });
  assert.equal(cartao.raiz.querySelector('.questao-meta').textContent.startsWith('Questão 2 · '), true);
  assert.equal(cartao.raiz.querySelector('img'), null);
  assert.equal(cartao.marcada(), null);
  cartao.raiz.querySelector(`input[value="${q.correta}"]`).click();
  assert.equal(cartao.marcada(), q.correta);
  assert.equal(cartao.revelar(), true, 'sem argumento, corrige o que está marcado');
  assert.ok(cartao.raiz.querySelector('.gabarito a').href.endsWith(`/questoes/${q.id}/`));
  assert.equal(cartaoQuestao(q).raiz.querySelector('.questao-meta').textContent.startsWith('Questão'), false);
});

test('página sem basePath (domínio próprio) monta endereços a partir da raiz', async () => {
  const tela = await abrir('/', { html: htmlDe('/').replace(/data-base="[^"]*"/, 'data-base=""') });
  const { u } = await tela.importar('dom');
  assert.equal(u('/treino/'), '/treino/');
});
