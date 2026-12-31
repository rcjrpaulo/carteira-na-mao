// Scripts de linha de comando: build, conferência do site gerado e validador. O site é gerado uma
// vez só, em uma pasta temporária; dist/ não é lido nem alterado.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BuildInterrompido, construir, dadosDoBanco } from '../scripts/build.mjs';
import { conferir } from '../scripts/check-links.mjs';
import { validar } from '../scripts/validar.mjs';
import { criarServidor } from '../scripts/servir.mjs';
import { chamadoDireto } from '../scripts/lib/cli.mjs';
import { carregarConteudo, carregarLicencas, pastaDoSite, RAIZ } from '../scripts/lib/conteudo.mjs';

const c = carregarConteudo();
let pasta;
let dist;
const nova = nome => join(pasta, nome);
const rodar = (script, env = {}) => {
  const r = spawnSync(process.execPath, [join(RAIZ, 'scripts', script)], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
  return { codigo: r.status, saida: r.stdout, erro: r.stderr };
};
const trocar = (lista, i, mudancas) => lista.map((x, j) => (j === i ? { ...x, ...mudancas } : x));

before(() => {
  pasta = mkdtempSync(join(tmpdir(), 'cnm-teste-'));
  dist = nova('site');
});
after(() => rmSync(pasta, { recursive: true, force: true }));

test('build pela linha de comando gera o site completo, sem deixar resto do build anterior', () => {
  mkdirSync(dist);
  writeFileSync(join(dist, 'velho.html'), 'x');
  const r = rodar('build.mjs', { CNM_DIST: dist });
  assert.equal(r.codigo, 0, r.erro);
  assert.match(r.saida, /Build pronto em \d+ ms: \d+ páginas HTML/);
  assert.match(r.erro, /ATENÇÃO {2}"emailContato" está vazio/);
  assert.equal(existsSync(join(dist, 'velho.html')), false);
  const dados = JSON.parse(readFileSync(join(dist, 'dados', 'banco.json'), 'utf8'));
  assert.deepEqual(dados, JSON.parse(JSON.stringify(dadosDoBanco(c, dados.versao))));
  assert.ok(
    readFileSync(join(dist, 'assets', 'js', 'simulado.js'), 'utf8').includes(`from './comum.js?v=${dados.versao}'`),
    'os módulos importam a versão certa'
  );
  assert.equal(existsSync(join(dist, '.well-known')), false, 'sem e-mail não há security.txt');
});

test('check pela linha de comando aprova o site recém-gerado', () => {
  const r = rodar('check-links.mjs', { CNM_DIST: dist });
  assert.equal(r.codigo, 0, r.erro);
  assert.match(r.saida, /Nenhum link quebrado/);
});

test('check pela linha de comando sai com erro se não há site ou se há problema', () => {
  const semSite = rodar('check-links.mjs', { CNM_DIST: nova('nao-existe') });
  assert.equal(semSite.codigo, 1);
  assert.match(semSite.erro, /Rode "npm run build" antes/);
  const vazio = nova('vazio');
  mkdirSync(vazio);
  for (let i = 0; i < 12; i++) writeFileSync(join(vazio, `p${i}.html`), '<p>nada</p>');
  const r = rodar('check-links.mjs', { CNM_DIST: vazio });
  assert.equal(r.codigo, 1);
  assert.equal(r.erro.match(/^PROBLEMA /gm).length, 80, 'mostra só os 80 primeiros');
  assert.match(r.erro, /\.\.\. e mais \d+\./);
  writeFileSync(join(vazio, 'so-um.txt'), '');
  for (let i = 1; i < 12; i++) rmSync(join(vazio, `p${i}.html`));
  const curto = rodar('check-links.mjs', { CNM_DIST: vazio });
  assert.equal(curto.codigo, 1);
  assert.doesNotMatch(curto.erro, /e mais/);
});

test('check aponta cada tipo de problema de uma página adulterada', () => {
  const ruim = nova('ruim');
  cpSync(dist, ruim, { recursive: true });
  const editar = (arquivo, mudar) =>
    writeFileSync(join(ruim, arquivo), mudar(readFileSync(join(ruim, arquivo), 'utf8')));
  const base = c.config.basePath;
  const origem = c.config.baseUrl;
  editar('sobre/index.html', () => '<html><body><style>a{}</style><p onclick="x()">oi</p></body></html>');
  editar('termos/index.html', h =>
    h
      .replace('<h1>', '<script>alert(1)</script><script type="application/ld+json">{ruim</script><h1>')
      .replace(
        '</main>',
        [
          '<a href="http://exemplo.com.br/">sem https</a>',
          '<a>sem destino</a>',
          '<a href="https://exemplo.com.br/" rel="noopener">sem noreferrer</a>',
          '<img src="https://exemplo.com.br/x.png">',
          '<a href="mailto:contato@exemplo.com.br" rel="noopener noreferrer">e-mail</a>',
          '<a href="#nao-existe">âncora</a><a href="#">topo</a>',
          '<a href="/outro-site/">fora</a>',
          `<a href="${base}/nao-existe/">quebrado</a><a href="${base}/nao-existe.png">quebrado</a>`,
          `<a href="${base}/privacidade/#nada">âncora de outra página</a>`,
          `<a href="${origem}/sobre/">absoluto</a></main>`,
        ].join('')
      )
  );
  editar('contato/index.html', h =>
    h.replace(
      /<title>[^<]*<\/title>/,
      /<title>[^<]*<\/title>/.exec(readFileSync(join(dist, 'detran', 'index.html'), 'utf8'))[0]
    )
  );
  editar('sitemap.xml', x =>
    x.replace(
      '</urlset>',
      `<url><loc>https://exemplo.com.br/</loc></url><url><loc>${origem}/sumiu/</loc></url></urlset>`
    )
  );
  editar('manifest.webmanifest', m =>
    JSON.stringify({ ...JSON.parse(m), start_url: '/', icons: [{ src: `${base}/sumiu.png` }] })
  );
  editar('assets/js/treino.js', j => `${j}\nimport { x } from './sumiu.js?v=1';`);
  rmSync(join(ruim, 'og.png'));
  const { problemas } = conferir(ruim, c.config);
  for (const esperado of [
    '/sobre/index.html: sem lang="pt-BR"',
    '/sobre/index.html: sem <title>',
    '/sobre/index.html: sem meta description',
    '/sobre/index.html: sem canonical',
    '/sobre/index.html: deve ter exatamente um <h1>',
    '/sobre/index.html: sem Content-Security-Policy',
    '/sobre/index.html: sem meta referrer',
    '/sobre/index.html: estilo embutido',
    '/sobre/index.html: atributo de evento embutido',
    '/termos/index.html: script embutido',
    '/termos/index.html: JSON-LD inválido',
    '/termos/index.html: link externo sem https: http://exemplo.com.br/',
    '/termos/index.html: link externo sem rel="noopener noreferrer": https://exemplo.com.br/',
    '/termos/index.html: recurso carregado de outro domínio: https://exemplo.com.br/x.png',
    '/termos/index.html: âncora inexistente #nao-existe',
    '/termos/index.html: link interno fora do basePath: /outro-site/',
    `/termos/index.html: link quebrado: ${base}/nao-existe/`,
    `/termos/index.html: link quebrado: ${base}/nao-existe.png`,
    `/termos/index.html: âncora inexistente em ${base}/privacidade/#nada`,
    'sitemap: URL fora do baseUrl: https://exemplo.com.br/',
    `sitemap: página inexistente: ${origem}/sumiu/`,
    'falta og.png',
    'manifest: start_url não respeita o basePath',
    `manifest: ícone inexistente ${base}/sumiu.png`,
    '/assets/js/treino.js: import inexistente ./sumiu.js',
  ])
    assert.ok(problemas.includes(esperado), `faltou: ${esperado}`);
  assert.ok(problemas.some(p => p.includes('título repetido')));
  assert.ok(problemas.some(p => /^sitemap tem \d+ URLs, mas há \d+ páginas$/.test(p)));
  assert.ok(!problemas.some(p => p.includes(`${origem}/sobre/`)), 'link absoluto do próprio site é resolvido');
});

test('check em pasta quase vazia acusa os arquivos obrigatórios que faltam', () => {
  const quase = nova('quase');
  mkdirSync(quase);
  writeFileSync(join(quase, 'manifest.webmanifest'), '{"start_url":"/"}');
  const { problemas } = conferir(quase, {});
  assert.ok(problemas.includes('sitemap.xml vazio ou ausente'));
  assert.ok(problemas.includes('falta robots.txt'));
  assert.ok(!problemas.some(p => p.startsWith('manifest:')));
});

test('build com anúncios, e-mail e domínio próprio: security.txt, _headers e links na raiz', t => {
  t.mock.method(console, 'log', () => {});
  const aviso = t.mock.method(console, 'warn', () => {});
  const destino = nova('ligado');
  const config = {
    ...c.config,
    baseUrl: 'https://www.exemplo.com.br',
    basePath: '',
    emailContato: 'contato@exemplo.com.br',
    adsenseClient: 'ca-pub-0000000000000000',
    ga4Id: 'G-TESTE12345',
  };
  construir({ dist: destino, conteudo: { ...c, config }, pastaStatic: nova('sem-static') });
  assert.match(
    readFileSync(join(destino, '.well-known', 'security.txt'), 'utf8'),
    /^Contact: mailto:contato@exemplo\.com\.br\n/
  );
  assert.match(readFileSync(join(destino, '_headers'), 'utf8'), /googlesyndication/);
  assert.equal(JSON.parse(readFileSync(join(destino, 'manifest.webmanifest'), 'utf8')).start_url, '/');
  assert.ok(
    aviso.mock.calls.some(x => /falta static\/og\.png/.test(x.arguments[0])),
    'avisa que faltam as imagens'
  );
  assert.ok(!aviso.mock.calls.some(x => /ATENÇÃO/.test(x.arguments[0])));
});

test('build recusa configuração, endereço e licença fora do formato, antes de escrever', () => {
  const destino = nova('recusado');
  const licencas = { ...c.licencas, 'A-1': { pagina: 'javascript:alert(1)' }, 'A-2': {} };
  assert.throws(
    () =>
      construir({
        dist: destino,
        conteudo: {
          ...c,
          config: { ...c.config, adsenseClient: '"><script>' },
          estados: trocar(c.estados, 0, { url: 'http://exemplo.gov.br' }),
          licencas,
        },
      }),
    e => {
      assert.ok(e instanceof BuildInterrompido);
      assert.match(
        e.erros.join('\n'),
        /adsenseClient[\s\S]*"url" deve ser https[\s\S]*LICENCAS\.json \[A-1\][\s\S]*LICENCAS\.json \[A-2\]/
      );
      return true;
    }
  );
  assert.equal(existsSync(destino), false);
});

test('build pela linha de comando com configuração inválida lista os erros e sai com 1', () => {
  const config = nova('config.json');
  writeFileSync(config, JSON.stringify({ ...c.config, baseUrl: 'http://exemplo.com.br' }));
  const r = rodar('build.mjs', { CNM_DIST: nova('recusado'), CNM_CONFIG: config });
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /ERRO {3}site\.config\.json: "baseUrl"[\s\S]*Build interrompido: corrija a configuração\./);
});

