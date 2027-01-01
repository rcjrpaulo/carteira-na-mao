// npm run build: generates the static site in dist/.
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
import { loadContent, siteFolder, ROOT } from './lib/content.mjs';
import { calledDirectly } from './lib/cli.mjs';
import { validateBank, validateGuides } from './lib/validation.mjs';
import { createSite } from './lib/layout.mjs';
import { generatePages, notFoundPage } from './lib/pages.mjs';
import { drawSign } from '../src/signs.mjs';
import { validateConfig, headersFile, securityTxt, isHttpsUrl } from './lib/security.mjs';
import { svgProblems } from './lib/svg.mjs';

/** Build refused because of a configuration or content error. `errors` holds the list. */
export class BuildAborted extends Error {
  constructor(errors, final = '') {
    super(final || 'Build aborted.');
    this.errors = errors;
    this.final = final;
  }
}

function listFiles(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

/** Data the browser loads (data/bank.json). */
export function bankData(c, version) {
  return {
    version,
    exam: {
      questionCount: c.exam.questionCount,
      passingScore: c.exam.passingScore,
      minutes: c.exam.minutes,
      optionCount: c.exam.optionCount,
      distribution: c.exam.distribution,
    },
    modules: c.modules.map(m => ({ id: m.id, name: m.name, topics: m.topics.map(t => ({ id: t.id, name: t.name })) })),
    questions: c.questions,
    signs: c.signs.map(p => ({
      code: p.code,
      slug: p.slug,
      name: p.name,
      type: p.type,
      meaning: p.meaning,
      example: Boolean(p.example),
    })),
  };
}

/** Configuration and data that become links: nothing outside the expected format gets into the site. */
function checkConfiguration(c) {
  const { errors, warnings } = validateConfig(c.config);
  const dataErrors = [];
  for (const e of c.states) if (!isHttpsUrl(e.url)) dataErrors.push(`states.json [${e.uf}]: "url" must be https.`);
  for (const [code, l] of Object.entries(c.licenses))
    if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(l.page || ''))
      dataErrors.push(`LICENSES.json [${code}]: "page" must be a file page of Wikimedia Commons.`);
  if (errors.length || dataErrors.length) {
    throw new BuildAborted([...errors, ...dataErrors], 'Build aborted: fix the configuration.');
  }
  return warnings;
}

/** The build does not publish a bank or a guide with errors. Returns the warnings. */
function checkContent(c) {
  const bank = validateBank({
    banks: c.banks,
    modules: c.modules,
    exam: c.exam,
    signCodes: new Set(c.signs.map(p => p.code)),
  });
  const guides = validateGuides(c.guides);
  const errors = [...bank.errors, ...guides.errors];
  if (errors.length) {
    throw new BuildAborted(errors, `Build aborted: ${errors.length} content error(s). Run "npm run validate".`);
  }
  return [...bank.warnings, ...guides.warnings];
}

/** Version of the files (so the browser does not use a stale cache): changes with the code, the content or the configuration. */
function computeVersion(config) {
  const hash = createHash('sha1');
  for (const file of [...listFiles(join(ROOT, 'src')), ...listFiles(join(ROOT, 'content'))].sort())
    hash.update(readFileSync(file));
  hash.update(JSON.stringify(config));
  return hash.digest('hex').slice(0, 10);
}

/** Writes the pages, refusing a repeated path, title or description. Returns the paths. */
function writePages(pages, site, write) {
  const titles = new Map();
  const descriptions = new Map();
  const paths = new Set();
  for (const p of pages) {
    if (paths.has(p.path)) throw new Error(`Repeated path: ${p.path}`);
    paths.add(p.path);
    if (titles.has(p.title)) throw new Error(`Repeated title in ${p.path} and ${titles.get(p.title)}: "${p.title}"`);
    titles.set(p.title, p.path);
    if (descriptions.has(p.description))
      throw new Error(`Repeated description in ${p.path} and ${descriptions.get(p.description)}`);
    descriptions.set(p.description, p.path);
    if (!p.description || p.description.length < 50) throw new Error(`Description too short in ${p.path}`);
    write(join(p.path, 'index.html'), site.page(p));
  }
  return paths;
}

function writeSigns(c, write) {
  for (const p of c.signs) {
    const svg =
      p.origin === 'code'
        ? drawSign(p.code, p.name)
        : readFileSync(join(ROOT, 'content', 'signs', 'commons', c.licenses[p.code].file), 'utf8');
    const problems = svgProblems(svg);
    if (problems.length)
      throw new Error(
        `Sign ${p.code}: SVG with forbidden content (${problems.join(', ')}). Import it again with scripts/import-signs.mjs.`
      );
    write(`assets/placas/${p.slug}.svg`, svg);
  }
}

