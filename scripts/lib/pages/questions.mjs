// List of questions and one page per question.
import { esc } from '../layout.mjs';
import { truncate } from './context.mjs';

const DIFFICULTY = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

function questionsList(context) {
  const { modules, questions, byModule, questionLink, independenceNotice } = context;
  return {
    path: '/questoes/',
    title: `Questões comentadas da prova teórica da CNH (${questions.length} questões)`,
    description: `Lista com as ${questions.length} questões do site sobre legislação de trânsito, sinalização, direção defensiva, primeiros socorros e meio ambiente, todas com resposta comentada.`,
    breadcrumbs: [['/questoes/', 'Questões']],
    content: `
<h1>Todas as questões comentadas</h1>
<p class="lead">${questions.length} questões originais, cada uma com resposta, explicação e base legal. Clique para ver a página da questão.</p>
${independenceNotice}
${modules.map(m => `<h2 id="${m.id}">${esc(m.name)} <span class="count">(${byModule.get(m.id).length})</span></h2>\n<ol class="questions-list">${byModule.get(m.id).map(questionLink).join('\n')}</ol>`).join('\n')}`,
  };
}

/** schema.org Quiz, with the answer and the explanation. */
function structuredData(context, q, m, t, sign) {
  const { abs, config } = context;
  return {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: `Questão ${q.id}: ${m.name}`,
    inLanguage: 'pt-BR',
    about: { '@type': 'Thing', name: `Prova teórica da CNH: ${t.name}` },
    educationalUse: 'Preparação para a prova teórica de habilitação',
    author: { '@type': 'Organization', name: `Equipe ${config.name}` },
    hasPart: [
      {
        '@type': 'Question',
        eduQuestionType: 'Multiple choice',
        text: q.statement,
        ...(sign ? { image: abs(`/assets/placas/${sign.slug}.svg`) } : {}),
        suggestedAnswer: q.options.filter((_, i) => i !== q.correctOption).map(a => ({ '@type': 'Answer', text: a })),
        acceptedAnswer: {
          '@type': 'Answer',
          text: q.options[q.correctOption],
          answerExplanation: { '@type': 'Comment', text: `${q.explanation} Base legal: ${q.legalBasis}.` },
        },
      },
    ],
  };
}

function question(context, q, index) {
  const { u, adSlot, questions, config, moduleOf, signOf, checkedDate, signImg, questionLink } = context;
  const m = moduleOf.get(q.module);
  const t = m.topics.find(topic => topic.id === q.topic);
  const sign = q.sign ? signOf.get(q.sign) : null;
  const inTopic = questions.filter(x => x.id !== q.id && x.module === q.module && x.topic === q.topic);
  const inModule = questions.filter(x => x.id !== q.id && x.module === q.module && x.topic !== q.topic);
  const related = [...inTopic, ...inModule].slice(0, 5);
  const previous = questions[index - 1];
  const next = questions[index + 1];
  return {
    path: `/questoes/${q.id}/`,
    title: `${truncate(q.statement, 78)} (questão ${q.id})`,
    description: truncate(
      `Questão ${q.id} de ${m.name.toLowerCase()}, tema ${t.name.toLowerCase()}, com resposta comentada. Base legal: ${q.legalBasis}.`,
      165
    ),
    scripts: ['question'],
    ogType: 'article',
    breadcrumbs: [
      ['/assuntos/', 'Assuntos'],
      [`/assuntos/${m.id}/`, m.name],
      [`/assuntos/${m.id}/${t.id}/`, t.name],
      [`/questoes/${q.id}/`, `Questão ${q.id}`],
    ],
    jsonld: [structuredData(context, q, m, t, sign)],
    content: `
<article class="question-page">
<p class="eyebrow">Questão ${q.id} · <a href="${u(`/assuntos/${m.id}/`)}">${esc(m.name)}</a> · <a href="${u(`/assuntos/${m.id}/${t.id}/`)}">${esc(t.name)}</a> · dificuldade ${DIFFICULTY[q.difficulty].toLowerCase()}</p>
<h1 class="statement-title">${esc(q.statement)}</h1>
<div id="interactive-question">
${sign ? `<p class="question-sign">${signImg(sign, 150, 'Imagem da placa citada na questão')}</p>` : ''}
<ol class="static-options" type="A">
${q.options.map(a => `<li>${esc(a)}</li>`).join('\n')}
</ol>
<details class="answer">
<summary>Ver a resposta e a explicação</summary>
<p><strong>Resposta correta:</strong> ${LETTERS[q.correctOption]}) ${esc(q.options[q.correctOption])}</p>
<p>${esc(q.explanation)}</p>
<p class="legal-basis"><strong>Base legal:</strong> ${esc(q.legalBasis)}</p>
</details>
</div>
<script type="application/json" id="question-data">${JSON.stringify({ q, sign: sign ? { slug: sign.slug } : null }).replace(/</g, '\\u003c')}</script>
${sign ? `<p>Esta questão usa a placa <a href="${u(`/placas/${sign.slug}/`)}">${esc(sign.code)}, ${esc(sign.name.toLowerCase())}</a>.</p>` : ''}
<p class="actions"><a class="button" href="${u(`/treino/?m=${m.id}&t=${t.id}`)}">Treinar mais questões deste tema</a> <a class="button button-light" href="${u('/simulado/')}">Fazer um simulado</a></p>
</article>
${adSlot('question')}
<section aria-labelledby="t-related">
<h2 id="t-related">Questões relacionadas</h2>
<ul class="questions-list">${related.map(questionLink).join('\n')}</ul>
</section>
<nav class="prev-next" aria-label="Outras questões">
${previous ? `<a rel="prev" href="${u(`/questoes/${previous.id}/`)}">Questão anterior (${previous.id})</a>` : '<span></span>'}
${next ? `<a rel="next" href="${u(`/questoes/${next.id}/`)}">Próxima questão (${next.id})</a>` : '<span></span>'}
</nav>
<p class="muted">Questão original da Equipe ${esc(config.name)}, conferida em ${checkedDate}. Achou um erro? <a href="${u('/contato/')}">Avise a gente</a>.</p>`,
  };
}

export const questionPages = context => [
  questionsList(context),
  ...context.questions.map((q, index) => question(context, q, index)),
];