test('build recusa banco com erro e guia com link para página que não existe', () => {
  const destino = nova('recusado');
  const bancos = trocar(c.bancos, 0, { questoes: trocar(c.bancos[0].questoes, 0, { explicacao: 'curta' }) });
  assert.throws(
    () => construir({ dist: destino, conteudo: { ...c, bancos } }),
    e => e.erros.length === 1 && /1 erro\(s\) de conteúdo/.test(e.message)
  );
  assert.equal(existsSync(destino), false);
  const guias = trocar(c.guias, 0, { texto: c.guias[0].texto.replace('## Fontes', '[x](/nao-existe/)\n\n## Fontes') });
  assert.throws(
    () => construir({ dist: destino, conteudo: { ...c, guias } }),
    e => /página que não existe: \/nao-existe\//.test(e.erros.join()) && e.message === 'Build interrompido.'
  );
});

test('build recusa caminho, título ou descrição repetidos, descrição curta e placa com SVG perigoso', () => {
  const com = mudancas => () => construir({ dist: nova('recusado'), conteudo: { ...c, ...mudancas } });
  const guia = (i, chave, valor) =>
    trocar(c.guias, i, { texto: c.guias[i].texto.replace(new RegExp(`^${chave}: .*$`, 'm'), `${chave}: ${valor}`) });
  const campo = (i, chave) => new RegExp(`^${chave}: (.*)$`, 'm').exec(c.guias[i].texto)[1];
  assert.throws(com({ guias: [...c.guias, c.guias[0]] }), /Caminho repetido: \/guias\//);
  assert.throws(com({ guias: guia(1, 'titulo', campo(0, 'titulo')) }), /Título repetido em/);
  assert.throws(com({ guias: guia(1, 'descricao', campo(0, 'descricao')) }), /Descrição repetida em/);
  assert.throws(com({ guias: guia(1, 'descricao', 'Curta.') }), /Descrição curta demais em/);
  const i = c.placas.findIndex(p => p.origem === 'codigo');
  assert.throws(com({ placas: trocar(c.placas, i, { nome: '<script>' }) }), /SVG com conteúdo não permitido/);
});

test('validar: aprova o banco real, reprova com a lista de erros e aguenta banco vazio', t => {
  const log = t.mock.method(console, 'log', () => {});
  const erro = t.mock.method(console, 'error', () => {});
  const escrito = m => m.mock.calls.map(x => x.arguments[0]).join('\n');
  assert.equal(validar(c), true);
  assert.match(escrito(log), new RegExp(`Questões: ${c.questoes.length}\\n[\\s\\S]*Tudo certo: 0 erros`));
  const guias = trocar(c.guias, 0, { texto: c.guias[0].texto.replace(/^descricao: .*$/m, 'descricao: Curta.') });
  assert.equal(validar({ ...c, bancos: [], guias }), false);
  assert.match(escrito(log), /AVISO {2}guias\//);
  assert.match(escrito(erro), /ERRO {3}Módulo/);
  assert.match(escrito(erro), /erro\(s\)\. Corrija antes de publicar\./);
});

test('validar pela linha de comando sai com 0 no banco real', () => {
  const r = rodar('validar.mjs');
  assert.equal(r.codigo, 0, r.erro);
  assert.match(r.saida, /Tudo certo/);
});

test('conteúdo: licença sem arquivo é ignorada; questão de módulo desconhecido vai para o fim', () => {
  const raiz = nova('conteudo');
  cpSync(join(RAIZ, 'conteudo'), join(raiz, 'conteudo'), { recursive: true });
  cpSync(join(RAIZ, 'site.config.json'), join(raiz, 'site.config.json'));
  const questoes = join(raiz, 'conteudo', 'questoes');
  const doModulo = f => JSON.parse(readFileSync(join(questoes, f), 'utf8'));
  const [primeiro] = readdirSync(questoes);
  writeFileSync(
    join(questoes, 'aaa.json'),
    JSON.stringify([
      { ...doModulo(primeiro)[0], id: 'aaa-002', modulo: 'aaa' },
      { ...doModulo(primeiro)[0], id: 'aaa-001', modulo: 'aaa' },
    ])
  );
  const licencas = join(raiz, 'conteudo', 'placas', 'LICENCAS.json');
  const [codigo, item] = Object.entries(c.licencas)[0];
  rmSync(join(raiz, 'conteudo', 'placas', 'commons', item.arquivo));
  const lido = carregarConteudo(raiz);
  assert.deepEqual(
    lido.questoes.slice(-2).map(q => q.id),
    ['aaa-001', 'aaa-002']
  );
  assert.equal(codigo in lido.licencas, false);
  assert.equal(Object.keys(lido.licencas).length, Object.keys(c.licencas).length - 1);
  writeFileSync(licencas, '{}');
  assert.deepEqual(carregarLicencas(raiz), {});
  rmSync(licencas);
  assert.deepEqual(carregarLicencas(raiz), {});
});

test('chamadoDireto só é verdade para o próprio script', () => {
  const url = new URL('../scripts/validar.mjs', import.meta.url).href;
  assert.equal(chamadoDireto(url, join(RAIZ, 'scripts', 'validar.mjs')), true);
  assert.equal(chamadoDireto(url, join(RAIZ, 'scripts', 'build.mjs')), false);
  assert.equal(chamadoDireto(url, ''), false);
});

test('servidor local: não sai da pasta do site, só aceita leitura e manda os cabeçalhos de segurança', async t => {
  const servidor = criarServidor({ dist, basePath: c.config.basePath });
  await new Promise(ok => servidor.listen(0, '127.0.0.1', ok));
  t.after(() => servidor.close());
  const pedir = (caminho, opcoes) =>
    fetch(`http://127.0.0.1:${servidor.address().port}${caminho}`, { redirect: 'manual', ...opcoes });
  const base = c.config.basePath;
  const inicio = await pedir(`${base}/`);
  assert.equal(inicio.status, 200);
  assert.equal(inicio.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await inicio.text(), /<html lang="pt-BR"/);
  assert.equal((await pedir('/')).headers.get('location'), `${base}/`);
  assert.equal((await pedir(`${base}/treino?m=x`)).headers.get('location'), `${base}/treino/?m=x`);
  assert.equal((await pedir(`${base}/`, { method: 'POST' })).status, 405);
  for (const fora of [`${base}/..%2f..%2fpackage.json`, '/outro/', `${base}/nao-existe`])
    assert.equal((await pedir(fora)).status, 404, fora);
});

test('pastaDoSite: dist/ por padrão, ou a pasta indicada em CNM_DIST', () => {
  assert.equal(pastaDoSite({}), join(RAIZ, 'dist'));
  assert.equal(pastaDoSite({ CNM_DIST: '/x' }), '/x');
});

test('build pela linha de comando não esconde erro inesperado', () => {
  const r = rodar('build.mjs', { CNM_DIST: nova('recusado'), CNM_CONFIG: nova('nao-existe.json') });
  assert.equal(r.codigo, 1);
  assert.match(r.erro, /ENOENT/);
});

test('em uma cópia do projeto com banco quebrado, validar e build saem com 1 e listam o erro; aviso não impede', () => {
  const copia = nova('copia');
  for (const item of ['scripts', 'src', 'conteudo', 'static', 'site.config.json', 'package.json'])
    cpSync(join(RAIZ, item), join(copia, item), { recursive: true });
  const rodarCopia = script => spawnSync(process.execPath, [join(copia, 'scripts', script)], { encoding: 'utf8' });
  const guia = join(copia, 'conteudo', 'guias', `${c.guias[0].slug}.md`);
  writeFileSync(
    guia,
    c.guias[0].texto.replace(
      /^descricao: .*$/m,
      'descricao: Descrição com cinquenta letras ou mais, mas curta para o Google.'
    )
  );
  const comAviso = rodarCopia('build.mjs');
  assert.equal(comAviso.status, 0, comAviso.stderr);
  assert.match(comAviso.stdout, /AVISO {2}guias\//);
  const banco = join(copia, 'conteudo', 'questoes', c.bancos[0].arquivo);
  writeFileSync(banco, JSON.stringify(trocar(c.bancos[0].questoes, 0, { base: '' })));
  for (const script of ['validar.mjs', 'build.mjs']) {
    const r = rodarCopia(script);
    assert.equal(r.status, 1, script);
    assert.match(r.stderr, /ERRO {3}.*base legal ausente/, script);
  }
});

test('build mostra os avisos de conteúdo sem interromper', t => {
  const log = t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'warn', () => {});
  const guias = trocar(c.guias, 0, {
    texto: c.guias[0].texto.replace(
      /^descricao: .*$/m,
      'descricao: Descrição com cinquenta letras ou mais, mas curta para o Google.'
    ),
  });
  construir({ dist: nova('com-aviso'), conteudo: { ...c, guias } });
  assert.ok(log.mock.calls.some(x => /^AVISO {2}guias\//.test(x.arguments[0])));
});
