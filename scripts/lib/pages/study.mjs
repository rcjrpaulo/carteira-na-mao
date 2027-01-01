// Pages that house the study apps of the browser (src/js/): the HTML brings the explanation and the
// place where the module draws.
import { esc } from '../layout.mjs';

function mockExam(context) {
  const { u, exam, modules, byModule, independenceNotice, app } = context;
  return {
    path: '/simulado/',
    title: `Simulado da prova teórica do Detran: ${exam.questionCount} questões com correção comentada`,
    description: `Faça um simulado completo da prova teórica da CNH: ${exam.questionCount} questões, ${exam.minutes} minutos e aprovação com ${exam.passingScore} acertos. No fim, revise cada questão com explicação.`,
    scripts: ['mock-exam'],
    breadcrumbs: [['/simulado/', 'Simulado']],
    content: `
<h1>Simulado da prova teórica</h1>
<p class="lead">${exam.questionCount} questões sorteadas, ${exam.optionCount} alternativas cada, ${exam.minutes} minutos no relógio. Você é aprovado com ${exam.passingScore} acertos ou mais, como na prova real.</p>
${app('app-mock-exam', 'Preparando o simulado…')}
<section class="about-app" aria-labelledby="t-how">
<h2 id="t-how">Como este simulado funciona</h2>
<ul>
<li>O formato segue a <a href="${u('/guias/como-e-a-prova-teorica/')}">Resolução Contran nº 1.020/2025</a>: ${exam.questionCount} questões de múltipla escolha, ${exam.optionCount} alternativas com uma só correta, duração mínima de 1 hora e aprovação com ${exam.passingScore} acertos.</li>
<li>Durante o simulado você não vê se acertou. A correção vem no fim, com a explicação e a base legal de cada questão.</li>
<li>Você pode pular questões e voltar depois. Questão em branco conta como erro.</li>
<li>As questões que você errar vão para <a href="${u('/minhas-erradas/')}">Minhas erradas</a>.</li>
<li>Quem tem direito a tempo ampliado na prova (dislexia, TDAH ou TEA) pode ligar o tempo em dobro antes de começar.</li>
</ul>
<h3>Quantas questões de cada assunto</h3>
<div class="table-scroll" tabindex="0" role="region" aria-label="Distribuição das questões do simulado"><table>
<thead><tr><th scope="col">Assunto</th><th scope="col">Questões no simulado</th><th scope="col">Questões no banco</th></tr></thead>
<tbody>${modules.map(m => `<tr><td><a href="${u(`/assuntos/${m.id}/`)}">${esc(m.name)}</a></td><td>${exam.distribution[m.id]}</td><td>${byModule.get(m.id).length}</td></tr>`).join('')}</tbody>
</table></div>
<p class="muted">${esc(exam.distributionNote)}</p>
</section>
${independenceNotice}`,
  };
}

function practice(context) {
  const { u, modules, byModule, app } = context;
  return {
    path: '/treino/',
    title: 'Treino por assunto para a prova teórica da CNH',
    description:
      'Escolha um assunto da prova teórica do Detran e treine com correção na hora: cada resposta vem com explicação e base legal. Grátis, sem cadastro.',
    scripts: ['practice'],
    breadcrumbs: [['/treino/', 'Treino']],
    content: `
<h1>Treino por assunto</h1>
<p class="lead">Escolha um assunto. A cada resposta você vê na hora se acertou, a explicação e o artigo da lei.</p>
${app('app-practice', 'Carregando as questões…')}
<section class="about-app" aria-labelledby="t-practice-subjects">
<h2 id="t-practice-subjects">Assuntos disponíveis</h2>
<ul class="plain-list">
${modules.map(m => `<li><a href="${u(`/treino/?m=${m.id}`)}">${esc(m.name)}</a>: ${byModule.get(m.id).length} questões. <a href="${u(`/assuntos/${m.id}/`)}">Ver o conteúdo do assunto</a>.</li>`).join('\n')}
</ul>
<p>O treino dá prioridade às questões que você ainda não viu e às que mais errou.</p>
</section>`,
  };
}

