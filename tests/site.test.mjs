// Testes do conteúdo real e das páginas geradas (em memória, sem escrever em dist/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { carregarConteudo, RAIZ } from '../scripts/lib/conteudo.mjs';
import { validarBanco, validarGuias } from '../scripts/lib/validacao.mjs';
import { criarSite, reais, dataExtenso, dataCurta } from '../scripts/lib/layout.mjs';
import { gerarPaginas, pagina404 } from '../scripts/lib/paginas.mjs';
import { sortearSimulado, criarRng, corrigir } from '../src/js/nucleo.mjs';
import { listarPlacas, desenharPlaca, marcasViarias } from '../src/placas.mjs';

const c = carregarConteudo();
const gerar = (config) => {
  const site = criarSite(config, 'teste', c.prova.conferidoEm);
  const { paginas } = gerarPaginas({ ...c, config }, site);
  return { site, paginas, html: new Map(paginas.map((p) => [p.caminho, site.pagina(p)])) };
};
const padrao = gerar(c.config);

test('o banco real passa no validador sem erros', () => {
  const r = validarBanco({ bancos: c.bancos, modulos: c.modulos, prova: c.prova, codigosPlacas: new Set(c.placas.map((p) => p.codigo)) });
  assert.deepEqual(r.erros, []);
  assert.ok(r.resumo.total >= 90, `esperava 90 questões ou mais, há ${r.resumo.total}`);
  assert.deepEqual(validarGuias(c.guias).erros, []);
});

test('a prova configurada tem o formato oficial e a distribuição fecha', () => {
  assert.equal(c.prova.questoes, 30);
  assert.equal(c.prova.acertos, 20);
  assert.equal(c.prova.minutos, 60);
  assert.equal(c.prova.alternativas, 4);
  assert.equal(Object.values(c.prova.distribuicao).reduce((s, x) => s + x, 0), 30);
});

test('um simulado sorteado do banco real tem 30 questões na distribuição certa e pode ser gabaritado', () => {
  for (const semente of [1, 2, 3]) {
    const s = sortearSimulado(c.questoes, c.prova.distribuicao, criarRng(semente));
    assert.equal(s.length, 30);
    assert.equal(new Set(s.map((q) => q.id)).size, 30);
    for (const [m, qtd] of Object.entries(c.prova.distribuicao)) assert.equal(s.filter((q) => q.modulo === m).length, qtd, m);
    const gabarito = Object.fromEntries(s.map((q) => [q.id, q.correta]));
    assert.equal(corrigir(s, gabarito, c.prova.acertos).acertos, 30);
  }
});

test('catálogo de placas: códigos e slugs únicos, SVG bem formado, licença registrada', () => {
  assert.equal(new Set(c.placas.map((p) => p.codigo)).size, c.placas.length);
  assert.equal(new Set(c.placas.map((p) => p.slug)).size, c.placas.length);
  for (const p of c.placas) {
    assert.ok(/^[a-z0-9-]+$/.test(p.slug), p.slug);
    if (p.origem === 'codigo') {
      const svg = desenharPlaca(p.codigo, p.nome);
      assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"'), p.codigo);
      assert.ok(svg.endsWith('</svg>'));
      assert.ok(!/NaN|undefined/.test(svg), `${p.codigo} tem valor inválido no desenho`);
    } else {
      const lic = c.licencas[p.codigo];
      assert.ok(lic, `sem licença: ${p.codigo}`);
      assert.match(lic.licenca, /Domínio público/);
      assert.ok(lic.pagina.startsWith('https://commons.wikimedia.org/wiki/File:'));
      assert.ok(existsSync(join(RAIZ, 'conteudo', 'placas', 'commons', lic.arquivo)));
    }
  }
  assert.equal(listarPlacas({}).filter((p) => p.tipo === 'advertencia').length, 0, 'sem arquivo, placa de advertência não entra');
  assert.ok(marcasViarias().every((m) => m.svg.startsWith('<svg')));
});

