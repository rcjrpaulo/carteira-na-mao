// npm run check: checks the site generated in dist/.
// - every internal link and file (href, src) points to something that exists, respecting the basePath;
// - every internal anchor (#id) exists on the target page;
// - every page has title, description, canonical, lang and a single h1, and the JSON-LD is valid;
// - the sitemap lists pages that exist; no resource is loaded from another domain.
// Exits with code 1 if it finds a problem.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig, siteFolder } from './lib/content.mjs';
import { calledDirectly } from './lib/cli.mjs';

const listFiles = dir =>
  readdirSync(dir).flatMap(n => (statSync(join(dir, n)).isDirectory() ? listFiles(join(dir, n)) : [join(dir, n)]));

/** The site generated in `dist`: finds the file of a path and the anchors of a page. */
function openSite(dist, config) {
  const idsByFile = new Map();
  return {
    dist,
    base: (config.basePath || '').replace(/\/$/, ''),
    origin: (config.baseUrl || '').replace(/\/$/, ''),
    files: listFiles(dist),
    idsOf(file) {
      if (!idsByFile.has(file))
        idsByFile.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
      return idsByFile.get(file);
    },
    /** Site path (already without basePath) -> file in dist/, or null. */
    resolvePath(path) {
      const address = join(dist, decodeURIComponent(path));
      if (path.endsWith('/')) return existsSync(join(address, 'index.html')) ? join(address, 'index.html') : null;
      if (existsSync(address) && statSync(address).isFile()) return address;
      return null;
    },
  };
}

/** Title, description, canonical, a single h1 and valid JSON-LD. */
function checkSeo(html, rel, titles, origin, error) {
  if (!html.includes('<html lang="pt-BR"')) error('missing lang="pt-BR"');
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  if (!title) error('missing <title>');
  else if (titles.has(title)) error(`repeated title (same as ${titles.get(title)})`);
  else titles.set(title, rel);
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) error('missing meta description');
  if (!rel.endsWith('404.html') && !html.includes(`<link rel="canonical" href="${origin}`)) error('missing canonical');
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) error('must have exactly one <h1>');
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(m[1]);
    } catch {
      error('invalid JSON-LD');
    }
  }
}

