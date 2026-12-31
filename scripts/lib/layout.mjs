// Moldura comum de todas as páginas: <head>, cabeçalho, rodapé e utilitários de URL.
import { esc } from './markdown.mjs';
import { cspMeta, ADSENSE, GA4 } from './seguranca.mjs';
import { dependenciasDe } from './modulos.mjs';
import { adSlot, blocoAfiliados, blocoApoio, consentimentoHtml, migalhasHtml, migalhasLd } from './blocos.mjs';

export { esc };

/** Módulos que a página carrega: o comum e os da tela. */
const entradas = p => ['comum', ...(p.scripts || [])];

const NAV = [
  ['/simulado/', 'Simulado'],
  ['/treino/', 'Treino'],
  ['/minhas-erradas/', 'Minhas erradas'],
  ['/placas/', 'Placas'],
  ['/guias/', 'Guias'],
  ['/progresso/', 'Progresso'],
];

const LOGO = `<svg class="logo-marca" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect x="7.500" y="7.500" width="25" height="25" rx="4" transform="rotate(45 20 20)" fill="#ffc400" stroke="#14181d" stroke-width="2.500"/><path d="M12.500 20.500l5 5 10-11" fill="none" stroke="#14181d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

function cabeca(site, p) {
  const { u, abs, ativo, csp, config } = site;
  const canonical = abs(p.caminho);
  const tituloCompleto = p.caminho === '/' ? p.titulo : `${p.titulo} | ${config.nome}`;
  const lds = [...(p.jsonld || [])];
  if (p.migalhas && p.migalhas.length) lds.push(migalhasLd(site, p.migalhas, p.caminho));
  return `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${esc(csp)}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tituloCompleto)}</title>
<meta name="description" content="${esc(p.descricao)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${canonical}">`}
<meta name="theme-color" content="#1f2a37">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${u('/favicon.svg')}" type="image/svg+xml">
<link rel="icon" href="${u('/favicon.ico')}" sizes="32x32">
<link rel="apple-touch-icon" href="${u('/icone-180.png')}">
<link rel="manifest" href="${u('/manifest.webmanifest')}">
<meta property="og:type" content="${p.ogTipo || 'website'}">
<meta property="og:site_name" content="${esc(config.nome)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.titulo)}">
<meta property="og:description" content="${esc(p.descricao)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${abs('/og.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(config.nome)}: simulado e estudo para a prova teórica da CNH">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.titulo)}">
<meta name="twitter:description" content="${esc(p.descricao)}">
<meta name="twitter:image" content="${abs('/og.png')}">
<link rel="stylesheet" href="${ativo('css/site.css')}">
${dependenciasDe(entradas(p))
  .map(m => `<link rel="modulepreload" href="${ativo(`js/${m}.js`)}">`)
  .join('\n')}
${lds.map(ld).join('\n')}
</head>`;
}

function topo({ u, config }, p) {
  const nav = NAV.map(
    ([c, r]) => `<a href="${u(c)}"${p.caminho.startsWith(c) ? ' aria-current="page"' : ''}>${r}</a>`
  ).join('');
  return `<header class="topo">
<div class="topo-linha largura">
<a class="logo" href="${u('/')}">${LOGO}<span>${esc(config.nome)}</span></a>
<nav class="menu" aria-label="Principal">${nav}</nav>
</div>
<div class="faixa-pista" aria-hidden="true"></div>
</header>`;
}

function rodape({ u, config, conferidoEm }) {
  return `<footer class="rodape">
<div class="largura rodape-grade">
<div>
<p class="rodape-marca">${LOGO}<strong>${esc(config.nome)}</strong></p>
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
<p class="largura rodape-fim">Conteúdo conferido na legislação em vigor em ${conferidoEm ? dataCurta(conferidoEm) : 'data não informada'}. Regras de trânsito mudam: confirme sempre na fonte oficial citada em cada página.</p>
</footer>`;
}

/**
 * Monta a página completa.
 * p: { caminho, titulo, descricao, conteudo, migalhas, jsonld[], scripts[], classe, noindex, ogTipo, semAnuncio }
 */
function pagina(site, p) {
  const { u, ativo, base, versao, temAds, temGa, config } = site;
  return `<!DOCTYPE html>
<html lang="pt-BR" data-base="${esc(base)}" data-banco="${u('/dados/banco.json')}?v=${versao}"${temAds ? ` data-ads="${esc(config.adsenseClient)}"` : ''}${temGa ? ` data-ga="${esc(config.ga4Id)}"` : ''}>
${cabeca(site, p)}
<body${p.classe ? ` class="${p.classe}"` : ''}>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
${topo(site, p)}
<main id="conteudo" class="largura">
${migalhasHtml(site, p.migalhas)}
${p.conteudo}
${p.semAnuncio ? '' : adSlot(site, 'rodape-conteudo')}
</main>
${rodape(site)}
${consentimentoHtml(site)}
${entradas(p)
  .map(s => `<script type="module" src="${ativo(`js/${s}.js`)}"></script>`)
  .join('\n')}
</body>
</html>
`;
}

/** O que as páginas usam para montar endereços e blocos, já com a configuração aplicada. */
export function criarSite(config, versao, conferidoEm = '') {
  const base = (config.basePath || '').replace(/\/$/, '');
  const origem = (config.baseUrl || '').replace(/\/$/, '');
  // Os identificadores só valem no formato exato: eles entram na CSP e no endereço dos scripts.
  const temAds = ADSENSE.test(config.adsenseClient || '');
  const temGa = GA4.test(config.ga4Id || '');

  /** URL relativa ao domínio, respeitando o basePath. Aceita "/caminho/", "/caminho/#ancora" e "/a/?x=1". */
  const u = caminho => `${base}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
  /** URL absoluta (canonical, sitemap, Open Graph). */
  const abs = caminho => `${origem}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;

  const site = {
    config,
    versao,
    conferidoEm,
    csp: cspMeta(config),
    base,
    origem,
    u,
    abs,
    ativo: arquivo => `${u(`/assets/${arquivo}`)}?v=${versao}`,
    ld,
    temAds,
    temGa,
    precisaConsentimento: temAds || temGa,
    afiliados: Object.entries(config.afiliados || {}).filter(([, a]) => a && a.url && a.rotulo),
    pagina: p => pagina(site, p),
    adSlot: posicao => adSlot(site, posicao),
    blocoApoio: () => blocoApoio(site),
    blocoAfiliados: () => blocoAfiliados(site),
  };
  return site;
}

export const reais = v =>
  `R$ ${v
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

export function dataExtenso(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  const meses = [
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
  return `${d} de ${meses[m - 1]} de ${a}`;
}

export function dataCurta(iso) {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}
