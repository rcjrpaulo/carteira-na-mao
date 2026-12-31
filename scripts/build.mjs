// npm run build: gera o site estático em dist/.
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  readdirSync,
  existsSync,
  copyFileSync,
  statSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { carregarConteudo, pastaDoSite, RAIZ } from './lib/conteudo.mjs';
import { chamadoDireto } from './lib/cli.mjs';
import { validarBanco, validarGuias } from './lib/validacao.mjs';
import { criarSite } from './lib/layout.mjs';
import { gerarPaginas, pagina404 } from './lib/paginas.mjs';
import { desenharPlaca } from '../src/placas.mjs';
import { validarConfig, arquivoHeaders, securityTxt, urlHttps } from './lib/seguranca.mjs';
import { problemasDoSvg } from './lib/svg.mjs';

/** Build recusado por erro de configuração ou de conteúdo. `erros` traz a lista. */
export class BuildInterrompido extends Error {
  constructor(erros, final = '') {
    super(final || 'Build interrompido.');
    this.erros = erros;
    this.final = final;
  }
}

function listar(dir) {
  return readdirSync(dir).flatMap(nome => {
    const caminho = join(dir, nome);
    return statSync(caminho).isDirectory() ? listar(caminho) : [caminho];
  });
}

/** Dados que o navegador carrega (dados/banco.json). */
export function dadosDoBanco(c, versao) {
  return {
    versao,
    prova: {
      questoes: c.prova.questoes,
      acertos: c.prova.acertos,
      minutos: c.prova.minutos,
      alternativas: c.prova.alternativas,
      distribuicao: c.prova.distribuicao,
    },
    modulos: c.modulos.map(m => ({ id: m.id, nome: m.nome, temas: m.temas.map(t => ({ id: t.id, nome: t.nome })) })),
    questoes: c.questoes,
    placas: c.placas.map(p => ({
      codigo: p.codigo,
      slug: p.slug,
      nome: p.nome,
      tipo: p.tipo,
      significado: p.significado,
      exemplo: Boolean(p.exemplo),
    })),
  };
}

/** Configuração e dados que viram links: nada fora do formato esperado entra no site. */
function conferirConfiguracao(c) {
  const { erros, avisos } = validarConfig(c.config);
  const errosDados = [];
  for (const e of c.estados) if (!urlHttps(e.url)) errosDados.push(`estados.json [${e.uf}]: "url" deve ser https.`);
  for (const [codigo, l] of Object.entries(c.licencas))
    if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(l.pagina || ''))
      errosDados.push(`LICENCAS.json [${codigo}]: "pagina" deve ser uma página de arquivo do Wikimedia Commons.`);
  if (erros.length || errosDados.length) {
    throw new BuildInterrompido([...erros, ...errosDados], 'Build interrompido: corrija a configuração.');
  }
  return avisos;
}

/** O build não publica banco nem guia com erro. Devolve os avisos. */
function conferirConteudo(c) {
  const banco = validarBanco({
    bancos: c.bancos,
    modulos: c.modulos,
    prova: c.prova,
    codigosPlacas: new Set(c.placas.map(p => p.codigo)),
  });
  const guias = validarGuias(c.guias);
  const erros = [...banco.erros, ...guias.erros];
  if (erros.length) {
    throw new BuildInterrompido(
      erros,
      `Build interrompido: ${erros.length} erro(s) de conteúdo. Rode "npm run validar".`
    );
  }
  return [...banco.avisos, ...guias.avisos];
}

/** Versão dos arquivos (para o navegador não usar cache velho): muda com o código, o conteúdo ou a configuração. */
function calcularVersao(config) {
  const hash = createHash('sha1');
  for (const arquivo of [...listar(join(RAIZ, 'src')), ...listar(join(RAIZ, 'conteudo'))].sort())
    hash.update(readFileSync(arquivo));
  hash.update(JSON.stringify(config));
  return hash.digest('hex').slice(0, 10);
}

/** Escreve as páginas, recusando caminho, título ou descrição repetidos. Devolve os caminhos. */
function escreverPaginas(paginas, site, escrever) {
  const titulos = new Map();
  const descricoes = new Map();
  const caminhos = new Set();
  for (const p of paginas) {
    if (caminhos.has(p.caminho)) throw new Error(`Caminho repetido: ${p.caminho}`);
    caminhos.add(p.caminho);
    if (titulos.has(p.titulo))
      throw new Error(`Título repetido em ${p.caminho} e ${titulos.get(p.titulo)}: "${p.titulo}"`);
    titulos.set(p.titulo, p.caminho);
    if (descricoes.has(p.descricao))
      throw new Error(`Descrição repetida em ${p.caminho} e ${descricoes.get(p.descricao)}`);
    descricoes.set(p.descricao, p.caminho);
    if (!p.descricao || p.descricao.length < 50) throw new Error(`Descrição curta demais em ${p.caminho}`);
    escrever(join(p.caminho, 'index.html'), site.pagina(p));
  }
  return caminhos;
}

function escreverPlacas(c, escrever) {
  for (const p of c.placas) {
    const svg =
      p.origem === 'codigo'
        ? desenharPlaca(p.codigo, p.nome)
        : readFileSync(join(RAIZ, 'conteudo', 'placas', 'commons', c.licencas[p.codigo].arquivo), 'utf8');
    const problemas = problemasDoSvg(svg);
    if (problemas.length)
      throw new Error(
        `Placa ${p.codigo}: SVG com conteúdo não permitido (${problemas.join(', ')}). Reimporte com scripts/importar-placas.mjs.`
      );
    escrever(`assets/placas/${p.slug}.svg`, svg);
  }
}