/** CSP and referrer on every page, no inline script, style or event handler. */
function checkSecurity(html, error) {
  if (
    !html.includes('<meta http-equiv="Content-Security-Policy" content="default-src &#39;self&#39;') &&
    !html.includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'self'`)
  )
    error('missing Content-Security-Policy');
  if (!html.includes('<meta name="referrer" content="strict-origin-when-cross-origin">'))
    error('missing meta referrer');
  for (const m of html.matchAll(/<script\b([^>]*)>/g))
    if (!/type="application\/(ld\+)?json"/.test(m[1]) && !/type="module" src="/.test(m[1])) error('inline script');
  if (/<style[\s>]/.test(html) || /<[a-z][^>]*\sstyle="/i.test(html)) error('inline style');
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) error('inline event attribute');
}

/** External links in https with noopener noreferrer, and no resource loaded from another domain. */
function checkExternalLinks(html, origin, error) {
  for (const m of html.matchAll(/<a\b([^>]*)>/g)) {
    const href = /\shref="([^"]*)"/.exec(m[1])?.[1] ?? '';
    if (!/^https?:/.test(href) || href.startsWith(`${origin}/`)) continue;
    const rel = /\srel="([^"]*)"/.exec(m[1])?.[1] ?? '';
    if (!href.startsWith('https://')) error(`external link without https: ${href}`);
    if (!rel.includes('noopener') || !rel.includes('noreferrer'))
      error(`external link without rel="noopener noreferrer": ${href}`);
  }
  for (const m of html.matchAll(/<(?:script|link|img|iframe)\b[^>]*\s(?:src|href)="(https?:\/\/[^"]+)"/g)) {
    if (/<link rel="canonical"/.test(m[0])) continue;
    error(`resource loaded from another domain: ${m[1]}`);
  }
}

/** Checks an href or src. Returns "external", "internal" or null (mailto, tel, data). */
function checkAddress(address, file, site, error) {
  const { base, origin, idsOf, resolvePath } = site;
  if (/^(mailto:|tel:|data:)/.test(address)) return null;
  const absoluteToSite = address.startsWith(`${origin}/`) || address === origin;
  if (/^https?:\/\//.test(address) && !absoluteToSite) return 'external';
  if (address.startsWith('#')) {
    if (address.length > 1 && !idsOf(file).has(address.slice(1))) error(`missing anchor ${address}`);
    return 'internal';
  }
  // Absolute URLs of the site itself already carry the basePath inside the origin.
  const startsAtOrigin = address.startsWith(origin);
  if (!startsAtOrigin && !address.startsWith(`${base}/`)) {
    error(`internal link outside the basePath: ${address}`);
    return 'internal';
  }
  const [withoutHash, hash] = address.slice(startsAtOrigin ? origin.length : base.length).split('#');
  const target = resolvePath(withoutHash.split('?')[0]);
  if (!target) error(`broken link: ${address}`);
  else if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) error(`missing anchor in ${address}`);
  return 'internal';
}

/** The sitemap lists exactly the pages that exist. Returns how many URLs it has. */
function checkSitemap({ dist: DIST, origin, resolvePath }, htmls, problems) {
  const sitemap = existsSync(join(DIST, 'sitemap.xml')) ? readFileSync(join(DIST, 'sitemap.xml'), 'utf8') : '';
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  if (!locs.length) problems.push('sitemap.xml empty or missing');
  for (const loc of locs) {
    if (!loc.startsWith(`${origin}/`)) problems.push(`sitemap: URL outside the baseUrl: ${loc}`);
    else if (!resolvePath(loc.slice(origin.length))) problems.push(`sitemap: missing page: ${loc}`);
  }
  const indexable = htmls.filter(f => !f.endsWith('404.html')).length;
  if (locs.length !== indexable) problems.push(`sitemap has ${locs.length} URLs, but there are ${indexable} pages`);
  return locs.length;
}

function checkManifest({ dist: DIST, base, resolvePath }, problems) {
  if (existsSync(join(DIST, 'manifest.webmanifest'))) {
    const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
    if (manifest.start_url !== `${base}/`) problems.push('manifest: start_url does not respect the basePath');
    for (const icon of manifest.icons || [])
      if (!resolvePath(icon.src.slice(base.length))) problems.push(`manifest: missing icon ${icon.src}`);
  }
}

/** JavaScript modules: the relative imports must exist. */
function checkImports({ dist: DIST, files }, problems) {
  for (const js of files.filter(f => f.endsWith('.js'))) {
    for (const m of readFileSync(js, 'utf8').matchAll(/from\s+['"](\.\/[^'"?]+)(?:\?[^'"]*)?['"]/g)) {
      if (!existsSync(join(js, '..', m[1]))) problems.push(`${js.slice(DIST.length)}: missing import ${m[1]}`);
    }
  }
}

/** Checks the site generated in the `dist` folder. Returns { problems, pages, links, externalLinks, sitemapUrls }. */
export function checkSite(DIST, config) {
  const site = openSite(DIST, config);
  const htmls = site.files.filter(f => f.endsWith('.html'));
  const problems = [];
  const total = { internal: 0, external: 0 };
  const titles = new Map();
  for (const file of htmls) {
    const html = readFileSync(file, 'utf8');
    const rel = file.slice(DIST.length);
    const error = msg => problems.push(`${rel}: ${msg}`);
    checkSeo(html, rel, titles, site.origin, error);
    checkSecurity(html, error);
    checkExternalLinks(html, site.origin, error);
    for (const m of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
      const type = checkAddress(m[2].replace(/&amp;/g, '&'), file, site, error);
      if (type) total[type]++;
    }
  }

  const sitemapUrls = checkSitemap(site, htmls, problems);
  for (const required of [
    '_headers',
    'robots.txt',
    'manifest.webmanifest',
    '404.html',
    'favicon.svg',
    'favicon.ico',
    'og.png',
    'data/bank.json',
    'assets/css/site.css',
  ]) {
    if (!existsSync(join(DIST, required))) problems.push(`missing ${required}`);
  }
  checkManifest(site, problems);
  checkImports(site, problems);
  return { problems, pages: htmls.length, links: total.internal, externalLinks: total.external, sitemapUrls };
}

if (calledDirectly(import.meta.url)) {
  const dist = siteFolder();
  if (!existsSync(dist)) {
    console.error('dist/ does not exist. Run "npm run build" first.');
    process.exit(1);
  }
  const r = checkSite(dist, loadConfig());
  const { problems } = r;
  console.log(
    `Pages: ${r.pages}. Internal links and files checked: ${r.links}. External links (not visited): ${r.externalLinks}. URLs in the sitemap: ${r.sitemapUrls}.`
  );
  if (problems.length) {
    for (const p of problems.slice(0, 80)) console.error(`PROBLEM ${p}`);
    if (problems.length > 80) console.error(`... and ${problems.length - 80} more.`);
    console.error(`\n${problems.length} problem(s).`);
    process.exit(1);
  }
  console.log('No broken links, no basic SEO problems, CSP and external links checked on every page.');
}
