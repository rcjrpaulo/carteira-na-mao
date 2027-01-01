// Mock exam result: score, correct answers by subject and review question by question.
import { formatTime, percentage } from './core.mjs';
import { el, clear, u, fill } from './dom.mjs';
import { questionCard } from './question-card.mjs';

function subjectsTable(byModule, modules) {
  const moduleName = id => modules.find(m => m.id === id)?.name || id;
  const rows = Object.entries(byModule).map(([id, m]) =>
    el(
      'tr',
      {},
      el('td', { text: moduleName(id) }),
      el('td', { text: `${m.correct} de ${m.total}` }),
      el('td', { text: `${percentage(m.correct, m.total)}%` })
    )
  );
  return el(
    'div',
    { class: 'table-scroll' },
    el(
      'table',
      {},
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          el('th', { scope: 'col', text: 'Assunto' }),
          el('th', { scope: 'col', text: 'Acertos' }),
          el('th', { scope: 'col', text: '%' })
        )
      ),
      el('tbody', {}, rows)
    )
  );
}

/** Review with the filter "todas" (all) or "só as que errei" (only the ones I missed). */
function reviewSection(bank, session, questions, result) {
  const { answers, orders } = session;
  const list = el('div', { id: 'review-list' });
  let filter = 'all';

  function drawReview() {
    clear(list);
    questions.forEach((q, i) => {
      const isCorrect = answers[q.id] === q.correctOption;
      if (filter === 'missed' && isCorrect) return;
      const card = questionCard(q, {
        bank,
        order: orders[q.id],
        chosen: answers[q.id] ?? null,
        number: i + 1,
        total: questions.length,
      });
      card.reveal(answers[q.id] ?? null);
      list.append(card.root);
    });
    if (!list.children.length) list.append(el('p', { text: 'Nenhuma questão errada. Parabéns.' }));
  }
  const allButton = el('button', {
    class: 'button button-light',
    type: 'button',
    'aria-pressed': 'true',
    text: `Todas (${questions.length})`,
    onClick: () => applyFilter('all'),
  });
  const missedButton = el('button', {
    class: 'button button-light',
    type: 'button',
    'aria-pressed': 'false',
    id: 'missed-filter',
    text: `Só as que errei (${result.missed.length})`,
    onClick: () => applyFilter('missed'),
  });
  function applyFilter(next) {
    filter = next;
    allButton.setAttribute('aria-pressed', String(next === 'all'));
    missedButton.setAttribute('aria-pressed', String(next === 'missed'));
    drawReview();
  }

  drawReview();
  return el(
    'section',
    { id: 'review' },
    el('h2', { text: 'Revisão questão a questão' }),
    el('div', { class: 'filters' }, allButton, missedButton),
    list
  );
}

function resultPanel(bank, result, title, seconds, timeUp, onRestart) {
  return el(
    'section',
    {
      class: `question result ${result.passed ? 'passed' : 'failed'}`,
      id: 'result',
      dataset: { correct: String(result.correct), passed: result.passed ? 'yes' : 'no' },
    },
    title,
    timeUp
      ? el('p', { class: 'notice', text: 'O tempo acabou. O simulado foi encerrado com o que você tinha respondido.' })
      : null,
    el('p', { class: 'result-badge', id: 'result-badge', text: result.passed ? 'Aprovado' : 'Reprovado' }),
    el(
      'p',
      { class: 'result-score' },
      el('strong', { id: 'result-correct', text: String(result.correct) }),
      ` de ${result.total} acertos`
    ),
    el('p', {
      text: `Mínimo para passar: ${result.passingScore}. Tempo usado: ${formatTime(seconds)}. Em branco: ${result.blank}.`,
    }),
    el('p', {
      class: 'muted',
      text: result.passed
        ? 'Este resultado vale para este simulado. A prova oficial usa outras questões.'
        : 'Reprovar no treino é melhor do que reprovar na prova. Revise as erradas abaixo e tente de novo.',
    }),
    subjectsTable(result.byModule, bank.modules),
    el(
      'p',
      { class: 'actions' },
      el('button', {
        class: 'button',
        type: 'button',
        id: 'new-mock-exam',
        text: 'Fazer outro simulado',
        onClick: onRestart,
      }),
      result.missed.length
        ? el('a', { class: 'button button-light', href: u('/minhas-erradas/'), text: 'Treinar minhas erradas' })
        : null,
      el('a', { class: 'button button-light', href: u('/progresso/'), text: 'Ver meu progresso' })
    )
  );
}

/** data: { bank, session, questions, result, seconds, timeUp }; onRestart: "Fazer outro simulado" (take another mock exam) button. */
export function showResult(root, { bank, session, questions, result, seconds, timeUp }, onRestart) {
  const title = el('h2', { tabindex: '-1', class: 'sr-only', text: 'Resultado do simulado' });
  fill(
    root,
    resultPanel(bank, result, title, seconds, timeUp, onRestart),
    reviewSection(bank, session, questions, result)
  );
  root.scrollIntoView();
  title.focus();
}
