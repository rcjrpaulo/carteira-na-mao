// Progress panel: everything calculated from what is stored in this browser.
import { performanceByModule, readiness, percentage, formatTime, dueMissed, shortDate } from './core.mjs';
import { loadBank } from './common.mjs';
import { readState } from './storage.mjs';
import { eraseAll } from './privacy.mjs';
import { el, clear, loadError, u, fill } from './dom.mjs';

const root = document.getElementById('app-progress');

const LEVEL_TEXT = {
  'no-data': [
    'Ainda sem dados suficientes',
    r =>
      `Faça mais ${r.remaining} ${r.remaining === 1 ? 'simulado completo' : 'simulados completos'} para o indicador aparecer.`,
  ],
  green: [
    'Sinal verde',
    () =>
      'Seus três últimos simulados ficaram com folga acima do mínimo e nenhum assunto está fraco. Continue revisando até o dia da prova.',
  ],
  yellow: [
    'Sinal amarelo',
    () =>
      'Sua média recente alcança o mínimo, mas sem folga ou com algum assunto fraco. Vale insistir antes de marcar a prova.',
  ],
  red: [
    'Sinal vermelho',
    () =>
      'A média dos seus três últimos simulados está abaixo do mínimo. Estude os assuntos fracos e as suas erradas antes de tentar de novo.',
  ],
};

function emptyPanel() {
  return el(
    'div',
    { class: 'panel', id: 'progress-empty' },
    el('h2', { text: 'Você ainda não respondeu nenhuma questão' }),
    el('p', { text: 'Assim que você fizer um simulado ou um treino neste navegador, seus números aparecem aqui.' }),
    el(
      'p',
      { class: 'actions' },
      el('a', { class: 'button', href: u('/simulado/'), text: 'Fazer um simulado' }),
      el('a', { class: 'button button-light', href: u('/treino/'), text: 'Treinar por assunto' })
    )
  );
}

function readinessPanel(ready, { exam, modules }) {
  const [levelTitle, levelText] = LEVEL_TEXT[ready.level];
  const moduleName = id => modules.find(m => m.id === id)?.name || id;
  return el(
    'section',
    { class: 'panel', id: 'readiness', dataset: { level: ready.level } },
    el('h2', { text: 'Pronto para a prova?' }),
    el(
      'div',
      { class: 'traffic-light' },
      el('span', { class: `traffic-light-lamp ${ready.level}`, 'aria-hidden': 'true' }),
      el('div', {}, el('p', {}, el('strong', { text: levelTitle })), el('p', { text: levelText(ready) }))
    ),
    ready.average !== null
      ? el('p', {
          class: 'muted',
          text: `Média dos 3 últimos simulados: ${ready.average.toFixed(1).replace('.', ',')} acertos em ${exam.questionCount}. Mínimo da prova: ${exam.passingScore}.`,
        })
      : null,
    ready.weakModules.length
      ? el(
          'p',
          {},
          'Assuntos para reforçar: ',
          ready.weakModules.map((f, i) => [
            i ? ', ' : '',
            el('a', {
              href: u(`/treino/?m=${f.module}`),
              text: `${moduleName(f.module)} (${Math.round(f.rate * 100)}%)`,
            }),
          ])
        )
      : null,
    el('p', {
      class: 'muted',
      text: 'O indicador descreve seu desempenho neste site. Não é previsão nem garantia de resultado na prova oficial.',
    })
  );
}

function numbersPanel(state, questions) {
  const answers = Object.values(state.questions);
  const answered = answers.reduce((s, x) => s + x.answered, 0);
  const correct = answers.reduce((s, x) => s + x.correct, 0);
  const seen = Object.keys(state.questions).filter(id => questions.some(q => q.id === id)).length;
  return el(
    'dl',
    { class: 'numbers' },
    el('div', {}, el('dt', { text: 'Respostas dadas' }), el('dd', { id: 'answer-count', text: String(answered) })),
    el('div', {}, el('dt', { text: 'Aproveitamento' }), el('dd', { text: `${percentage(correct, answered)}%` })),
    el('div', {}, el('dt', { text: 'Questões vistas' }), el('dd', { text: `${seen} de ${questions.length}` })),
    el(
      'div',
      {},
      el('dt', { text: 'Simulados' }),
      el('dd', { id: 'mock-exam-count', text: String(state.mockExams.length) })
    ),
    el(
      'div',
      {},
      el('dt', { text: 'Minhas erradas' }),
      el('dd', { id: 'missed-count', text: String(Object.keys(state.missed).length) })
    )
  );
}

