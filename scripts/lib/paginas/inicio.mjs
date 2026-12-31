// Página inicial.
import { esc } from '../layout.mjs';

function perguntasDaHome(contexto) {
  const { prova } = contexto;
  return [
    [
      'O simulado é igual à prova do Detran?',
      `O formato é o mesmo previsto na Resolução Contran nº 1.020/2025: ${prova.questoes} questões de múltipla escolha, ${prova.alternativas} alternativas cada, ${prova.minutos} minutos e aprovação com ${prova.acertos} acertos. As questões, porém, são originais do site. Elas cobrem o mesmo conteúdo, mas não são as do Banco Nacional de Questões.`,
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

function comoEstudar(contexto) {
  const { u, prova, placas } = contexto;
  return `<section aria-labelledby="t-estudar">
<h2 id="t-estudar">Como você quer estudar hoje?</h2>
<ul class="grade-cartoes">
<li><a class="cartao" href="${u('/simulado/')}"><strong>Simulado completo</strong><span>${prova.questoes} questões, relógio correndo e resultado de aprovado ou reprovado, com revisão comentada.</span></a></li>
<li><a class="cartao" href="${u('/treino/')}"><strong>Treino por assunto</strong><span>Escolha um assunto e veja a explicação logo depois de cada resposta.</span></a></li>
<li><a class="cartao" href="${u('/minhas-erradas/')}"><strong>Minhas erradas</strong><span>O site repete o que você errou até você acertar ${3} vezes seguidas.</span></a></li>
<li><a class="cartao" href="${u('/questao-do-dia/')}"><strong>Questão do dia</strong><span>Uma questão nova por dia, a mesma para todo mundo.</span></a></li>
<li><a class="cartao" href="${u('/placas/')}"><strong>Placas de trânsito</strong><span>${placas.length} placas para consultar e um quiz para treinar o reconhecimento.</span></a></li>
<li><a class="cartao" href="${u('/progresso/')}"><strong>Meu progresso</strong><span>Acertos por assunto, histórico de simulados e um retrato honesto de como você está.</span></a></li>
</ul>
</section>`;
}

function guiasEmDestaque(contexto) {
  const { u, guias } = contexto;
  return `<section aria-labelledby="t-guias">
<h2 id="t-guias">Guias para tirar a CNH</h2>
<ul class="lista-guias">
${guias
  .slice(0, 6)
  .map(
    g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.dados.titulo)}</a><span>${esc(g.dados.resumo)}</span></li>`
  )
  .join('\n')}
</ul>
<p><a href="${u('/guias/')}">Ver todos os ${guias.length} guias</a>, as <a href="${u('/tabelas/')}">tabelas de multas, pontos e velocidade</a> e o <a href="${u('/detran/')}">Detran do seu estado</a>.</p>
</section>`;
}

function dadosEstruturados({ abs, config }, faqHome) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: config.nome,
      url: abs('/'),
      inLanguage: 'pt-BR',
      description: 'Simulados e material de estudo para a prova teórica da CNH.',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqHome.map(([p, r]) => ({
        '@type': 'Question',
        name: p,
        acceptedAnswer: { '@type': 'Answer', text: r },
      })),
    },
  ];
}

function inicio(contexto) {
  const {
    u,
    blocoApoio,
    prova,
    modulos,
    questoes,
    config,
    placaDe,
    porModulo,
    conferido,
    imgPlaca,
    avisoIndependente,
  } = contexto;
  const faqHome = perguntasDaHome(contexto);
  const placasDestaque = ['R-1', 'R-2', 'R-6c', 'R-19', 'A-18', 'A-14', 'R-3', 'A-12']
    .map(cod => placaDe.get(cod))
    .filter(Boolean);
  return {
    caminho: '/',
    titulo: `${config.nome}: simulado da prova teórica da CNH com respostas comentadas`,
    descricao: `Simulado grátis no formato da prova teórica do Detran: ${prova.questoes} questões, ${prova.minutos} minutos, ${prova.acertos} acertos para passar. Toda resposta tem explicação e base legal.`,
    classe: 'pagina-inicio',
    scripts: ['inicio'],
    jsonld: dadosEstruturados(contexto, faqHome),
    conteudo: `
<section class="heroi">
<div>
<p class="sobretitulo">Prova teórica da CNH</p>
<h1>Estude para a prova do Detran entendendo o porquê de cada resposta</h1>
<p class="heroi-texto">Simulado no formato da prova, treino por assunto e revisão do que você erra. Cada questão vem com explicação e com o artigo da lei que sustenta a resposta. Grátis e sem cadastro.</p>
<p class="acoes"><a class="botao botao-grande" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve botao-grande" href="${u('/treino/')}">Treinar por assunto</a></p>
</div>
<dl class="placar-prova" aria-label="Formato da prova teórica">
<div><dt>Questões</dt><dd>${prova.questoes}</dd></div>
<div><dt>Para passar</dt><dd>${prova.acertos}</dd></div>
<div><dt>Minutos</dt><dd>${prova.minutos}</dd></div>
<div><dt>Alternativas</dt><dd>${prova.alternativas}</dd></div>
<p>Regras da <a href="${u('/guias/como-e-a-prova-teorica/')}">Resolução Contran nº 1.020/2025</a>, conferidas em ${conferido}.</p>
</dl>
</section>
<div id="retomar" class="retomar" hidden></div>
${comoEstudar(contexto)}
<section aria-labelledby="t-assuntos">
<h2 id="t-assuntos">Assuntos da prova</h2>
<p>O conteúdo oficial do curso teórico tem quatro blocos (Portaria Senatran nº 923/2025). Aqui eles estão divididos em seis assuntos, com ${questoes.length} questões comentadas.</p>
<ul class="grade-cartoes grade-assuntos">
${modulos.map(m => `<li><a class="cartao" href="${u(`/assuntos/${m.id}/`)}"><strong>${esc(m.nome)}</strong><span>${esc(m.descricao)}</span><span class="cartao-rodape">${porModulo.get(m.id).length} questões</span></a></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="t-placas" class="faixa-placas">
<h2 id="t-placas">Placas que mais confundem</h2>
<ul class="fila-placas">
${placasDestaque.map(p => `<li><a href="${u(`/placas/${p.slug}/`)}">${imgPlaca(p, 84)}<span>${esc(p.nome)}</span></a></li>`).join('\n')}
</ul>
<p><a href="${u('/placas/')}">Ver todas as placas</a> ou <a href="${u('/placas/quiz/')}">fazer o quiz de placas</a>.</p>
</section>
${guiasEmDestaque(contexto)}
<section aria-labelledby="t-faq">
<h2 id="t-faq">Perguntas frequentes</h2>
${faqHome.map(([p, r]) => `<details class="faq"><summary>${esc(p)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</section>
${avisoIndependente}
${blocoApoio()}`,
  };
}

export const paginasDeInicio = contexto => [inicio(contexto)];
