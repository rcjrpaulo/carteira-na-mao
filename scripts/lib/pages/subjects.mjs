// Subjects of the exam (modules) and the topics of each one.
import { esc } from '../layout.mjs';
import { truncate } from './context.mjs';

function subjectsList(context) {
  const { u, modules, byModule } = context;
  return {
    path: '/assuntos/',
    title: 'Assuntos da prova teórica da CNH: o que cai e como estudar',
    description:
      'Os assuntos cobrados na prova teórica do Detran, organizados conforme o conteúdo oficial da Portaria Senatran 923/2025, com questões comentadas de cada um.',
    breadcrumbs: [['/assuntos/', 'Assuntos']],
    content: `
<h1>Assuntos da prova teórica</h1>
<p class="lead">O conteúdo do curso teórico da primeira habilitação está na Portaria Senatran nº 923/2025, em quatro blocos. Para estudar, dividimos esses blocos em seis assuntos.</p>
<ul class="cards-grid subjects-grid">
${modules.map(m => `<li><a class="card" href="${u(`/assuntos/${m.id}/`)}"><strong>${esc(m.name)}</strong><span>${esc(m.description)}</span><span class="card-footer">${byModule.get(m.id).length} questões · bloco oficial: ${esc(m.block)}</span></a></li>`).join('\n')}
</ul>
<h2>Os quatro blocos oficiais</h2>
<div class="table-scroll" tabindex="0" role="region" aria-label="Blocos oficiais e assuntos do site"><table>
<thead><tr><th scope="col">Bloco da Portaria 923/2025</th><th scope="col">Assuntos no site</th></tr></thead>
<tbody>${[...new Set(modules.map(m => m.block))]
      .map(
        b =>
          `<tr><td>${esc(b)}</td><td>${modules
            .filter(m => m.block === b)
            .map(m => `<a href="${u(`/assuntos/${m.id}/`)}">${esc(m.name)}</a>`)
            .join(', ')}</td></tr>`
      )
      .join('')}</tbody>
</table></div>
<p>Fonte: <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf" rel="noopener noreferrer external">Portaria Senatran nº 923, de 10 de dezembro de 2025</a>. Veja também <a href="${u('/guias/como-e-a-prova-teorica/')}">como é a prova teórica</a>.</p>`,
  };
}

function subject(context, m) {
  const { u, exam, byModule, questionLink } = context;
  const qs = byModule.get(m.id);
  return {
    path: `/assuntos/${m.id}/`,
    title: `${m.name}: questões comentadas para a prova teórica`,
    description: truncate(
      `${m.name} na prova teórica da CNH: ${m.description} ${qs.length} questões com explicação e base legal.`,
      160
    ),
    breadcrumbs: [
      ['/assuntos/', 'Assuntos'],
      [`/assuntos/${m.id}/`, m.name],
    ],
    content: `
<p class="eyebrow">Assunto da prova · bloco oficial "${esc(m.block)}"</p>
<h1>${esc(m.name)}</h1>
<p class="lead">${esc(m.description)}</p>
<p class="actions"><a class="button" href="${u(`/treino/?m=${m.id}`)}">Treinar este assunto</a> <a class="button button-light" href="${u('/simulado/')}">Fazer simulado completo</a></p>
<p>No simulado do site, ${exam.distribution[m.id]} das ${exam.questionCount} questões são deste assunto. O banco tem ${qs.length} questões sobre ele.</p>
<h2>Temas</h2>
<ul class="cards-grid">
${m.topics
  .map(t => {
    const n = qs.filter(q => q.topic === t.id).length;
    return `<li><a class="card" href="${u(`/assuntos/${m.id}/${t.id}/`)}"><strong>${esc(t.name)}</strong><span>${esc(t.description)}</span><span class="card-footer">${n} ${n === 1 ? 'questão' : 'questões'}</span></a></li>`;
  })
  .join('\n')}
</ul>
${m.id === 'sinalizacao' ? `<p>Para consultar as placas uma a uma, veja o <a href="${u('/placas/')}">catálogo de placas de trânsito</a>.</p>` : ''}
${m.id === 'infracoes' ? `<p>Para consulta rápida, veja as tabelas de <a href="${u('/tabelas/infracoes-e-pontos/')}">infrações e pontos</a> e de <a href="${u('/tabelas/valores-das-multas/')}">valores das multas</a>.</p>` : ''}
${m.id === 'circulacao' ? `<p>Para consulta rápida, veja a tabela de <a href="${u('/tabelas/limites-de-velocidade/')}">limites de velocidade por tipo de via</a>.</p>` : ''}
<h2>Todas as questões de ${esc(m.name.toLowerCase())}</h2>
<ol class="questions-list">
${qs.map(questionLink).join('\n')}
</ol>`,
  };
}

function topic(context, m, t) {
  const { u, byModule, questionLink } = context;
  const qt = byModule.get(m.id).filter(q => q.topic === t.id);
  return {
    path: `/assuntos/${m.id}/${t.id}/`,
    title: `${t.name}: questões comentadas (${m.name})`,
    description: truncate(
      `${t.name} na prova teórica da CNH. ${t.description} ${qt.length} ${qt.length === 1 ? 'questão comentada' : 'questões comentadas'} com base legal.`,
      160
    ),
    breadcrumbs: [
      ['/assuntos/', 'Assuntos'],
      [`/assuntos/${m.id}/`, m.name],
      [`/assuntos/${m.id}/${t.id}/`, t.name],
    ],
    content: `
<p class="eyebrow">Tema de <a href="${u(`/assuntos/${m.id}/`)}">${esc(m.name)}</a></p>
<h1>${esc(t.name)}</h1>
<p class="lead">${esc(t.description)}</p>
<p class="actions"><a class="button" href="${u(`/treino/?m=${m.id}&t=${t.id}`)}">Treinar este tema</a></p>
<h2>Questões comentadas</h2>
${qt.length ? `<ol class="questions-list">${qt.map(questionLink).join('\n')}</ol>` : '<p>Ainda não há questões deste tema no banco. Ele faz parte do conteúdo oficial e receberá questões nas próximas atualizações.</p>'}
<h2>Outros temas de ${esc(m.name.toLowerCase())}</h2>
<ul class="plain-list">${m.topics
      .filter(x => x.id !== t.id)
      .map(x => `<li><a href="${u(`/assuntos/${m.id}/${x.id}/`)}">${esc(x.name)}</a></li>`)
      .join('')}</ul>`,
  };
}

export const subjectPages = context => [
  subjectsList(context),
  ...context.modules.flatMap(m => [subject(context, m), ...m.topics.map(t => topic(context, m, t))]),
];