test('tabelas: valores do art. 258 do CTB e multiplicadores', () => {
  const valor = Object.fromEntries(c.tabelas.naturezas.map((x) => [x.natureza, [x.pontos, x.valor]]));
  assert.deepEqual(valor, { Leve: [3, 88.38], Média: [4, 130.16], Grave: [5, 195.23], Gravíssima: [7, 293.47] });
  assert.equal(reais(293.47 * 10), 'R$ 2.934,70');
  assert.equal(reais(88.38), 'R$ 88,38');
  for (const i of c.tabelas.infracoes) {
    assert.ok(valor[i.natureza], `natureza desconhecida em ${i.artigo}`);
    assert.ok(i.fator === 1 || i.natureza === 'Gravíssima', `multiplicador só em gravíssima (${i.artigo})`);
  }
  assert.equal(dataExtenso('2026-12-30'), '30 de dezembro de 2026');
  assert.equal(dataCurta('2026-12-30'), '30/12/2026');
});

test('gera todas as páginas previstas, com títulos e descrições únicos', () => {
  const caminhos = new Set(padrao.paginas.map((p) => p.caminho));
  for (const fixo of ['/', '/simulado/', '/treino/', '/minhas-erradas/', '/questao-do-dia/', '/progresso/', '/simulado-para-imprimir/', '/assuntos/', '/questoes/', '/placas/', '/placas/quiz/', '/placas/creditos/', '/tabelas/', '/tabelas/infracoes-e-pontos/', '/tabelas/valores-das-multas/', '/tabelas/limites-de-velocidade/', '/guias/', '/detran/', '/sobre/', '/contato/', '/privacidade/', '/termos/']) {
    assert.ok(caminhos.has(fixo), `falta ${fixo}`);
  }
  for (const q of c.questoes) assert.ok(caminhos.has(`/questoes/${q.id}/`));
  for (const p of c.placas) assert.ok(caminhos.has(`/placas/${p.slug}/`));
  for (const g of c.guias) assert.ok(caminhos.has(`/guias/${g.slug}/`));
  for (const e of c.estados) assert.ok(caminhos.has(`/detran/${e.uf.toLowerCase()}/`));
  for (const m of c.modulos) for (const t of m.temas) assert.ok(caminhos.has(`/assuntos/${m.id}/${t.id}/`));
  assert.equal(c.estados.length, 27);
  assert.equal(new Set(padrao.paginas.map((p) => p.titulo)).size, padrao.paginas.length);
  assert.equal(new Set(padrao.paginas.map((p) => p.descricao)).size, padrao.paginas.length);
  for (const p of padrao.paginas) assert.ok(p.descricao.length >= 50 && p.descricao.length <= 170, `${p.caminho}: descrição com ${p.descricao.length}`);
});