function missed(context) {
  const { app } = context;
  return {
    path: '/minhas-erradas/',
    title: 'Minhas erradas: revise as questões que você errou',
    description:
      'Revisão espaçada das questões que você errou nos simulados e treinos. A questão só sai da lista depois de três acertos seguidos, em dias diferentes.',
    scripts: ['missed'],
    breadcrumbs: [['/minhas-erradas/', 'Minhas erradas']],
    content: `
<h1>Minhas erradas</h1>
<p class="lead">Tudo o que você erra no site vem para cá. A questão volta até você acertar 3 vezes seguidas.</p>
${app('app-missed', 'Procurando as suas erradas…')}
<section class="about-app" aria-labelledby="t-how-missed">
<h2 id="t-how-missed">Como funciona a revisão</h2>
<ol>
<li>Errou uma questão em qualquer lugar do site: ela entra na lista e pode ser revisada na hora.</li>
<li>Acertou na revisão pela primeira vez: ela volta no dia seguinte.</li>
<li>Acertou de novo: ela volta depois de 3 dias.</li>
<li>Acertou pela terceira vez seguida: sai da lista. Se errar no meio do caminho, a contagem recomeça.</li>
</ol>
<p>A lista fica guardada só neste navegador. Se você limpar os dados do navegador ou trocar de aparelho, ela começa vazia.</p>
</section>`,
  };
}

function dailyQuestion(context) {
  const { u, app } = context;
  return {
    path: '/questao-do-dia/',
    title: 'Questão do dia da prova teórica da CNH',
    description:
      'Uma questão comentada por dia sobre legislação de trânsito, placas, direção defensiva e primeiros socorros. A mesma questão para todos, trocada à meia-noite.',
    scripts: ['daily-question'],
    breadcrumbs: [['/questao-do-dia/', 'Questão do dia']],
    content: `
<h1>Questão do dia</h1>
<p class="lead">Uma questão por dia, a mesma para todo mundo. Ela muda à meia-noite, no horário de Brasília.</p>
${app('app-daily-question', 'Buscando a questão de hoje…')}
<p>Quer mais? Faça um <a href="${u('/simulado/')}">simulado completo</a> ou veja <a href="${u('/questoes/')}">todas as questões comentadas</a>.</p>`,
  };
}

function progress(context) {
  const { exam, app } = context;
  return {
    path: '/progresso/',
    title: 'Meu progresso nos estudos para a prova teórica',
    description:
      'Veja seus acertos por assunto, o histórico de simulados e um indicador honesto de como está seu desempenho. Os dados ficam só no seu navegador.',
    scripts: ['progress'],
    breadcrumbs: [['/progresso/', 'Progresso']],
    content: `
<h1>Meu progresso</h1>
<p class="lead">Tudo aqui é calculado com as respostas que você deu neste navegador. Nada é enviado para servidor nenhum.</p>
${app('app-progress', 'Calculando…')}
<section class="about-app" aria-labelledby="t-ready">
<h2 id="t-ready">Como o indicador "pronto para a prova?" é calculado</h2>
<ul>
<li><strong>Ainda sem dados:</strong> você fez menos de 3 simulados completos.</li>
<li><strong>Sinal verde:</strong> nos 3 últimos simulados você fez ${exam.passingScore + 4} acertos ou mais (4 de folga sobre o mínimo) e nenhum assunto com pelo menos 10 respostas está abaixo de 70% de acerto.</li>
<li><strong>Sinal amarelo:</strong> a média dos 3 últimos simulados é de ${exam.passingScore} acertos ou mais, mas sem folga ou com algum assunto fraco.</li>
<li><strong>Sinal vermelho:</strong> a média dos 3 últimos simulados está abaixo de ${exam.passingScore} acertos.</li>
</ul>
<p>O indicador descreve o seu desempenho aqui no site. Ele não prevê nem garante o resultado da prova oficial, que usa outras questões.</p>
</section>`,
  };
}

function print(context) {
  const { exam, app } = context;
  return {
    path: '/simulado-para-imprimir/',
    title: 'Simulado da prova teórica para imprimir, com gabarito comentado',
    description: `Gere um simulado de ${exam.questionCount} questões da prova teórica da CNH para imprimir ou salvar em PDF, com folha de respostas e gabarito comentado no fim.`,
    scripts: ['print'],
    className: 'print-page',
    noAds: true,
    breadcrumbs: [['/simulado-para-imprimir/', 'Simulado para imprimir']],
    content: `
<div class="no-print">
<h1>Simulado para imprimir</h1>
<p class="lead">${exam.questionCount} questões no formato da prova, com gabarito comentado no fim. Imprima ou salve em PDF pelo próprio navegador.</p>
</div>
${app('app-print', 'Montando o simulado…')}`,
  };
}

export const studyPages = context =>
  [mockExam, practice, missed, dailyQuestion, progress, print].map(page => page(context));
