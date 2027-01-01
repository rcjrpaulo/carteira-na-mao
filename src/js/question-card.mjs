// Question card: statement, sign, options and the annotated feedback.
import { shuffle } from './core.mjs';
import { el, u, fill } from './dom.mjs';

export const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const DIFFICULTY = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };

let nameCounter = 0;

function optionLabel(q, original, letter, name, { chosen, onChoose }) {
  const input = el('input', { type: 'radio', name, value: String(original) });
  if (chosen === original) input.checked = true;
  input.addEventListener('change', () => onChoose && onChoose(original));
  return el(
    'label',
    { class: 'option', dataset: { original: String(original) } },
    input,
    el('span', { class: 'option-letter', 'aria-hidden': 'true', text: letter }),
    el(
      'span',
      { class: 'option-text' },
      el('span', { class: 'sr-only', text: `Alternativa ${letter}: ` }),
      q.options[original]
    )
  );
}

/** Locks the options and highlights the right one and, if that is the case, the one the person got wrong. */
function gradeOption(label, correctOption, answer) {
  const original = Number(label.dataset.original);
  label.querySelector('input').disabled = true;
  const text = label.querySelector('.option-text');
  if (original === correctOption) {
    label.classList.add('option-correct');
    text.append(el('span', { class: 'option-mark', text: answer === original ? 'Correta · sua resposta' : 'Correta' }));
  } else if (original === answer) {
    label.classList.add('option-wrong');
    text.append(el('span', { class: 'option-mark', text: 'Sua resposta' }));
  }
}

/** Fills in the feedback: verdict, right answer, explanation and legal basis. */
function explain(feedback, q, correctLetter, answer, withLink) {
  const isCorrect = answer === q.correctOption;
  const verdict = answer === null ? 'Você deixou em branco.' : isCorrect ? 'Você acertou.' : 'Você errou.';
  fill(
    feedback,
    el('p', { class: `verdict ${isCorrect ? 'correct' : 'wrong'}`, text: verdict }),
    el('p', {}, el('strong', { text: 'Resposta correta: ' }), `${correctLetter}) ${q.options[q.correctOption]}`),
    el('p', { text: q.explanation }),
    el('p', { class: 'legal-basis' }, el('strong', { text: 'Base legal: ' }), q.legalBasis),
    withLink
      ? el('p', { class: 'muted' }, el('a', { href: u(`/questoes/${q.id}/`), text: `Página da questão ${q.id}` }))
      : null
  );
  feedback.hidden = false;
}

const signImage = slug =>
  el(
    'p',
    { class: 'question-sign' },
    el('img', {
      src: u(`/assets/placas/${slug}.svg`),
      alt: 'Imagem da placa citada na questão',
      width: '152',
      height: '152',
    })
  );

/**
 * Question card.
 * options: { bank, order?, chosen?, number?, total?, onChoose?, withLink? }
 * Returns { root, chosen(), reveal(), order }.
 * The options are shown in the order `order` (position on screen -> original index); the value
 * of each option is always the ORIGINAL index, which is what the grading uses.
 */
export function questionCard(q, options = {}) {
  const { bank, number, total, withLink = true } = options;
  const order = options.order || shuffle(q.options.map((_, i) => i));
  const name = `option-${q.id}-${++nameCounter}`;
  const module = bank?.modules.find(m => m.id === q.module);
  const topic = module?.topics.find(t => t.id === q.topic);
  const sign = q.sign ? bank?.signs.find(p => p.code === q.sign) : null;
  const signSlug = sign ? sign.slug : options.signSlug;

  const labels = order.map((original, position) => optionLabel(q, original, LETTERS[position], name, options));
  const feedback = el('div', { class: 'feedback', hidden: true });
  const positionInExam = number ? `Questão ${number}${total ? ` de ${total}` : ''}` : null;
  const meta = [positionInExam, module?.name, topic?.name, DIFFICULTY[q.difficulty]].filter(Boolean).join(' · ');
  const root = el(
    'article',
    { class: 'question', dataset: { id: q.id } },
    el('p', { class: 'question-meta', text: meta }),
    el('h2', { class: 'statement', tabindex: '-1', text: q.statement }),
    signSlug ? signImage(signSlug) : null,
    el('fieldset', { class: 'options' }, el('legend', { class: 'sr-only', text: 'Escolha uma alternativa' }), labels),
    feedback
  );

  function chosen() {
    const checked = root.querySelector('input:checked');
    return checked ? Number(checked.value) : null;
  }

  function reveal(answer = chosen()) {
    const isCorrect = answer === q.correctOption;
    root.dataset.revealed = 'yes';
    root.dataset.correct = isCorrect ? 'yes' : 'no';
    for (const label of labels) gradeOption(label, q.correctOption, answer);
    explain(feedback, q, LETTERS[order.indexOf(q.correctOption)], answer, withLink);
    return isCorrect;
  }

  return { root, chosen, reveal, order };
}