test('toda página tem lang, canonical, Open Graph, JSON-LD válido e um único h1', () => {
  for (const [caminho, html] of padrao.html) {
    assert.ok(html.includes('<html lang="pt-BR"'), caminho);
    assert.ok(html.includes(`<link rel="canonical" href="${c.config.baseUrl}${caminho}">`), caminho);
    assert.ok(html.includes('property="og:image"') && html.includes('name="twitter:card"'), caminho);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${caminho} deve ter um h1`);
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    if (caminho !== '/') assert.ok(lds.some((x) => x['@type'] === 'BreadcrumbList'), `${caminho} sem BreadcrumbList`);
  }
  const tipos = (caminho) => [...padrao.html.get(caminho).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])['@type']);
  assert.ok(tipos('/').includes('WebSite') && tipos('/').includes('FAQPage'));
  assert.ok(tipos(`/questoes/${c.questoes[0].id}/`).includes('Quiz'));
  assert.ok(tipos(`/guias/${c.guias[0].slug}/`).includes('Article') && tipos(`/guias/${c.guias[0].slug}/`).includes('FAQPage'));
});

test('todos os links e arquivos internos respeitam o basePath e apontam para páginas geradas', () => {
  const base = c.config.basePath;
  const caminhos = new Set(padrao.paginas.map((p) => p.caminho));
  for (const [caminho, html] of padrao.html) {
    for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const alvo = m[1];
      if (/^(https?:|mailto:|#|data:)/.test(alvo)) continue;
      assert.ok(alvo.startsWith(`${base}/`), `${caminho}: "${alvo}" não começa com o basePath`);
      const rel = alvo.slice(base.length).split('#')[0].split('?')[0];
      if (rel.endsWith('/')) assert.ok(caminhos.has(rel), `${caminho}: link para página inexistente ${rel}`);
    }
  }
});

test('página de questão mostra as 4 alternativas, a resposta, a explicação e a base legal', () => {
  const q = c.questoes.find((x) => x.placa) || c.questoes[0];
  const html = padrao.html.get(`/questoes/${q.id}/`);
  for (const a of q.alternativas) assert.ok(html.includes(a.replace(/&/g, '&amp;').replace(/"/g, '&quot;')), a);
  assert.ok(html.includes('Resposta correta:'));
  assert.ok(html.includes('Base legal:'));
  assert.ok(html.includes('Questões relacionadas'));
  if (q.placa) assert.ok(html.includes('/assets/placas/'));
});

test('monetização desligada por padrão: sem anúncio, sem aviso de cookies, sem Pix, sem afiliados', () => {
  for (const [caminho, html] of padrao.html) {
    assert.ok(!html.includes('class="ad-slot"'), caminho);
    assert.ok(!html.includes('adsbygoogle'), caminho);
    assert.ok(!html.includes('id="consentimento"'), caminho);
    assert.ok(!html.includes('data-ads=') && !html.includes('data-ga='), caminho);
    assert.ok(!html.includes('class="apoio"'), caminho);
    assert.ok(!html.includes('rel="sponsored'), caminho);
  }
  assert.ok(padrao.html.get('/privacidade/').includes('não usa cookies'));
});

test('monetização ligada: anúncios identificados, consentimento, Pix e afiliados rotulados', () => {
  const ligado = gerar({ ...c.config, adsenseClient: 'ca-pub-0000000000000000', ga4Id: 'G-TESTE', pixChave: 'chave-pix-de-teste', emailContato: 'contato@exemplo.com.br', afiliados: { livro: { rotulo: 'Livro de legislação', url: 'https://exemplo.com.br/livro', descricao: 'Edição atual.' } } });
  const inicio = ligado.html.get('/');
  assert.ok(inicio.includes('class="ad-slot"') && inicio.includes('<span class="ad-rotulo">Publicidade</span>'));
  assert.ok(inicio.includes('id="consentimento"') && inicio.includes('data-ads="ca-pub-0000000000000000"') && inicio.includes('data-ga="G-TESTE"'));
  assert.ok(inicio.includes('chave-pix-de-teste'));
  const guias = ligado.html.get('/guias/');
  assert.ok(guias.includes('rel="sponsored nofollow noopener noreferrer"') && guias.includes('link de afiliado'));
  assert.ok(ligado.html.get('/contato/').includes('mailto:contato@exemplo.com.br'));
  assert.ok(ligado.html.get('/privacidade/').includes('Google AdSense') && ligado.html.get('/privacidade/').includes('Google Analytics 4'));
  assert.ok(!ligado.html.get('/simulado-para-imprimir/').includes('class="ad-slot"'), 'página de impressão não leva anúncio');
  // Nenhum script de terceiros entra direto no HTML: só depois do consentimento, via JavaScript.
  for (const html of ligado.html.values()) assert.ok(!/<script[^>]+src="https?:/.test(html));
});

test('basePath vazio (domínio próprio) também funciona', () => {
  const raiz = gerar({ ...c.config, baseUrl: 'https://www.exemplo.com.br', basePath: '' });
  const html = raiz.html.get('/simulado/');
  assert.ok(html.includes('<link rel="canonical" href="https://www.exemplo.com.br/simulado/">'));
  assert.ok(html.includes('href="/treino/"'));
  assert.ok(!html.includes('/carteira-na-mao/'));
});

test('página 404 não é indexável e usa o basePath', () => {
  const html = padrao.site.pagina(pagina404(padrao.site, c.config));
  assert.ok(html.includes('<meta name="robots" content="noindex">'));
  assert.ok(html.includes(`href="${c.config.basePath}/"`));
});

test('nenhuma página promete aprovação nem usa selo ou contador falso', () => {
  const proibido = [/garantimos/i, /aprovação garantida/i, /\d+\s*(mil)?\s*(alunos|usuários|aprovados)/i, /site oficial do detran<\/h1>/i, /últimas vagas/i, /só hoje/i];
  for (const [caminho, html] of padrao.html) for (const re of proibido) assert.ok(!re.test(html), `${caminho} casa com ${re}`);
});
