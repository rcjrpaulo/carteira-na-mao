// Signs quiz: shows the drawing, the person picks the name.
import { signQuizOptions, drawQuizSigns, percentage } from './core.mjs';
import { loadBank } from './common.mjs';
import { readState, writeState } from './storage.mjs';
import { el, loadError, u, fill } from './dom.mjs';

const ROUND_SIZE = 10;
const root = document.getElementById('app-signs-quiz');
let bank;

function start() {
  const state = readState();
  fill(
    root,
    el(
      'div',
      { class: 'panel' },
      el('h2', { text: 'Reconheça a placa' }),
      el('p', {
        text: `${ROUND_SIZE} placas sorteadas entre as ${bank.signs.filter(p => !p.example).length} do catálogo.`,
      }),
      state.signs.answered
        ? el('p', {
            class: 'muted',
            id: 'signs-history',
            text: `Seu histórico no quiz: ${state.signs.correct} acertos em ${state.signs.answered} placas (${percentage(state.signs.correct, state.signs.answered)}%).`,
          })
        : null,
      el(
        'p',
        { class: 'actions' },
        el('button', {
          class: 'button button-large',
          type: 'button',
          id: 'start-quiz',
          text: 'Começar',
          onClick: round,
        })
      )
    )
  );
}

function recordInHistory(isCorrect) {
  const state = readState();
  state.signs = { answered: state.signs.answered + 1, correct: state.signs.correct + (isCorrect ? 1 : 0) };
  writeState(state);
}

/** Locks the buttons and highlights the right sign and the one chosen by mistake. */
function gradeButtons(buttons, sign, chosen) {
  buttons.forEach(b => {
    b.disabled = true;
    if (b.dataset.code === sign.code) b.classList.add('correct');
    else if (b.dataset.code === chosen.code) b.classList.add('wrong');
  });
}

const signImage = sign =>
  el(
    'div',
    { class: 'quiz-sign' },
    el('img', {
      src: u(`/assets/placas/${sign.slug}.svg`),
      alt: 'Placa de trânsito a identificar',
      width: '176',
      height: '176',
    })
  );

function finalScreen(signs, correctCount, missed) {
  fill(
    root,
    el(
      'div',
      { class: 'panel', id: 'quiz-end' },
      el('h2', { tabindex: '-1', text: 'Rodada concluída' }),
      el(
        'p',
        { class: 'result-score' },
        el('strong', { id: 'quiz-correct', text: String(correctCount) }),
        ` de ${signs.length} placas`
      ),
      missed.length
        ? el(
            'div',
            {},
            el('p', { text: 'Vale rever estas:' }),
            el(
              'ul',
              {},
              missed.map(p => el('li', {}, el('a', { href: u(`/placas/${p.slug}/`), text: `${p.code}, ${p.name}` })))
            )
          )
        : el('p', { text: 'Você reconheceu todas.' }),
      el(
        'p',
        { class: 'actions' },
        el('button', { class: 'button', type: 'button', text: 'Jogar de novo', onClick: round }),
        el('a', { class: 'button button-light', href: u('/placas/'), text: 'Ver o catálogo' })
      )
    )
  );
  root.querySelector('h2').focus();
}

function round() {
  const signs = drawQuizSigns(bank.signs, ROUND_SIZE);
  const candidates = bank.signs.filter(p => !p.example);
  let index = 0;
  let correctCount = 0;
  const missed = [];

  function show() {
    const sign = signs[index];
    const options = signQuizOptions(sign, candidates);
    const feedback = el('div', { class: 'feedback', hidden: true });
    const buttons = options.map(op =>
      el('button', { type: 'button', dataset: { code: op.code }, text: op.name, onClick: () => answerWith(op) })
    );
    function answerWith(chosen) {
      const isCorrect = chosen.code === sign.code;
      if (isCorrect) correctCount++;
      else missed.push(sign);
      recordInHistory(isCorrect);
      gradeButtons(buttons, sign, chosen);
      const isLast = index === signs.length - 1;
      const nextButton = el('button', {
        class: 'button',
        type: 'button',
        id: 'quiz-next',
        text: isLast ? 'Ver o resultado' : 'Próxima placa',
        onClick: () => {
          index++;
          isLast ? finalScreen(signs, correctCount, missed) : show();
        },
      });
      feedback.append(
        el('p', {
          class: `verdict ${isCorrect ? 'correct' : 'wrong'}`,
          tabindex: '-1',
          text: isCorrect ? 'Você acertou.' : 'Você errou.',
        }),
        el('p', {}, el('strong', { text: `${sign.code}, ${sign.name}. ` }), sign.meaning),
        el(
          'p',
          { class: 'question-actions' },
          nextButton,
          el('a', { href: u(`/placas/${sign.slug}/`), text: 'Ver a página da placa' })
        )
      );
      feedback.hidden = false;
      feedback.querySelector('.verdict').focus();
    }
    fill(
      root,
      el(
        'div',
        { class: 'question', dataset: { code: sign.code } },
        el('p', {
          class: 'question-meta',
          text: `Placa ${index + 1} de ${signs.length} · ${correctCount} ${correctCount === 1 ? 'acerto' : 'acertos'}`,
        }),
        el('h2', { class: 'statement', tabindex: '-1', text: 'Qual é o nome desta placa?' }),
        signImage(sign),
        el('div', { class: 'quiz-options' }, buttons),
        feedback
      )
    );
    root.querySelector('.statement').focus();
  }

  show();
}

loadBank()
  .then(data => {
    bank = data;
    start();
  })
  .catch(error => loadError(root, error));
