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

/** Confere o site gerado na pasta `dist`. Devolve { problemas, paginas, links, externos, urlsNoSitemap }. */
export function conferir(DIST, config) {
  const base = (config.basePath || '').replace(/\/$/, '');
  const origem = (config.baseUrl || '').replace(/\/$/, '');
  const listar = dir =>
    readdirSync(dir).flatMap(n => (statSync(join(dir, n)).isDirectory() ? listar(join(dir, n)) : [join(dir, n)]));
  const arquivos = listar(DIST);
  const htmls = arquivos.filter(f => f.endsWith('.html'));
  const problemas = [];
  const idsPorArquivo = new Map();
  const idsDe = arquivo => {
    if (!idsPorArquivo.has(arquivo))
      idsPorArquivo.set(
        arquivo,
        new Set([...readFileSync(arquivo, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]))
      );
    return idsPorArquivo.get(arquivo);
  };

  /** Caminho do site (já sem basePath) -> arquivo em dist/, ou null. */
  function resolver(caminho) {
    const alvo = join(DIST, decodeURIComponent(caminho));
    if (caminho.endsWith('/')) return existsSync(join(alvo, 'index.html')) ? join(alvo, 'index.html') : null;
    if (existsSync(alvo) && statSync(alvo).isFile()) return alvo;
    return null;
  }

  let links = 0;
  let externos = 0;
  const titulos = new Map();
  for (const arquivo of htmls) {
    const html = readFileSync(arquivo, 'utf8');
    const rel = arquivo.slice(DIST.length);
    const erro = msg => problemas.push(`${rel}: ${msg}`);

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
    // Segurança: CSP em toda página, nenhum script/estilo embutido, links externos com noopener noreferrer.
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

    for (const m of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
      const alvo = m[2].replace(/&amp;/g, '&');
      if (/^(mailto:|tel:|data:)/.test(alvo)) continue;
      if (/^https?:\/\//.test(alvo)) {
        if (!alvo.startsWith(`${origem}/`) && alvo !== origem) {
          externos++;
          continue;
        }
      }
      links++;
      if (alvo.startsWith('#')) {
        if (alvo.length > 1 && !idsDe(arquivo).has(alvo.slice(1))) erro(`âncora inexistente ${alvo}`);
        continue;
      }
      let caminho = alvo.startsWith(origem) ? alvo.slice(origem.length) : alvo;
      if (alvo.startsWith(origem)) caminho = base + caminho; // URLs absolutas do próprio site já vêm sem basePath duplicado
      if (!alvo.startsWith(origem) && !caminho.startsWith(`${base}/`)) {
        erro(`link interno fora do basePath: ${alvo}`);
        continue;
      }
      const [semHash, hash] = caminho.slice(base.length).split('#');
      const semQuery = semHash.split('?')[0];
      const destino = resolver(semQuery);
      if (!destino) erro(`link quebrado: ${alvo}`);
      else if (hash && destino.endsWith('.html') && !idsDe(destino).has(hash)) erro(`âncora inexistente em ${alvo}`);
    }
  }

  // Sitemap, robots e manifest.
  const sitemap = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (!locs.length) problemas.push('sitemap.xml vazio ou ausente');
  for (const loc of locs) {
    if (!loc.startsWith(`${origem}/`)) problemas.push(`sitemap: URL fora do baseUrl: ${loc}`);
    else if (!resolver(loc.slice(origem.length))) problemas.push(`sitemap: página inexistente: ${loc}`);
  }
  const indexaveis = htmls.filter(f => !f.endsWith('404.html')).length;
  if (locs.length !== indexaveis) problemas.push(`sitemap tem ${locs.length} URLs, mas há ${indexaveis} páginas`);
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
  if (existsSync(join(DIST, 'manifest.webmanifest'))) {
    const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
    if (manifest.start_url !== `${base}/`) problemas.push('manifest: start_url não respeita o basePath');
    for (const icone of manifest.icons || [])
      if (!resolver(icone.src.slice(base.length))) problemas.push(`manifest: ícone inexistente ${icone.src}`);
  }
  // Módulos JavaScript: os imports relativos precisam existir.
  for (const js of arquivos.filter(f => f.endsWith('.js'))) {
    for (const m of readFileSync(js, 'utf8').matchAll(/from\s+['"](\.\/[^'"?]+)(?:\?[^'"]*)?['"]/g)) {
      if (!existsSync(join(js, '..', m[1]))) problemas.push(`${js.slice(DIST.length)}: import inexistente ${m[1]}`);
    }
  }
  return { problemas, paginas: htmls.length, links, externos, urlsNoSitemap: locs.length };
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
