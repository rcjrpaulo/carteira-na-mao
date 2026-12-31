// npm run check: confere o site gerado em dist/.
// - todo link e arquivo interno (href, src) aponta para algo que existe, respeitando o basePath;
// - toda âncora interna (#id) existe na página de destino;
// - toda página tem title, description, canonical, lang e um único h1, e o JSON-LD é válido;
// - o sitemap lista páginas que existem; nenhum recurso é carregado de outro domínio.
// Sai com código 1 se achar problema.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { carregarConfig, pastaDoSite } from './lib/conteudo.mjs';
import { chamadoDireto } from './lib/cli.mjs';

const listar = dir =>
  readdirSync(dir).flatMap(n => (statSync(join(dir, n)).isDirectory() ? listar(join(dir, n)) : [join(dir, n)]));

/** O site gerado em `dist`: acha o arquivo de um caminho e as âncoras de uma página. */
function abrirSite(dist, config) {
  const idsPorArquivo = new Map();
  return {
    dist,
    base: (config.basePath || '').replace(/\/$/, ''),
    origem: (config.baseUrl || '').replace(/\/$/, ''),
    arquivos: listar(dist),
    idsDe(arquivo) {
      if (!idsPorArquivo.has(arquivo))
        idsPorArquivo.set(
          arquivo,
          new Set([...readFileSync(arquivo, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))
        );
      return idsPorArquivo.get(arquivo);
    },
    /** Caminho do site (já sem basePath) -> arquivo em dist/, ou null. */
    resolver(caminho) {
      const alvo = join(dist, decodeURIComponent(caminho));
      if (caminho.endsWith('/')) return existsSync(join(alvo, 'index.html')) ? join(alvo, 'index.html') : null;
      if (existsSync(alvo) && statSync(alvo).isFile()) return alvo;
      return null;
    },
  };
}

/** Título, descrição, canonical, um único h1 e JSON-LD válido. */
function conferirSeo(html, rel, titulos, origem, erro) {
  if (!html.includes('<html lang="pt-BR"')) erro('sem lang="pt-BR"');
  const titulo = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  if (!titulo) erro('sem <title>');
  else if (titulos.has(titulo)) erro(`título repetido (igual a ${titulos.get(titulo)})`);
  else titulos.set(titulo, rel);
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) erro('sem meta description');
  if (!rel.endsWith('404.html') && !html.includes(`<link rel="canonical" href="${origem}`)) erro('sem canonical');
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) erro('deve ter exatamente um <h1>');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch {
      erro('JSON-LD inválido');
    }
  }
}

