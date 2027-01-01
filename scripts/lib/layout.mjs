// Common frame of every page: <head>, header, footer and URL utilities.
import { esc } from './markdown.mjs';
import { cspMeta, ADSENSE, GA4 } from './security.mjs';
import { dependenciesOf } from './modules.mjs';
import { adSlot, affiliatesBlock, supportBlock, consentHtml, breadcrumbsHtml, breadcrumbsLd } from './blocks.mjs';

export { esc };

/** Modules the page loads: the common one and those of the screen. */
const entries = p => ['common', ...(p.scripts || [])];

const NAV = [
  ['/simulado/', 'Simulado'],
  ['/treino/', 'Treino'],
  ['/minhas-erradas/', 'Minhas erradas'],
  ['/placas/', 'Placas'],
  ['/guias/', 'Guias'],
  ['/progresso/', 'Progresso'],
];

const LOGO = `<svg class="logo-mark" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect x="7.500" y="7.500" width="25" height="25" rx="4" transform="rotate(45 20 20)" fill="#ffc400" stroke="#14181d" stroke-width="2.500"/><path d="M12.500 20.500l5 5 10-11" fill="none" stroke="#14181d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function head(site, p) {
  const { u, abs, asset, csp, config } = site;
  const canonical = abs(p.path);
  const fullTitle = p.path === '/' ? p.title : `${p.title} | ${config.name}`;
  const lds = [...(p.jsonld || [])];
  if (p.breadcrumbs && p.breadcrumbs.length) lds.push(breadcrumbsLd(site, p.breadcrumbs, p.path));
  return `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(p.description)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
