// Moldura comum de todas as páginas: <head>, cabeçalho, rodapé, blocos condicionais de
// monetização e utilitários de URL. Nada aqui lê arquivos.
import { esc } from './markdown.mjs';
import { cspMeta, ADSENSE, GA4 } from './seguranca.mjs';

export { esc };

export function criarSite(config, versao, conferidoEm = '') {
  const base = (config.basePath || '').replace(/\/$/, '');
  const origem = (config.baseUrl || '').replace(/\/$/, '');
  // Os identificadores só valem no formato exato: eles entram na CSP e no endereço dos scripts.
  const temAds = ADSENSE.test(config.adsenseClient || '');
  const temGa = GA4.test(config.ga4Id || '');
  const csp = cspMeta(config);
  const precisaConsentimento = temAds || temGa;
  const afiliados = Object.entries(config.afiliados || {}).filter(([, a]) => a && a.url && a.rotulo);

  /** URL relativa ao domínio, respeitando o basePath. Aceita "/caminho/", "/caminho/#ancora" e "/a/?x=1". */
  const u = caminho => `${base}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
  /** URL absoluta (canonical, sitemap, Open Graph). */
  const abs = caminho => `${origem}${caminho.startsWith('/') ? caminho : `/${caminho}`}`;
  const ativo = arquivo => `${u(`/assets/${arquivo}`)}?v=${versao}`;

  const NAV = [
    ['/simulado/', 'Simulado'],
    ['/treino/', 'Treino'],
    ['/minhas-erradas/', 'Minhas erradas'],
    ['/placas/', 'Placas'],
    ['/guias/', 'Guias'],
    ['/progresso/', 'Progresso'],
  ];

  const logo = `<svg class="logo-marca" viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect x="7.500" y="7.500" width="25" height="25" rx="4" transform="rotate(45 20 20)" fill="#ffc400" stroke="#14181d" stroke-width="2.500"/><path d="M12.500 20.500l5 5 10-11" fill="none" stroke="#14181d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  function adSlot(posicao) {
    if (!temAds) return '';
    return `<aside class="ad-slot" data-ad="${esc(posicao)}" aria-label="Publicidade"><span class="ad-rotulo">Publicidade</span><ins class="adsbygoogle" data-ad-client="${esc(config.adsenseClient)}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
  }

  function blocoApoio() {
    if (!config.pixChave) return '';
    return `<section class="apoio" aria-labelledby="apoio-titulo"><h2 id="apoio-titulo">Apoie o projeto</h2><p>O Carteira na Mão é gratuito e não exige cadastro. Se o site ajudou você, uma contribuição de qualquer valor por Pix ajuda a manter e ampliar o banco de questões.</p><p class="pix"><span>Chave Pix:</span> <code id="pix-chave">${esc(config.pixChave)}</code> <button type="button" class="botao botao-leve" data-copiar="#pix-chave">Copiar chave</button></p></section>`;
  }

  function blocoAfiliados() {
    if (!afiliados.length) return '';
    return `<aside class="afiliados" aria-labelledby="afiliados-titulo"><h2 id="afiliados-titulo">Indicações <span class="selo-afiliado">links de afiliado</span></h2><p>Os links abaixo são de afiliado: se você comprar por eles, o site pode receber uma comissão, sem custo extra para você.</p><ul>${afiliados
      .map(
        ([, a]) =>
          `<li><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.rotulo)}</a> <span class="selo-afiliado">link de afiliado</span>${a.descricao ? `<br><span class="suave">${esc(a.descricao)}</span>` : ''}</li>`
      )
      .join('')}</ul></aside>`;
  }

  function migalhasHtml(migalhas) {
    if (!migalhas || !migalhas.length) return '';
    const itens = [['/', 'Início'], ...migalhas];
    return `<nav class="migalhas" aria-label="Você está em"><ol>${itens
      .map(([caminho, rotulo], i) =>
        i === itens.length - 1
          ? `<li aria-current="page">${esc(rotulo)}</li>`
          : `<li><a href="${u(caminho)}">${esc(rotulo)}</a></li>`
      )
      .join('')}</ol></nav>`;
  }

  function migalhasLd(migalhas, caminho) {
    const itens = [['/', 'Início'], ...migalhas];
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: itens.map(([c, rotulo], i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: rotulo,
        item: abs(i === itens.length - 1 ? caminho : c),
      })),
    };
  }

  // Aviso de privacidade. Só existe quando AdSense ou GA4 estão configurados. Nada de terceiros
  // é carregado antes da escolha; aceitar e recusar têm o mesmo destaque; as caixas vêm desmarcadas.
  function consentimentoHtml() {
    if (!precisaConsentimento) return '';
    const servicos = [temAds ? 'exibir anúncios' : '', temGa ? 'contar as visitas' : ''].filter(Boolean).join(' e ');
    return `<div class="consentimento" id="consentimento" hidden role="dialog" aria-labelledby="consentimento-titulo" aria-describedby="consentimento-texto"><div class="largura">
<h2 id="consentimento-titulo">Sua privacidade</h2>
<p id="consentimento-texto">O site funciona sem cookies e sem cadastro. Com a sua permissão, ele também carrega serviços do Google para ${servicos}. Nada disso é carregado antes da sua resposta, e recusar não tira nenhuma função do site. Seu progresso de estudo fica só no seu navegador, qualquer que seja a escolha. Detalhes na <a href="${u('/privacidade/')}">política de privacidade</a>.</p>
<fieldset id="consentimento-opcoes" hidden><legend>Marque o que você aceita</legend>
${temAds ? '<label class="opcao-linha" for="consentir-ads"><input type="checkbox" id="consentir-ads"><span><strong>Anúncios</strong> (Google AdSense): usa cookies para exibir e medir anúncios, que podem ser personalizados.</span></label>' : ''}
${temGa ? '<label class="opcao-linha" for="consentir-ga"><input type="checkbox" id="consentir-ga"><span><strong>Estatísticas de visita</strong> (Google Analytics 4): usa cookies para contar páginas vistas e a origem das visitas.</span></label>' : ''}
<p class="consentimento-botoes"><button type="button" class="botao" data-consentir="salvar">Salvar minhas escolhas</button></p>
</fieldset>
<p class="consentimento-botoes"><button type="button" class="botao" data-consentir="tudo">Aceitar tudo</button> <button type="button" class="botao" data-consentir="nada">Recusar tudo</button> <button type="button" class="botao botao-leve" data-consentir="escolher">Escolher</button></p>
</div></div>`;
  }

  const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

  /**
   * Monta a página completa.
   * p: { caminho, titulo, descricao, conteudo, migalhas, jsonld[], scripts[], classe, noindex, ogTipo, semAnuncio }
   */
  function pagina(p) {
    const canonical = abs(p.caminho);
    const tituloCompleto = p.caminho === '/' ? p.titulo : `${p.titulo} | ${config.nome}`;
    const lds = [...(p.jsonld || [])];
    if (p.migalhas && p.migalhas.length) lds.push(migalhasLd(p.migalhas, p.caminho));
    const scripts = ['comum', ...(p.scripts || [])];
    const nav = NAV.map(
      ([c, r]) => `<a href="${u(c)}"${p.caminho.startsWith(c) ? ' aria-current="page"' : ''}>${r}</a>`
    ).join('');
    return `<!DOCTYPE html>
<html lang="pt-BR" data-base="${esc(base)}" data-banco="${u('/dados/banco.json')}?v=${versao}"${temAds ? ` data-ads="${esc(config.adsenseClient)}"` : ''}${temGa ? ` data-ga="${esc(config.ga4Id)}"` : ''}>
<head>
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
${lds.map(ld).join('\n')}
</head>
<body${p.classe ? ` class="${p.classe}"` : ''}>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header class="topo">
<div class="topo-linha largura">
<a class="logo" href="${u('/')}">${logo}<span>${esc(config.nome)}</span></a>
<nav class="menu" aria-label="Principal">${nav}</nav>
</div>
<div class="faixa-pista" aria-hidden="true"></div>
</header>
<main id="conteudo" class="largura">
${migalhasHtml(p.migalhas)}
${p.conteudo}
${p.semAnuncio ? '' : adSlot('rodape-conteudo')}
</main>
<footer class="rodape">
<div class="largura rodape-grade">
<div>
<p class="rodape-marca">${logo}<strong>${esc(config.nome)}</strong></p>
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
</footer>
${consentimentoHtml()}
${scripts.map(s => `<script type="module" src="${ativo(`js/${s}.js`)}"></script>`).join('\n')}
</body>
</html>
`;
  }

  return {
    csp,
    u,
    abs,
    ativo,
    pagina,
    adSlot,
    blocoApoio,
    blocoAfiliados,
    ld,
    base,
    origem,
    temAds,
    temGa,
    precisaConsentimento,
    afiliados,
  };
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