/** CSS e JS. Os módulos .mjs viram .js, com a versão nos imports. */
function escreverCodigo(versao, escrever) {
  escrever('assets/css/site.css', readFileSync(join(RAIZ, 'src', 'css', 'site.css'), 'utf8'));
  for (const nome of readdirSync(join(RAIZ, 'src', 'js')).filter(f => f.endsWith('.mjs'))) {
    const codigo = readFileSync(join(RAIZ, 'src', 'js', nome), 'utf8').replace(
      /(from\s+['"]\.\/[\w-]+)\.mjs(['"])/g,
      `$1.js?v=${versao}$2`
    );
    escrever(`assets/js/${nome.replace(/\.mjs$/, '.js')}`, codigo);
  }
}

/** Favicon, imagem de compartilhamento e ícones. */
function copiarEstaticos(pastaStatic, dist) {
  if (existsSync(pastaStatic))
    for (const arquivo of listar(pastaStatic)) {
      const rel = arquivo.slice(pastaStatic.length + 1);
      mkdirSync(dirname(join(dist, rel)), { recursive: true });
      copyFileSync(arquivo, join(dist, rel));
    }
  for (const obrigatorio of [
    'og.png',
    'favicon.svg',
    'favicon.ico',
    'icone-180.png',
    'icone-192.png',
    'icone-512.png',
  ]) {
    if (!existsSync(join(dist, obrigatorio)))
      console.warn(`AVISO  falta static/${obrigatorio} (rode "npm run og" para gerar as imagens).`);
  }
}

function manifesto(site) {
  return {
    name: site.config.nome,
    short_name: site.config.nome,
    description: 'Simulados e estudo para a prova teórica da CNH.',
    lang: 'pt-BR',
    start_url: site.u('/'),
    scope: site.u('/'),
    display: 'standalone',
    background_color: '#f6f4ee',
    theme_color: '#1f2a37',
    icons: [
      { src: site.u('/icone-192.png'), sizes: '192x192', type: 'image/png' },
      { src: site.u('/icone-512.png'), sizes: '512x512', type: 'image/png' },
      { src: site.u('/favicon.svg'), sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}

function sitemap(paginas, guias, site) {
  const dataDe = new Map(guias.map(g => [`/guias/${g.slug}/`, g.dados.atualizado]));
  const prioridade = caminho =>
    caminho === '/'
      ? '1.0'
      : /^\/(simulado|treino|placas|guias|questoes|assuntos)\/$/.test(caminho)
        ? '0.9'
        : caminho.startsWith('/guias/')
          ? '0.8'
          : '0.6';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paginas
    .filter(p => !p.noindex)
    .map(
      p =>
        `<url><loc>${site.abs(p.caminho)}</loc><lastmod>${dataDe.get(p.caminho) || site.conferidoEm}</lastmod><priority>${prioridade(p.caminho)}</priority></url>`
    )
    .join('\n')}\n</urlset>\n`;
}

function mostrarAvisosDeConfiguracao(avisos) {
  if (avisos.length) {
    const linha = '!'.repeat(78);
    console.warn(`\n${linha}`);
    for (const a of avisos) console.warn(`ATENÇÃO  ${a}`);
    console.warn(`${linha}\n`);
  }
}

/** Gera o site em `dist`, apagando o que havia lá. Lança BuildInterrompido se algo não confere. */
export function construir({ dist, conteudo: c = carregarConteudo(), pastaStatic = join(RAIZ, 'static') }) {
  const inicio = Date.now();
  const avisosDeConfig = conferirConfiguracao(c);
  const avisosDeConteudo = conferirConteudo(c);
  const versao = calcularVersao(c.config);
  const site = criarSite(c.config, versao, c.prova.conferidoEm);
  const escrever = (relativo, dados) => {
    const destino = join(dist, relativo);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, dados);
  };

  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });

  const { paginas, guias } = gerarPaginas(c, site);
  const caminhos = escreverPaginas(paginas, site, escrever);
  // Links internos dos guias precisam existir.
  const links = validarGuias(c.guias, caminhos);
  if (links.erros.length) throw new BuildInterrompido(links.erros);
  escrever('404.html', site.pagina(pagina404(site)));

  escrever('dados/banco.json', JSON.stringify(dadosDoBanco(c, versao)));
  escreverPlacas(c, escrever);
  escreverCodigo(versao, escrever);
  copiarEstaticos(pastaStatic, dist);

  escrever('manifest.webmanifest', JSON.stringify(manifesto(site), null, 2));
  escrever('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
  escrever('sitemap.xml', sitemap(paginas, guias, site));
  escrever('.nojekyll', '');

  // Segurança: cabeçalhos para hospedagens que leem _headers e security.txt.
  escrever('_headers', arquivoHeaders(c.config));
  const seguranca = securityTxt(c.config);
  if (seguranca) escrever('.well-known/security.txt', seguranca);

  const total = listar(dist).filter(f => f.endsWith('.html')).length;
  console.log(
    `Build pronto em ${Date.now() - inicio} ms: ${total} páginas HTML, ${c.questoes.length} questões, ${c.placas.length} placas, ${guias.length} guias. Versão ${versao}.`
  );
  for (const a of avisosDeConteudo) console.log(`AVISO  ${a}`);
  mostrarAvisosDeConfiguracao(avisosDeConfig);
}

if (chamadoDireto(import.meta.url)) {
  try {
    construir({ dist: pastaDoSite() });
  } catch (erro) {
    if (!(erro instanceof BuildInterrompido)) throw erro;
    for (const e of erro.erros) console.error(`ERRO   ${e}`);
    if (erro.final) console.error(`\n${erro.final}`);
    process.exit(1);
  }
}
