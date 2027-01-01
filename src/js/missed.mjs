// Missed questions: simple spaced repetition of what the person got wrong.
import { dueMissed, nextReview, STREAK_TO_MASTER, shortDate } from './core.mjs';
import { loadBank } from './common.mjs';
import { readState } from './storage.mjs';
import { el, clear, loadError, u, fill } from './dom.mjs';
import { practiceQuestion } from './practice-question.mjs';

const root = document.getElementById('app-missed');
let bank;

function when(ms) {
  const days = Math.ceil((ms - Date.now()) / 86400000);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'amanhã';
  return `em ${days} dias (${shortDate(ms)})`;
}

function emptyList() {
  return el(
    'div',
    { class: 'panel', id: 'missed-empty' },
    el('h2', { text: 'Sua lista está vazia' }),
    el('p', {
      text: 'Quando você errar uma questão em um simulado, no treino ou na questão do dia, ela aparece aqui para revisão.',
    }),
    el(
      'p',
      { class: 'actions' },
      el('a', { class: 'button', href: u('/simulado/'), text: 'Fazer um simulado' }),
      el('a', { class: 'button button-light', href: u('/treino/'), text: 'Treinar por assunto' })
    )
  );
}

function listSummary(existing, due, next) {
  return el(
    'div',
    { class: 'panel', id: 'missed-summary' },
    el(
      'dl',
      { class: 'numbers' },
      el('div', {}, el('dt', { text: 'Na lista' }), el('dd', { id: 'missed-total', text: String(existing.length) })),
      el('div', {}, el('dt', { text: 'Para revisar agora' }), el('dd', { id: 'missed-due', text: String(due.length) }))
    ),
    due.length
      ? el(
          'p',
          { class: 'actions' },
          el('button', {
            class: 'button button-large',
            type: 'button',
            id: 'review-missed',
            text: `Revisar ${due.length} ${due.length === 1 ? 'questão' : 'questões'}`,
            onClick: () => reviewSession(due),
          })
        )
      : el(
          'div',
          {},
          el('p', {
            text: `Nada para revisar agora. A próxima revisão fica disponível ${when(next)}. O intervalo ajuda a fixar o conteúdo.`,
          }),
          el(
            'p',
            { class: 'actions' },
            el('button', {
              class: 'button button-light',
              type: 'button',
              id: 'review-anyway',
              text: 'Revisar mesmo assim',
              onClick: () => reviewSession(existing),
            })
          )
        )
  );
}

function panel() {
  const state = readState();
  const existing = Object.keys(state.missed).filter(id => bank.questions.some(q => q.id === id));
  const due = dueMissed(state).filter(id => existing.includes(id));
  clear(root);
  if (!existing.length) {
    root.append(emptyList());
    return;
  }
  root.append(
    listSummary(existing, due, nextReview(state)),
    el('h2', { text: 'Questões na lista' }),
    el(
      'ul',
      { class: 'questions-list' },
      existing.map(id => {
        const q = bank.questions.find(x => x.id === id);
        const item = state.missed[id];
        return el(
          'li',
          {},
          el('a', { href: u(`/questoes/${id}/`), text: q.statement }),
          el('span', {
            class: 'muted',
            text: ` · ${item.streak} de ${STREAK_TO_MASTER} acertos seguidos · próxima revisão ${when(item.dueAt)}`,
          })
        );
      })
    )
  );
}

function reviewSession(ids) {
  let index = 0;
  const score = { correctCount: 0, leftList: 0 };
  function show() {
    const q = bank.questions.find(x => x.id === ids[index]);
    const isLast = index === ids.length - 1;
    const before = readState().missed[q.id];
    const note = el('p', {
      class: 'muted',
      text: before ? `Acertos seguidos nesta questão: ${before.streak} de ${STREAK_TO_MASTER}.` : '',
    });
    const card = practiceQuestion(q, {
      bank,
      number: index + 1,
      total: ids.length,
      onAnswer: (isCorrect, state) => {
        const after = state.missed[q.id];
        if (isCorrect) score.correctCount++;
        if (!after) {
          score.leftList++;
          note.textContent = `${STREAK_TO_MASTER} acertos seguidos: esta questão saiu da sua lista.`;
        } else if (isCorrect) {
          note.textContent = `Acertos seguidos: ${after.streak} de ${STREAK_TO_MASTER}. Ela volta ${when(after.dueAt)}.`;
        } else {
          note.textContent = 'A contagem de acertos seguidos desta questão voltou para zero.';
        }
      },
      next: {
        label: isLast ? 'Concluir revisão' : 'Próxima questão',
        action: () => {
          index++;
          isLast ? end() : show();
        },
      },
    });
    fill(root, el('p', { class: 'eyebrow', text: 'Revisão das erradas' }), card, note);
    card.querySelector('.statement').focus();
  }
  function end() {
    fill(
      root,
      el(
        'div',
        { class: 'panel', id: 'missed-end' },
        el('h2', { tabindex: '-1', text: 'Revisão concluída' }),
        el('p', {
          text: `Você acertou ${score.correctCount} de ${ids.length}. ${score.leftList} ${score.leftList === 1 ? 'questão saiu' : 'questões saíram'} da lista.`,
        }),
        el(
          'p',
          { class: 'actions' },
          el('button', { class: 'button', type: 'button', text: 'Ver minha lista', onClick: panel }),
          el('a', { class: 'button button-light', href: u('/simulado/'), text: 'Fazer um simulado' })
        )
      )
    );
    root.querySelector('h2').focus();
  }
  show();
}

loadBank()
  .then(data => {
    bank = data;
    panel();
  })
  .catch(error => loadError(root, error));