/** CSP e referrer em toda página, nenhum script, estilo ou evento embutido. */
function conferirSeguranca(html, erro) {
  if (
    !html.includes('<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;') &&
    !html.includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'self'`)
  )
    erro('sem Content-Security-Policy');
  if (!html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">')) erro('sem meta referrer');
  for (const m of html.matchAll(/<script\b([^>]*)>/g))
    if (!/type="application\/(ld\+)?json"/.test(m[1]) && !/type="module" src="/.test(m[1])) erro('script embutido');
  if (/<style[\s>]/.test(html) || /<[a-z][^>]*\sstyle="/i.test(html)) erro('estilo embutido');
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) erro('atributo de evento embutido');
}

/** Links externos em https com noopener noreferrer, e nenhum recurso carregado de outro domínio. */
function conferirExternos(html, origem, erro) {
  for (const m of html.matchAll(/<a\b([^>]*)>/g)) {
    const href = /\shref="([^"]*)"/.exec(m[1])?.[1] ?? '';
    if (!/^https?:/.test(href) || href.startsWith(`${origem}/`)) continue;
    const rel = /\srel="([^"]*)"/.exec(m[1])?.[1] ?? '';
    if (!href.startsWith('https://')) erro(`link externo sem https: ${href}`);
    if (!rel.includes('noopener') || !rel.includes('noreferrer'))
      erro(`link externo sem rel="noopener noreferrer": ${href}`);
  }
  for (const m of html.matchAll(/<(?:script|link|img|iframe)\b[^>]*\s(?:src|href)="(https?:\/\/[^"]+)"/g)) {
    if (/<link rel="canonical"/.test(m[0])) continue;
    erro(`recurso carregado de outro domínio: ${m[1]}`);
  }
}

/** Confere um href ou src. Devolve "externo", "interno" ou null (mailto, tel, data). */
function conferirEndereco(alvo, arquivo, site, erro) {
  const { base, origem, idsDe, resolver } = site;
  if (/^(mailto:|tel:|data:)/.test(alvo)) return null;
  const absolutoDoSite = alvo.startsWith(`${origem}/`) || alvo === origem;
  if (/^https?:\/\//.test(alvo) && !absolutoDoSite) return 'externo';
  if (alvo.startsWith('#')) {
    if (alvo.length > 1 && !idsDe(arquivo).has(alvo.slice(1))) erro(`âncora inexistente ${alvo}`);
    return 'interno';
  }
  // URLs absolutas do próprio site já trazem o basePath dentro da origem.
  const comecaNaOrigem = alvo.startsWith(origem);
  if (!comecaNaOrigem && !alvo.startsWith(`${base}/`)) {
    erro(`link interno fora do basePath: ${alvo}`);
    return 'interno';
  }
  const [semHash, hash] = alvo.slice(comecaNaOrigem ? origem.length : base.length).split('#');
  const destino = resolver(semHash.split('?')[0]);
  if (!destino) erro(`link quebrado: ${alvo}`);
  else if (hash && destino.endsWith('.html') && !idsDe(destino).has(hash)) erro(`âncora inexistente em ${alvo}`);
  return 'interno';
}

/** O sitemap lista exatamente as páginas que existem. Devolve quantas URLs ele tem. */
function conferirSitemap({ dist: DIST, origem, resolver }, htmls, problemas) {
  const sitemap = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (!locs.length) problemas.push('sitemap.xml vazio ou ausente');
  for (const loc of locs) {
    if (!loc.startsWith(`${origem}/`)) problemas.push(`sitemap: URL fora do baseUrl: ${loc}`);
    else if (!resolver(loc.slice(origem.length))) problemas.push(`sitemap: página inexistente: ${loc}`);
  }
  const indexaveis = htmls.filter(f => !f.endsWith('404.html')).length;
  if (locs.length !== indexaveis) problemas.push(`sitemap tem ${locs.length} URLs, mas há ${indexaveis} páginas`);
  return locs.length;
}

function conferirManifest({ dist: DIST, base, resolver }, problemas) {
  if (existsSync(join(DIST, 'manifest.webmanifest'))) {
    const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
    if (manifest.start_url !== `${base}/`) problemas.push('manifest: start_url não respeita o basePath');
    for (const icone of manifest.icons || [])
      if (!resolver(icone.src.slice(base.length))) problemas.push(`manifest: ícone inexistente ${icone.src}`);
  }
}

/** Módulos JavaScript: os imports relativos precisam existir. */
function conferirImports({ dist: DIST, arquivos }, problemas) {
  for (const js of arquivos.filter(f => f.endsWith('.js'))) {
    for (const m of readFileSync(js, 'utf8').matchAll(/from\s+['"](\.\/[^'"?]+)(?:\?[^'"]*)?['"]/g)) {
      if (!existsSync(join(js, '..', m[1]))) problemas.push(`${js.slice(DIST.length)}: import inexistente ${m[1]}`);
    }
  }
}

/** Confere o site gerado na pasta `dist`. Devolve { problemas, paginas, links, externos, urlsNoSitemap }. */
export function conferir(DIST, config) {
  const site = abrirSite(DIST, config);
  const htmls = site.arquivos.filter(f => f.endsWith('.html'));
  const problemas = [];
  const total = { interno: 0, externo: 0 };
  const titulos = new Map();
  for (const arquivo of htmls) {
    const html = readFileSync(arquivo, 'utf8');
    const rel = arquivo.slice(DIST.length);
    const erro = msg => problemas.push(`${rel}: ${msg}`);
    conferirSeo(html, rel, titulos, site.origem, erro);
    conferirSeguranca(html, erro);
    conferirExternos(html, site.origem, erro);
    for (const m of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
      const tipo = conferirEndereco(m[2].replace(/&amp;/g, '&'), arquivo, site, erro);
      if (tipo) total[tipo]++;
    }
  }

  const urlsNoSitemap = conferirSitemap(site, htmls, problemas);
  for (const obrigatorio of [
    '_headers',
    'robots.txt',
    'manifest.webmanifest',
    '404.html',
    'favicon.svg',
    'favicon.ico',
    'og.png',
    'dados/banco.json',
    'assets/css/site.css',
  ]) {
    if (!existsSync(join(DIST, obrigatorio))) problemas.push(`falta ${obrigatorio}`);
  }
  conferirManifest(site, problemas);
  conferirImports(site, problemas);
  return { problemas, paginas: htmls.length, links: total.interno, externos: total.externo, urlsNoSitemap };
}

if (chamadoDireto(import.meta.url)) {
  const dist = pastaDoSite();
  if (!existsSync(dist)) {
    console.error('dist/ não existe. Rode "npm run build" antes.');
    process.exit(1);
  }
  const r = conferir(dist, carregarConfig());
  const { problemas } = r;
  console.log(
    `Páginas: ${r.paginas}. Links e arquivos internos conferidos: ${r.links}. Links externos (não visitados): ${r.externos}. URLs no sitemap: ${r.urlsNoSitemap}.`
  );
  if (problemas.length) {
    for (const p of problemas.slice(0, 80)) console.error(`PROBLEMA ${p}`);
    if (problemas.length > 80) console.error(`... e mais ${problemas.length - 80}.`);
    console.error(`\n${problemas.length} problema(s).`);
    process.exit(1);
  }
  console.log(
    'Nenhum link quebrado, nenhum problema de SEO básico, CSP e links externos conferidos em todas as páginas.'
  );
}
