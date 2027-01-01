// Question graded on the spot (practice, missed questions, daily question, question page).
import { recordAnswer } from './core.mjs';
import { readState, writeState } from './storage.mjs';
import { el } from './dom.mjs';
import { questionCard } from './question-card.mjs';

/**
 * options: { bank, number, total, signSlug, withLink, savedAnswer, onAnswer(isCorrect, state, chosen), next: { label, action } }
 * If savedAnswer (original index) is given, the question already shows up graded and nothing is recorded again.
 */
export function practiceQuestion(q, options = {}) {
  const card = questionCard(q, {
    bank: options.bank,
    number: options.number,
    total: options.total,
    signSlug: options.signSlug,
    withLink: options.withLink,
    chosen: options.savedAnswer ?? null,
  });
  const actions = el('div', { class: 'question-actions' });
  const confirmButton = el('button', {
    class: 'button',
    type: 'button',
    text: 'Confirmar resposta',
    disabled: true,
    dataset: { action: 'confirm' },
  });
  card.root.append(actions);

  function showNext() {
    actions.replaceChildren();
    if (options.next) {
      const button = el('button', {
        class: 'button',
        type: 'button',
        text: options.next.label,
        dataset: { action: 'next' },
        onClick: options.next.action,
      });
      actions.append(button);
    }
  }

  if (Number.isInteger(options.savedAnswer)) {
    card.reveal(options.savedAnswer);
    showNext();
    return card.root;
  }

  card.root.addEventListener('change', () => {
    confirmButton.disabled = card.chosen() === null;
  });
  confirmButton.addEventListener('click', () => {
    const chosen = card.chosen();
    if (chosen === null) return;
    const isCorrect = card.reveal(chosen);
    const state = recordAnswer(readState(), q.id, isCorrect);
    writeState(state);
    if (options.onAnswer) options.onAnswer(isCorrect, state, chosen);
    showNext();
    const verdict = card.root.querySelector('.verdict');
    verdict.setAttribute('tabindex', '-1');
    verdict.focus();
  });
  actions.append(confirmButton, el('span', { class: 'muted', text: 'Escolha uma alternativa e confirme.' }));
  return card.root;
}
