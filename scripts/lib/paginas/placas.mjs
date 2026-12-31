// Catálogo de placas, quiz, créditos das imagens e uma página por placa.
import { marcasViarias } from '../../../src/placas.mjs';
import { esc, dataCurta } from '../layout.mjs';
import { cortar } from './contexto.mjs';

function cartaoDePlaca(contexto, p) {
  const { u, imgPlaca } = contexto;
  return `<li><a href="${u(`/placas/${p.slug}/`)}">${imgPlaca(p, 96)}<span class="placa-codigo">${p.exemplo ? 'Exemplo' : esc(p.codigo)}</span><span class="placa-nome">${esc(p.nome.replace(' (exemplo)', ''))}</span></a></li>`;
}

const doCommons = placas => placas.filter(p => p.origem === 'commons');

function catalogo(contexto) {
  const { u, placas, tipos } = contexto;
  const marcas = marcasViarias();
  const nCommons = doCommons(placas).length;
  return {
    caminho: '/placas/',
    titulo: 'Placas de trânsito do Brasil: significado de cada uma',
    descricao: `Catálogo com ${placas.length} placas de trânsito brasileiras (regulamentação, advertência e indicação), com o significado de cada uma, pintura de solo, semáforo e sinais do agente.`,
    migalhas: [['/placas/', 'Placas']],
    conteudo: `
<h1>Placas de trânsito</h1>
<p class="lide">${placas.length} placas para consultar, com o significado e a conduta esperada. Clique em uma placa para ver os detalhes e as questões em que ela aparece.</p>
<p class="acoes"><a class="botao" href="${u('/placas/quiz/')}">Fazer o quiz de placas</a> <a class="botao botao-leve" href="${u('/treino/?m=sinalizacao')}">Treinar questões de sinalização</a></p>
<nav class="indice-pagina" aria-label="Nesta página"><a href="#regulamentacao">Regulamentação</a><a href="#advertencia">Advertência</a><a href="#indicacao">Indicação</a><a href="#horizontal">Pintura de solo</a><a href="#semaforo">Semáforo</a><a href="#agente">Sinais do agente</a></nav>
${['regulamentacao', 'advertencia', 'indicacao']
  .map(tipo => {
    const lista = placas.filter(p => p.tipo === tipo);
    return `<section aria-labelledby="${tipo}"><h2 id="${tipo}">${tipos[tipo].plural} <span class="contagem">(${lista.length})</span></h2><p>${esc(tipos[tipo].resumo)}</p>${tipo === 'indicacao' ? '<p class="suave">As placas de indicação variam conforme o lugar e o texto. Os desenhos abaixo são exemplos ilustrativos de cada grupo, com textos fictícios.</p>' : ''}<ul class="grade-placas">${lista.map(p => cartaoDePlaca(contexto, p)).join('\n')}</ul></section>`;
  })
  .join('\n')}
<section aria-labelledby="horizontal">
<h2 id="horizontal">Sinalização horizontal (pintura de solo)</h2>
<p>As marcas pintadas no pavimento organizam o fluxo e complementam as placas. A cor diz muito: amarelo separa sentidos opostos; branco separa faixas do mesmo sentido e marca travessias; vermelho marca ciclovias e ciclofaixas; azul aparece em símbolos como o de vagas reservadas.</p>
<ul class="grade-marcas">
${marcas.map(x => `<li>${x.svg}<strong>${esc(x.nome)}</strong><span>${esc(x.significado)}</span></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="semaforo">
<h2 id="semaforo">Semáforo</h2>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Luzes do semáforo"><table>
<thead><tr><th scope="col">Luz</th><th scope="col">O que significa para o condutor</th></tr></thead>
<tbody>
<tr><td><span class="luz luz-vermelha" aria-hidden="true"></span> Vermelha</td><td>Pare. Avançar o sinal vermelho é infração gravíssima (CTB, art. 208).</td></tr>
<tr><td><span class="luz luz-amarela" aria-hidden="true"></span> Amarela</td><td>Atenção: o sinal vai fechar. Pare, a não ser que a parada crie perigo para quem vem atrás.</td></tr>
<tr><td><span class="luz luz-verde" aria-hidden="true"></span> Verde</td><td>Siga, se o cruzamento estiver livre. Não entre se for ficar parado no meio dele.</td></tr>
<tr><td><span class="luz luz-amarela luz-pisca" aria-hidden="true"></span> Amarela piscando</td><td>Atenção redobrada: reduza e siga com cuidado, respeitando as regras de preferência.</td></tr>
</tbody></table></div>
</section>
<section aria-labelledby="agente">
<h2 id="agente">Sinais do agente de trânsito</h2>
<p>As ordens do agente de trânsito valem mais do que o semáforo, as placas e as demais regras (CTB, art. 89). Os sinais de apito são três:</p>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Sinais sonoros do agente"><table>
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
<p class="suave">Fonte dos nomes e significados: Anexo II do Código de Trânsito Brasileiro e regulamentação de sinalização do Contran. ${nCommons ? `${nCommons} desenhos vêm do Wikimedia Commons, em domínio público; os demais foram desenhados pela equipe do site.` : 'Os desenhos foram feitos pela equipe do site.'} Veja os <a href="${u('/placas/creditos/')}">créditos e licenças das imagens</a>.</p>`,
  };
}

function quiz(contexto) {
  const { u, app } = contexto;
  return {
    caminho: '/placas/quiz/',
    titulo: 'Quiz de placas de trânsito: você reconhece todas?',
    descricao:
      'Teste se você reconhece as placas de trânsito brasileiras. Dez placas por rodada, com o significado de cada uma logo depois da resposta. Grátis.',
    scripts: ['placas-quiz'],
    migalhas: [
      ['/placas/', 'Placas'],
      ['/placas/quiz/', 'Quiz'],
    ],
    conteudo: `
<h1>Quiz de placas</h1>
<p class="lide">Dez placas por rodada. Olhe o desenho e escolha o nome certo.</p>
${app('app-placas', 'Separando as placas…')}
<p>Prefere estudar antes? Veja o <a href="${u('/placas/')}">catálogo de placas</a>.</p>`,
  };
}

function creditos(contexto) {
  const { u, placas, licencas } = contexto;
  const nCommons = doCommons(placas).length;
  return {
    caminho: '/placas/creditos/',
    titulo: 'Créditos e licenças das imagens das placas',
    descricao:
      'Origem e licença de cada imagem de placa de trânsito usada no site: arquivos em domínio público do Wikimedia Commons e desenhos próprios feitos por código.',
    migalhas: [
      ['/placas/', 'Placas'],
      ['/placas/creditos/', 'Créditos das imagens'],
    ],
    conteudo: `
<h1>Créditos e licenças das imagens</h1>
<p>As placas de trânsito brasileiras são definidas em norma pública (Anexo II do Código de Trânsito Brasileiro e regulamentação do Contran). As imagens do site têm duas origens:</p>
<ul>
<li><strong>Desenho próprio:</strong> ${placas.filter(p => p.origem === 'codigo').length} placas e os diagramas de pintura de solo foram desenhados por código pela equipe do site, seguindo o padrão oficial de formas e cores.</li>
<li><strong>Wikimedia Commons, domínio público:</strong> ${nCommons} placas vêm de arquivos marcados como domínio público na página de cada arquivo. A lista está abaixo, com link para a origem. Removemos apenas comentários e metadados de editor; o desenho não foi alterado.</li>
</ul>
${
  nCommons
    ? `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Arquivos do Wikimedia Commons"><table>
<thead><tr><th scope="col">Placa</th><th scope="col">Arquivo de origem</th><th scope="col">Autor indicado</th><th scope="col">Enviado por</th><th scope="col">Licença</th><th scope="col">Consulta</th></tr></thead>
<tbody>${placas
        .filter(p => p.origem === 'commons')
        .map(p => {
          const l = licencas[p.codigo];
          return `<tr><td><a href="${u(`/placas/${p.slug}/`)}">${esc(p.codigo)}</a></td><td><a href="${esc(l.pagina)}" rel="noopener noreferrer external">${esc(l.titulo)}</a></td><td>${esc(l.autor)}</td><td>${esc(l.enviadoPor)}</td><td>${esc(l.licenca)}</td><td>${dataCurta(l.consultadoEm)}</td></tr>`;
        })
        .join('')}</tbody></table></div>`
    : ''
}`,
  };
}

function placa(contexto, p) {
  const { u, abs, questoes, placas, licencas, config, tipos, imgPlaca, linkQuestao } = contexto;
  const usadas = questoes.filter(q => q.placa === p.codigo);
  const vizinhas = placas.filter(x => x.tipo === p.tipo && x.codigo !== p.codigo);
  const i = placas.filter(x => x.tipo === p.tipo).findIndex(x => x.codigo === p.codigo);
  const perto = [...vizinhas.slice(Math.max(0, i - 3), i), ...vizinhas.slice(i, i + 3)].slice(0, 6);
  const rotulo = p.exemplo ? p.nome : `Placa ${p.codigo}: ${p.nome}`;
  const lic = licencas[p.codigo];
  return {
    caminho: `/placas/${p.slug}/`,
    titulo: p.exemplo
      ? `${p.nome.replace(' (exemplo)', '')}: como reconhecer`
      : `Placa ${p.codigo} (${p.nome}): o que significa`,
    descricao: cortar(
      `${p.exemplo ? p.nome.replace(' (exemplo)', '') : `Placa ${p.codigo}, ${p.nome.toLowerCase()}`}. ${p.significado} Veja como reconhecer e o que fazer ao encontrá-la.`,
      165
    ),
    migalhas: [
      ['/placas/', 'Placas'],
      [`/placas/${p.slug}/`, p.exemplo ? p.nome.replace(' (exemplo)', '') : p.codigo],
    ],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'DefinedTerm',
        name: p.nome,
        ...(p.exemplo ? {} : { termCode: p.codigo }),
        description: p.significado,
        image: abs(`/assets/placas/${p.slug}.svg`),
        inDefinedTermSet: {
          '@type': 'DefinedTermSet',
          name: `Placas de trânsito do Brasil: ${tipos[p.tipo].nome.toLowerCase()}`,
          url: abs('/placas/'),
        },
      },
    ],
    conteudo: `
<article class="pagina-placa">
<div class="placa-topo">
<div class="placa-grande">${imgPlaca(p, 220)}</div>
<div>
<p class="sobretitulo">${esc(tipos[p.tipo].plural)}${p.exemplo ? ' · exemplo ilustrativo' : ` · código ${esc(p.codigo)}`}</p>
<h1>${esc(rotulo)}</h1>
<p class="lide">${esc(p.significado)}</p>
</div>
</div>
<h2>O que fazer</h2>
<p>${esc(p.dica)}</p>
<h2>Como reconhecer</h2>
<p>${esc(tipos[p.tipo].resumo)}</p>
${usadas.length ? `<h2>Questões com esta placa</h2><ul class="lista-questoes">${usadas.map(linkQuestao).join('')}</ul>` : ''}
<p class="acoes"><a class="botao" href="${u('/placas/quiz/')}">Treinar no quiz de placas</a> <a class="botao botao-leve" href="${u('/placas/')}">Ver todas as placas</a></p>
</article>
<section aria-labelledby="t-vizinhas">
<h2 id="t-vizinhas">Outras ${esc(tipos[p.tipo].plural.toLowerCase())}</h2>
<ul class="grade-placas">${perto.map(x => cartaoDePlaca(contexto, x)).join('\n')}</ul>
</section>
<p class="suave">${lic ? `Imagem: <a href="${esc(lic.pagina)}" rel="noopener noreferrer external">${esc(lic.titulo)}</a>, Wikimedia Commons, domínio público.` : `Imagem desenhada pela Equipe ${esc(config.nome)} conforme o padrão oficial.`} Fonte do significado: Anexo II do Código de Trânsito Brasileiro. <a href="${u('/placas/creditos/')}">Créditos das imagens</a>.</p>`,
  };
}

export const paginasDePlacas = contexto => [
  catalogo(contexto),
  quiz(contexto),
  creditos(contexto),
  ...contexto.placas.map(p => placa(contexto, p)),
];
