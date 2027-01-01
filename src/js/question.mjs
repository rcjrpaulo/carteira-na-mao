// Page of one question: replaces the static list with an interactive version, with the options shuffled.
import { el } from './dom.mjs';
import { practiceQuestion } from './practice-question.mjs';

const block = document.getElementById('interactive-question');
const data = document.getElementById('question-data');
if (block && data) {
  const { q, sign } = JSON.parse(data.textContent);
  const card = practiceQuestion(q, { signSlug: sign ? sign.slug : null, withLink: false });
  // The statement is already the page title; in the card it stays only for screen readers.
  card.querySelector('.statement').classList.add('sr-only');
  card.querySelector('.question-meta').textContent = 'Responda antes de ver a explicação';
  block.replaceChildren(card, el('p', { class: 'muted', text: 'A ordem das alternativas muda a cada visita.' }));
}
