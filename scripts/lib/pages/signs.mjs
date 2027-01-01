// Signs catalog, quiz, image credits and one page per sign.
import { roadMarkings } from '../../../src/signs.mjs';
import { esc, shortDate } from '../layout.mjs';
import { truncate } from './context.mjs';

function signCard(context, p) {
  const { u, signImg } = context;
  return `<li><a href="${u(`/placas/${p.slug}/`)}">${signImg(p, 96)}<span class="sign-code">${p.example ? 'Exemplo' : esc(p.code)}</span><span class="sign-name">${esc(p.name.replace(' (exemplo)', ''))}</span></a></li>`;
}

const fromCommons = signs => signs.filter(p => p.origin === 'commons');

function catalog(context) {
  const { u, signs, types } = context;
  const markings = roadMarkings();
  const commonsCount = fromCommons(signs).length;
  return {
    path: '/placas/',
    title: 'Placas de trânsito do Brasil: significado de cada uma',
    description: `Catálogo com ${signs.length} placas de trânsito brasileiras (regulamentação, advertência e indicação), com o significado de cada uma, pintura de solo, semáforo e sinais do agente.`,
    breadcrumbs: [['/placas/', 'Placas']],
    content: `
<h1>Placas de trânsito</h1>
<p class="lead">${signs.length} placas para consultar, com o significado e a conduta esperada. Clique em uma placa para ver os detalhes e as questões em que ela aparece.</p>
<p class="actions"><a class="button" href="${u('/placas/quiz/')}">Fazer o quiz de placas</a> <a class="button button-light" href="${u('/treino/?m=sinalizacao')}">Treinar questões de sinalização</a></p>
<nav class="page-index" aria-label="Nesta página"><a href="#regulamentacao">Regulamentação</a><a href="#advertencia">Advertência</a><a href="#indicacao">Indicação</a><a href="#horizontal">Pintura de solo</a><a href="#semaforo">Semáforo</a><a href="#agente">Sinais do agente</a></nav>
${['regulatory', 'warning', 'informational']
  .map(type => {
    const list = signs.filter(p => p.type === type);
    return `<section aria-labelledby="${types[type].anchor}"><h2 id="${types[type].anchor}">${types[type].plural} <span class="count">(${list.length})</span></h2><p>${esc(types[type].summary)}</p>${type === 'informational' ? '<p class="muted">As placas de indicação variam conforme o lugar e o texto. Os desenhos abaixo são exemplos ilustrativos de cada grupo, com textos fictícios.</p>' : ''}<ul class="signs-grid">${list.map(p => signCard(context, p)).join('\n')}</ul></section>`;
  })
  .join('\n')}
<section aria-labelledby="horizontal">
<h2 id="horizontal">Sinalização horizontal (pintura de solo)</h2>
<p>As marcas pintadas no pavimento organizam o fluxo e complementam as placas. A cor diz muito: amarelo separa sentidos opostos; branco separa faixas do mesmo sentido e marca travessias; vermelho marca ciclovias e ciclofaixas; azul aparece em símbolos como o de vagas reservadas.</p>
<ul class="markings-grid">
${markings.map(x => `<li>${x.svg}<strong>${esc(x.name)}</strong><span>${esc(x.meaning)}</span></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="semaforo">
<h2 id="semaforo">Semáforo</h2>
<div class="table-scroll" tabindex="0" role="region" aria-label="Luzes do semáforo"><table>
<thead><tr><th scope="col">Luz</th><th scope="col">O que significa para o condutor</th></tr></thead>
<tbody>
<tr><td><span class="lamp lamp-red" aria-hidden="true"></span> Vermelha</td><td>Pare. Avançar o sinal vermelho é infração gravíssima (CTB, art. 208).</td></tr>
<tr><td><span class="lamp lamp-yellow" aria-hidden="true"></span> Amarela</td><td>Atenção: o sinal vai fechar. Pare, a não ser que a parada crie perigo para quem vem atrás.</td></tr>
<tr><td><span class="lamp lamp-green" aria-hidden="true"></span> Verde</td><td>Siga, se o cruzamento estiver livre. Não entre se for ficar parado no meio dele.</td></tr>
<tr><td><span class="lamp lamp-yellow lamp-blinker" aria-hidden="true"></span> Amarela piscando</td><td>Atenção redobrada: reduza e siga com cuidado, respeitando as regras de preferência.</td></tr>
</tbody></table></div>
</section>
<section aria-labelledby="agente">
<h2 id="agente">Sinais do agente de trânsito</h2>
<p>As ordens do agente de trânsito valem mais do que o semáforo, as placas e as demais regras (CTB, art. 89). Os sinais de apito são três:</p>
<div class="table-scroll" tabindex="0" role="region" aria-label="Sinais sonoros do agente"><table>
<thead><tr><th scope="col">Sinal de apito</th><th scope="col">Significado</th></tr></thead>
<tbody>
<tr><td>Um silvo breve</td><td>Siga</td></tr>
<tr><td>Dois silvos breves</td><td>Pare</td></tr>
<tr><td>Um silvo longo</td><td>Diminua a marcha</td></tr>
</tbody></table></div>
<h3>Ordem de prevalência da sinalização</h3>
<ol>
<li>Ordens do agente de trânsito.</li>
<li>Indicações do semáforo.</li>
<li>Indicações das placas e demais sinais.</li>
<li>Normas gerais de circulação.</li>
</ol>
</section>
<p class="muted">Fonte dos nomes e significados: Anexo II do Código de Trânsito Brasileiro e regulamentação de sinalização do Contran. ${commonsCount ? `${commonsCount} desenhos vêm do Wikimedia Commons, em domínio público; os demais foram desenhados pela equipe do site.` : 'Os desenhos foram feitos pela equipe do site.'} Veja os <a href="${u('/placas/creditos/')}">créditos e licenças das imagens</a>.</p>`,
  };
}

function quiz(context) {
  const { u, app } = context;
  return {
    path: '/placas/quiz/',
    title: 'Quiz de placas de trânsito: você reconhece todas?',
    description:
      'Teste se você reconhece as placas de trânsito brasileiras. Dez placas por rodada, com o significado de cada uma logo depois da resposta. Grátis.',
    scripts: ['signs-quiz'],
    breadcrumbs: [
      ['/placas/', 'Placas'],
      ['/placas/quiz/', 'Quiz'],
    ],
    content: `
<h1>Quiz de placas</h1>
<p class="lead">Dez placas por rodada. Olhe o desenho e escolha o nome certo.</p>
${app('app-signs-quiz', 'Separando as placas…')}
<p>Prefere estudar antes? Veja o <a href="${u('/placas/')}">catálogo de placas</a>.</p>`,
  };
}

function credits(context) {
  const { u, signs, licenses } = context;
  const commonsCount = fromCommons(signs).length;
  return {
    path: '/placas/creditos/',
    title: 'Créditos e licenças das imagens das placas',
    description:
      'Origem e licença de cada imagem de placa de trânsito usada no site: arquivos em domínio público do Wikimedia Commons e desenhos próprios feitos por código.',
    breadcrumbs: [
      ['/placas/', 'Placas'],
      ['/placas/creditos/', 'Créditos das imagens'],
    ],
    content: `
<h1>Créditos e licenças das imagens</h1>
<p>As placas de trânsito brasileiras são definidas em norma pública (Anexo II do Código de Trânsito Brasileiro e regulamentação do Contran). As imagens do site têm duas origens:</p>
<ul>
<li><strong>Desenho próprio:</strong> ${signs.filter(p => p.origin === 'code').length} placas e os diagramas de pintura de solo foram desenhados por código pela equipe do site, seguindo o padrão oficial de formas e cores.</li>
<li><strong>Wikimedia Commons, domínio público:</strong> ${commonsCount} placas vêm de arquivos marcados como domínio público na página de cada arquivo. A lista está abaixo, com link para a origem. Removemos apenas comentários e metadados de editor; o desenho não foi alterado.</li>
</ul>
${
  commonsCount
    ? `<div class="table-scroll" tabindex="0" role="region" aria-label="Arquivos do Wikimedia Commons"><table>
<thead><tr><th scope="col">Placa</th><th scope="col">Arquivo de origem</th><th scope="col">Autor indicado</th><th scope="col">Enviado por</th><th scope="col">Licença</th><th scope="col">Consulta</th></tr></thead>
<tbody>${signs
        .filter(p => p.origin === 'commons')
        .map(p => {
          const l = licenses[p.code];
          return `<tr><td><a href="${u(`/placas/${p.slug}/`)}">${esc(p.code)}</a></td><td><a href="${esc(l.page)}" rel="noopener noreferrer external">${esc(l.title)}</a></td><td>${esc(l.author)}</td><td>${esc(l.uploadedBy)}</td><td>${esc(l.license)}</td><td>${shortDate(l.consultedOn)}</td></tr>`;
        })
        .join('')}</tbody></table></div>`
    : ''
}`,
  };
}

function sign(context, p) {
  const { u, abs, questions, signs, licenses, config, types, signImg, questionLink } = context;
  const used = questions.filter(q => q.sign === p.code);
  const neighbors = signs.filter(x => x.type === p.type && x.code !== p.code);
  const i = signs.filter(x => x.type === p.type).findIndex(x => x.code === p.code);
  const near = [...neighbors.slice(Math.max(0, i - 3), i), ...neighbors.slice(i, i + 3)].slice(0, 6);
  const label = p.example ? p.name : `Placa ${p.code}: ${p.name}`;
  const license = licenses[p.code];
  return {
    path: `/placas/${p.slug}/`,
    title: p.example
      ? `${p.name.replace(' (exemplo)', '')}: como reconhecer`
      : `Placa ${p.code} (${p.name}): o que significa`,
    description: truncate(
      `${p.example ? p.name.replace(' (exemplo)', '') : `Placa ${p.code}, ${p.name.toLowerCase()}`}. ${p.meaning} Veja como reconhecer e o que fazer ao encontrá-la.`,
      165
    ),
    breadcrumbs: [
      ['/placas/', 'Placas'],
      [`/placas/${p.slug}/`, p.example ? p.name.replace(' (exemplo)', '') : p.code],
    ],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'DefinedTerm',
        name: p.name,
        ...(p.example ? {} : { termCode: p.code }),
        description: p.meaning,
        image: abs(`/assets/placas/${p.slug}.svg`),
        inDefinedTermSet: {
          '@type': 'DefinedTermSet',
          name: `Placas de trânsito do Brasil: ${types[p.type].name.toLowerCase()}`,
          url: abs('/placas/'),
        },
      },
    ],
    content: `
<article class="sign-page">
<div class="sign-header">
<div class="sign-large">${signImg(p, 220)}</div>
<div>
<p class="eyebrow">${esc(types[p.type].plural)}${p.example ? ' · exemplo ilustrativo' : ` · código ${esc(p.code)}`}</p>
<h1>${esc(label)}</h1>
<p class="lead">${esc(p.meaning)}</p>
</div>
</div>
<h2>O que fazer</h2>
<p>${esc(p.tip)}</p>
<h2>Como reconhecer</h2>
<p>${esc(types[p.type].summary)}</p>
${used.length ? `<h2>Questões com esta placa</h2><ul class="questions-list">${used.map(questionLink).join('')}</ul>` : ''}
<p class="actions"><a class="button" href="${u('/placas/quiz/')}">Treinar no quiz de placas</a> <a class="button button-light" href="${u('/placas/')}">Ver todas as placas</a></p>
</article>
<section aria-labelledby="t-neighbors">
<h2 id="t-neighbors">Outras ${esc(types[p.type].plural.toLowerCase())}</h2>
<ul class="signs-grid">${near.map(x => signCard(context, x)).join('\n')}</ul>
</section>
<p class="muted">${license ? `Imagem: <a href="${esc(license.page)}" rel="noopener noreferrer external">${esc(license.title)}</a>, Wikimedia Commons, domínio público.` : `Imagem desenhada pela Equipe ${esc(config.name)} conforme o padrão oficial.`} Fonte do significado: Anexo II do Código de Trânsito Brasileiro. <a href="${u('/placas/creditos/')}">Créditos das imagens</a>.</p>`,
  };
}

export const signPages = context => [
  catalog(context),
  quiz(context),
  credits(context),
  ...context.signs.map(p => sign(context, p)),
];