/** CSS and JS. The .mjs modules become .js, with the version in the imports. */
function writeCode(version, write) {
  write('assets/css/site.css', readFileSync(join(ROOT, 'src', 'css', 'site.css'), 'utf8'));
  for (const name of readdirSync(join(ROOT, 'src', 'js')).filter(f => f.endsWith('.mjs'))) {
    const code = readFileSync(join(ROOT, 'src', 'js', name), 'utf8').replace(
      /(from\s+['"]\.\/[\w-]+)\.mjs(['"])/g,
      `$1.js?v=${version}$2`
    );
    write(`assets/js/${name.replace(/\.mjs$/, '.js')}`, code);
  }
}

/** Favicon, sharing image and icons. */
function copyStatic(staticFolder, dist) {
  if (existsSync(staticFolder))
    for (const file of listFiles(staticFolder)) {
      const rel = file.slice(staticFolder.length + 1);
      mkdirSync(dirname(join(dist, rel)), { recursive: true });
      copyFileSync(file, join(dist, rel));
    }
  for (const required of ['og.png', 'favicon.svg', 'favicon.ico', 'icone-180.png', 'icone-192.png', 'icone-512.png']) {
    if (!existsSync(join(dist, required)))
      console.warn(`WARNING  missing static/${required} (run "npm run og" to generate the images).`);
  }
}

function manifest(site) {
  return {
    name: site.config.name,
    short_name: site.config.name,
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

function sitemap(pages, guides, site) {
  const dateOf = new Map(guides.map(g => [`/guias/${g.slug}/`, g.data.updated]));
  const priority = path =>
    path === '/'
      ? '1.0'
      : /^\/(simulado|treino|placas|guias|questoes|assuntos)\/$/.test(path)
        ? '0.9'
        : path.startsWith('/guias/')
          ? '0.8'
          : '0.6';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .filter(p => !p.noindex)
    .map(
      p =>
        `<url><loc>${site.abs(p.path)}</loc><lastmod>${dateOf.get(p.path) || site.checkedOn}</lastmod><priority>${priority(p.path)}</priority></url>`
    )
    .join('\n')}\n</urlset>\n`;
}

function showConfigWarnings(warnings) {
  if (warnings.length) {
    const line = '!'.repeat(78);
    console.warn(`\n${line}`);
    for (const a of warnings) console.warn(`ATTENTION  ${a}`);
    console.warn(`${line}\n`);
  }
}

/** Generates the site in `dist`, erasing what was there. Throws BuildAborted if something does not check out. */
export function buildSite({ dist, content: c = loadContent(), staticFolder = join(ROOT, 'static') }) {
  const start = Date.now();
  const configWarnings = checkConfiguration(c);
  const contentWarnings = checkContent(c);
  const version = computeVersion(c.config);
  const site = createSite(c.config, version, c.exam.checkedOn);
  const write = (relative, data) => {
    const target = join(dist, relative);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, data);
  };

  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });

  const { pages, guides } = generatePages(c, site);
  const paths = writePages(pages, site, write);
  // Internal links of the guides must exist.
  const links = validateGuides(c.guides, paths);
  if (links.errors.length) throw new BuildAborted(links.errors);
  write('404.html', site.page(notFoundPage(site)));

  write('data/bank.json', JSON.stringify(bankData(c, version)));
  writeSigns(c, write);
  writeCode(version, write);
  copyStatic(staticFolder, dist);

  write('manifest.webmanifest', JSON.stringify(manifest(site), null, 2));
  write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.abs('/sitemap.xml')}\n`);
  write('sitemap.xml', sitemap(pages, guides, site));
  write('.nojekyll', '');

  // Security: headers for hosts that read _headers and security.txt.
  write('_headers', headersFile(c.config));
  const security = securityTxt(c.config);
  if (security) write('.well-known/security.txt', security);

  const total = listFiles(dist).filter(f => f.endsWith('.html')).length;
  console.log(
    `Build finished in ${Date.now() - start} ms: ${total} HTML pages, ${c.questions.length} questions, ${c.signs.length} signs, ${guides.length} guides. Version ${version}.`
  );
  for (const a of contentWarnings) console.log(`WARNING  ${a}`);
  showConfigWarnings(configWarnings);
}

if (calledDirectly(import.meta.url)) {
  try {
    buildSite({ dist: siteFolder() });
  } catch (error) {
    if (!(error instanceof BuildAborted)) throw error;
    for (const e of error.errors) console.error(`ERROR   ${e}`);
    if (error.final) console.error(`\n${error.final}`);
    process.exit(1);
  }
}