<meta name="theme-color" content="#1f2a37">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${u('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${u('/favicon.ico')}" sizes="32x32">
<link rel="apple-touch-icon" href="${u('/icone-180.png')}">
<link rel="manifest" href="${u('/manifest.webmanifest')}">
<meta property="og:type" content="${p.ogType || 'website'}">
<meta property="og:site_name" content="${esc(config.name)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs('/og.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(config.name)}: simulado e estudo para a prova teórica da CNH">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${abs('/og.png')}">
<link rel="stylesheet" href="${asset('css/site.css')}">
${dependenciesOf(entries(p))
  .map(m => `<link rel="modulepreload" href="${asset(`js/${m}.js`)}">`)
  .join('\n')}
${lds.map(ld).join('\n')}
</head>`;
}

function header({ u, config }, p) {
  const nav = NAV.map(
    ([c, r]) => `<a href="${u(c)}"${p.path.startsWith(c) ? ' aria-current="page"' : ''}>${r}</a>`
  ).join('');
  return `<header class="header">
<div class="header-row container">
<a class="logo" href="${u('/')}">${LOGO}<span>${esc(config.name)}</span></a>
<nav class="menu" aria-label="Principal">${nav}</nav>
</div>
<div class="road-stripe" aria-hidden="true"></div>
</header>`;
}

function footer({ u, config, checkedOn }) {
  return `<footer class="footer">
<div class="container footer-grid">
<div>
<p class="footer-brand">${LOGO}<strong>${esc(config.name)}</strong></p>
<p>Material de estudo independente. Não temos vínculo com Detran, Senatran, Contran ou qualquer órgão de trânsito. As questões são originais e não reproduzem o banco oficial.</p>
<p>Canais oficiais: <a href="https://www.gov.br/transportes/pt-br/cnh-do-brasil" rel="noopener noreferrer external">programa CNH do Brasil</a>, <a href="https://www.gov.br/transportes/pt-br/assuntos/transito" rel="noopener noreferrer external">Senatran</a> e o <a href="${u('/detran/')}">Detran do seu estado</a>.</p>
</div>
<nav aria-label="Estudar"><h2>Estudar</h2><ul>
<li><a href="${u('/simulado/')}">Simulado completo</a></li>
<li><a href="${u('/treino/')}">Treino por assunto</a></li>
<li><a href="${u('/minhas-erradas/')}">Minhas erradas</a></li>
<li><a href="${u('/questao-do-dia/')}">Questão do dia</a></li>
<li><a href="${u('/placas/quiz/')}">Quiz de placas</a></li>
<li><a href="${u('/simulado-para-imprimir/')}">Simulado para imprimir</a></li>
<li><a href="${u('/progresso/')}">Meu progresso</a></li>
</ul></nav>
<nav aria-label="Consultar"><h2>Consultar</h2><ul>
<li><a href="${u('/assuntos/')}">Assuntos da prova</a></li>
<li><a href="${u('/questoes/')}">Todas as questões</a></li>
<li><a href="${u('/placas/')}">Placas de trânsito</a></li>
<li><a href="${u('/tabelas/')}">Tabelas úteis</a></li>
<li><a href="${u('/guias/')}">Guias</a></li>
<li><a href="${u('/detran/')}">Detran por estado</a></li>
</ul></nav>
<nav aria-label="O site"><h2>O site</h2><ul>
<li><a href="${u('/sobre/')}">Sobre</a></li>
<li><a href="${u('/contato/')}">Contato</a></li>
<li><a href="${u('/privacidade/')}">Política de privacidade</a></li>
<li><a href="${u('/privacidade/#preferencias')}">Preferências de privacidade</a></li>
<li><a href="${u('/termos/')}">Termos de uso</a></li>
</ul></nav>
</div>
<p class="container footer-bottom">Conteúdo conferido na legislação em vigor em ${checkedOn ? shortDate(checkedOn) : 'data não informada'}. Regras de trânsito mudam: confirme sempre na fonte oficial citada em cada página.</p>
</footer>`;
}

/**
 * Assembles the whole page.
 * p: { path, title, description, content, breadcrumbs, jsonld[], scripts[], className, noindex, ogType, noAds }
 */
function page(site, p) {
  const { u, asset, base, version, hasAds, hasGa, config } = site;
  return `<!DOCTYPE html>
<html lang="pt-BR" data-base="${esc(base)}" data-bank="${u('/data/bank.json')}?v=${version}"${hasAds ? ` data-ads="${esc(config.adsenseClient)}"` : ''}${hasGa ? ` data-ga="${esc(config.ga4Id)}"` : ''}>
${head(site, p)}
<body${p.className ? ` class="${p.className}"` : ''}>
<a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
${header(site, p)}
<main id="conteudo" class="container">
${breadcrumbsHtml(site, p.breadcrumbs)}
${p.content}
${p.noAds ? '' : adSlot(site, 'content-footer')}
</main>
${footer(site)}
${consentHtml(site)}
${entries(p)
  .map(s => `<script type="module" src="${asset(`js/${s}.js`)}"></script>`)
  .join('\n')}
</body>
</html>
`;
}

/** What the pages use to build addresses and blocks, with the configuration already applied. */
export function createSite(config, version, checkedOn = '') {
  const base = (config.basePath || '').replace(/\/$/, '');
  const origin = (config.baseUrl || '').replace(/\/$/, '');
  // The identifiers are only valid in the exact format: they go into the CSP and into the address of the scripts.
  const hasAds = ADSENSE.test(config.adsenseClient || '');
  const hasGa = GA4.test(config.ga4Id || '');

  /** URL relative to the domain, respecting the basePath. Accepts "/path/", "/path/#anchor" and "/a/?x=1". */
  const u = path => `${base}${path.startsWith('/') ? path : `/${path}`}`;
  /** Absolute URL (canonical, sitemap, Open Graph). */
  const abs = path => `${origin}${path.startsWith('/') ? path : `/${path}`}`;

  const site = {
    config,
    version,
    checkedOn,
    csp: cspMeta(config),
    base,
    origin,
    u,
    abs,
    asset: file => `${u(`/assets/${file}`)}?v=${version}`,
    ld,
    hasAds,
    hasGa,
    needsConsent: hasAds || hasGa,
    affiliates: Object.entries(config.affiliates || {}).filter(([, a]) => a && a.url && a.label),
    page: p => page(site, p),
    adSlot: position => adSlot(site, position),
    supportBlock: () => supportBlock(site),
    affiliatesBlock: () => affiliatesBlock(site),
  };
  return site;
}

export const formatReais = v =>
  `R$ ${v
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export function longDate(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const months = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ];
  return `${d} de ${months[m - 1]} de ${a}`;
}

export function shortDate(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