/** d: { correct, answered } of the module; missing if the person has not answered anything from it yet. */
function subjectBar(m, d) {
  const pct = d ? percentage(d.correct, d.answered) : 0;
  const className = !d ? '' : d.answered >= 10 && pct < 70 ? ' weak' : pct >= 80 ? ' good' : '';
  return el(
    'li',
    {},
    el(
      'div',
      { class: 'bar-label' },
      el('a', { href: u(`/treino/?m=${m.id}`), text: m.name }),
      el('span', { text: d ? `${pct}% (${d.correct} de ${d.answered})` : 'sem respostas' })
    ),
    el(
      'div',
      {
        class: `bar${className}`,
        role: 'img',
        'aria-label': d ? `${pct}% de acerto em ${m.name}` : `Sem respostas em ${m.name}`,
      },
      el('span', { css: { width: `${pct}%` } })
    )
  );
}

function subjectsPanel(state, { modules, questions }) {
  const byModule = performanceByModule(state, questions);
  return el(
    'section',
    { class: 'panel' },
    el('h2', { text: 'Acertos por assunto' }),
    el(
      'ul',
      { class: 'bars' },
      modules.map(m => subjectBar(m, byModule[m.id]))
    ),
    el('p', {
      class: 'muted',
      text: 'Barra vermelha: menos de 70% com pelo menos 10 respostas. Barra verde: 80% ou mais.',
    })
  );
}

function historyPanel(recent, exam) {
  const chart = el(
    'div',
    { class: 'history', role: 'img', 'aria-label': `Acertos nos últimos ${recent.length} simulados` },
    el('span', { class: 'passing-mark', css: { bottom: `${(exam.passingScore / exam.questionCount) * 100}%` } }),
    recent.map(s =>
      el('span', {
        class: `column${s.passed ? ' ok' : ''}`,
        css: { height: `${(s.correct / s.total) * 100}%` },
        title: `${s.correct} de ${s.total}`,
      })
    )
  );
  return el(
    'section',
    { class: 'panel' },
    el('h2', { text: 'Histórico de simulados' }),
    chart,
    el('p', {
      class: 'muted',
      text: `A linha tracejada marca os ${exam.passingScore} acertos necessários. Do mais antigo para o mais recente.`,
    }),
    el(
      'div',
      { class: 'table-scroll' },
      el(
        'table',
        { id: 'mock-exams-table' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ['Data', 'Acertos', 'Resultado', 'Tempo'].map(t => el('th', { scope: 'col', text: t }))
          )
        ),
        el(
          'tbody',
          {},
          recent
            .slice()
            .reverse()
            .map(s =>
              el(
                'tr',
                {},
                el('td', { text: shortDate(s.at) }),
                el('td', { text: `${s.correct} de ${s.total}` }),
                el('td', { text: s.passed ? 'Aprovado' : 'Reprovado' }),
                el('td', { text: formatTime(s.seconds) })
              )
            )
        )
      )
    )
  );
}

function nextStepsPanel(state) {
  const due = dueMissed(state).length;
  return el(
    'section',
    { class: 'panel' },
    el('h2', { text: 'Próximos passos' }),
    el(
      'p',
      { class: 'actions' },
      due
        ? el('a', {
            class: 'button',
            href: u('/minhas-erradas/'),
            text: `Revisar ${due} ${due === 1 ? 'errada' : 'erradas'}`,
          })
        : null,
      el('a', { class: `button${due ? ' button-light' : ''}`, href: u('/simulado/'), text: 'Fazer um simulado' })
    )
  );
}

function dataPanel(bank) {
  const area = el('div', {});
  const erase = el('button', {
    class: 'button button-danger',
    type: 'button',
    id: 'erase-data',
    text: 'Apagar meus dados deste aparelho',
    onClick: () => {
      fill(
        area,
        el('p', {
          class: 'notice',
          text: 'Isso apaga respostas, histórico de simulados, a lista de erradas e a sua escolha de privacidade neste navegador. Não dá para desfazer.',
        }),
        el(
          'p',
          { class: 'actions' },
          el('button', {
            class: 'button button-danger',
            type: 'button',
            id: 'confirm-erase',
            text: 'Sim, apagar tudo',
            onClick: () => {
              eraseAll();
              draw(bank);
            },
          }),
          el('button', {
            class: 'button button-light',
            type: 'button',
            text: 'Cancelar',
            onClick: () => fill(area, erase),
          })
        )
      );
      area.querySelector('button').focus();
    },
  });
  area.append(erase);
  return el(
    'section',
    { class: 'panel' },
    el('h2', { text: 'Seus dados' }),
    el('p', { text: 'Tudo o que aparece nesta página está guardado só neste navegador.' }),
    area
  );
}

function draw(bank) {
  const state = readState();
  const { exam, questions } = bank;
  clear(root);
  if (!Object.keys(state.questions).length && !state.mockExams.length) {
    root.append(emptyPanel());
    return;
  }
  const recent = state.mockExams.slice(-20);
  root.append(
    readinessPanel(readiness(state, questions, exam), bank),
    numbersPanel(state, questions),
    subjectsPanel(state, bank)
  );
  if (recent.length) root.append(historyPanel(recent, exam));
  root.append(nextStepsPanel(state), dataPanel(bank));
}

loadBank()
  .then(draw)
  .catch(error => loadError(root, error));
