// Home page.
import { esc } from '../layout.mjs';

function homeQuestions(context) {
  const { exam } = context;
  return [
    [
      'O simulado é igual à prova do Detran?',
      `O formato é o mesmo previsto na Resolução Contran nº 1.020/2025: ${exam.questionCount} questões de múltipla escolha, ${exam.optionCount} alternativas cada, ${exam.minutes} minutos e aprovação com ${exam.passingScore} acertos. As questões, porém, são originais do site. Elas cobrem o mesmo conteúdo, mas não são as do Banco Nacional de Questões.`,
    ],
    [
      'Preciso fazer cadastro?',
      'Não. O site não tem login nem cadastro. Seu progresso fica guardado apenas no seu navegador e você pode apagá-lo quando quiser na página Progresso.',
    ],
    [
      'O site é gratuito?',
      'Sim, todo o conteúdo é gratuito. Se houver anúncios ou links de afiliado, eles aparecem sempre identificados como tal.',
    ],
    [
      'Dá para tirar a CNH sem autoescola?',
      'Para as categorias A e B, sim. Desde dezembro de 2025 o curso teórico pode ser feito gratuitamente pelo aplicativo CNH do Brasil e as aulas práticas podem ser com instrutor autônomo autorizado. As provas e os exames continuam obrigatórios. Veja o guia sobre CNH sem autoescola.',
    ],
    [
      'Fazer simulados garante a aprovação?',
      'Não. Nenhum site pode garantir aprovação. O simulado mostra como está o seu desempenho e quais assuntos precisam de mais estudo.',
    ],
  ];
}

function howToStudy(context) {
  const { u, exam, signs } = context;
  return `<section aria-labelledby="t-study">
<h2 id="t-study">Como você quer estudar hoje?</h2>
<ul class="cards-grid">
<li><a class="card" href="${u('/simulado/')}"><strong>Simulado completo</strong><span>${exam.questionCount} questões, relógio correndo e resultado de aprovado ou reprovado, com revisão comentada.</span></a></li>
<li><a class="card" href="${u('/treino/')}"><strong>Treino por assunto</strong><span>Escolha um assunto e veja a explicação logo depois de cada resposta.</span></a></li>
<li><a class="card" href="${u('/minhas-erradas/')}"><strong>Minhas erradas</strong><span>O site repete o que você errou até você acertar ${3} vezes seguidas.</span></a></li>
<li><a class="card" href="${u('/questao-do-dia/')}"><strong>Questão do dia</strong><span>Uma questão nova por dia, a mesma para todo mundo.</span></a></li>
<li><a class="card" href="${u('/placas/')}"><strong>Placas de trânsito</strong><span>${signs.length} placas para consultar e um quiz para treinar o reconhecimento.</span></a></li>
<li><a class="card" href="${u('/progresso/')}"><strong>Meu progresso</strong><span>Acertos por assunto, histórico de simulados e um retrato honesto de como você está.</span></a></li>
</ul>
</section>`;
}

function featuredGuides(context) {
  const { u, guides } = context;
  return `<section aria-labelledby="t-guides">
<h2 id="t-guides">Guias para tirar a CNH</h2>
<ul class="guides-list">
${guides
  .slice(0, 6)
  .map(g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.data.title)}</a><span>${esc(g.data.summary)}</span></li>`)
  .join('\n')}
</ul>
<p><a href="${u('/guias/')}">Ver todos os ${guides.length} guias</a>, as <a href="${u('/tabelas/')}">tabelas de multas, pontos e velocidade</a> e o <a href="${u('/detran/')}">Detran do seu estado</a>.</p>
</section>`;
}

function structuredData({ abs, config }, homeFaq) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: config.name,
      url: abs('/'),
      inLanguage: 'pt-BR',
      description: 'Simulados e material de estudo para a prova teórica da CNH.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: homeFaq.map(([p, r]) => ({
        '@type': 'Question',
        name: p,
        acceptedAnswer: { '@type': 'Answer', text: r },
      })),
    },
  ];
}

function home(context) {
  const {
    u,
    supportBlock,
    exam,
    modules,
    questions,
    config,
    signOf,
    byModule,
    checkedDate,
    signImg,
    independenceNotice,
  } = context;
  const homeFaq = homeQuestions(context);
  const featuredSigns = ['R-1', 'R-2', 'R-6c', 'R-19', 'A-18', 'A-14', 'R-3', 'A-12']
    .map(code => signOf.get(code))
    .filter(Boolean);
  return {
    path: '/',
    title: `${config.name}: simulado da prova teórica da CNH com respostas comentadas`,
    description: `Simulado grátis no formato da prova teórica do Detran: ${exam.questionCount} questões, ${exam.minutes} minutos, ${exam.passingScore} acertos para passar. Toda resposta tem explicação e base legal.`,
    className: 'home-page',
    scripts: ['home'],
    jsonld: structuredData(context, homeFaq),
    content: `
<section class="hero">
<div>
<p class="eyebrow">Prova teórica da CNH</p>
<h1>Estude para a prova do Detran entendendo o porquê de cada resposta</h1>
<p class="hero-text">Simulado no formato da prova, treino por assunto e revisão do que você erra. Cada questão vem com explicação e com o artigo da lei que sustenta a resposta. Grátis e sem cadastro.</p>
<p class="actions"><a class="button button-large" href="${u('/simulado/')}">Fazer um simulado</a> <a class="button button-light button-large" href="${u('/treino/')}">Treinar por assunto</a></p>
</div>
<dl class="exam-score" aria-label="Formato da prova teórica">
<div><dt>Questões</dt><dd>${exam.questionCount}</dd></div>
<div><dt>Para passar</dt><dd>${exam.passingScore}</dd></div>
<div><dt>Minutos</dt><dd>${exam.minutes}</dd></div>
<div><dt>Alternativas</dt><dd>${exam.optionCount}</dd></div>
<p>Regras da <a href="${u('/guias/como-e-a-prova-teorica/')}">Resolução Contran nº 1.020/2025</a>, conferidas em ${checkedDate}.</p>
</dl>
</section>
<div id="resume" class="resume" hidden></div>
${howToStudy(context)}
<section aria-labelledby="t-subjects">
<h2 id="t-subjects">Assuntos da prova</h2>
<p>O conteúdo oficial do curso teórico tem quatro blocos (Portaria Senatran nº 923/2025). Aqui eles estão divididos em seis assuntos, com ${questions.length} questões comentadas.</p>
<ul class="cards-grid subjects-grid">
${modules.map(m => `<li><a class="card" href="${u(`/assuntos/${m.id}/`)}"><strong>${esc(m.name)}</strong><span>${esc(m.description)}</span><span class="card-footer">${byModule.get(m.id).length} questões</span></a></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="t-signs" class="signs-strip">
<h2 id="t-signs">Placas que mais confundem</h2>
<ul class="signs-row">
${featuredSigns.map(p => `<li><a href="${u(`/placas/${p.slug}/`)}">${signImg(p, 84)}<span>${esc(p.name)}</span></a></li>`).join('\n')}
</ul>
<p><a href="${u('/placas/')}">Ver todas as placas</a> ou <a href="${u('/placas/quiz/')}">fazer o quiz de placas</a>.</p>
</section>
${featuredGuides(context)}
<section aria-labelledby="t-faq">
<h2 id="t-faq">Perguntas frequentes</h2>
${homeFaq.map(([p, r]) => `<details class="faq"><summary>${esc(p)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</section>
${independenceNotice}
${supportBlock()}`,
  };
}

export const homePages = context => [home(context)];
