// Full mock exam in the format of the exam: balanced draw, clock, grading and review.
import { drawMockExam, optionOrder, grade, recordAnswer, recordMockExam, formatTime, percentage } from './core.mjs';
import { normalizeMockExam } from './external-data.mjs';
import { loadBank } from './common.mjs';
import { readState, writeState, readJson, writeJson, removeKey } from './storage.mjs';
import { el, loadError, fill } from './dom.mjs';
import { questionCard } from './question-card.mjs';
import { showResult } from './mock-exam-result.mjs';

const KEY = 'cnm:mock-exam';
const root = document.getElementById('app-mock-exam');
let bank;
let session; // { ids, orders, answers, startedAt, endsAt, limitSeconds, current }
let clock;

const questionById = id => bank.questions.find(q => q.id === id);
const save = () => writeJson(KEY, session);

function startScreen() {
  clearInterval(clock);
  // What comes from storage is only used after being checked against the current bank.
  const raw = readJson(KEY);
  const saved = normalizeMockExam(raw, new Map(bank.questions.map(q => [q.id, q.options.length])));
  const isValid = Boolean(saved);
  if (raw && !isValid) removeKey(KEY);
  const double = el('input', { type: 'checkbox', id: 'double-time' });
  const { exam } = bank;
  fill(
    root,
    isValid
      ? el(
          'div',
          { class: 'panel' },
          el('h2', { text: 'Você tem um simulado em andamento' }),
          el('p', {
            text: `${Object.keys(saved.answers).length} de ${saved.ids.length} questões respondidas. Restam ${formatTime((saved.endsAt - Date.now()) / 1000)}. O relógio continuou correndo enquanto você esteve fora.`,
          }),
          el(
            'p',
            { class: 'actions' },
            el('button', {
              class: 'button',
              type: 'button',
              id: 'resume-mock-exam',
              text: 'Continuar',
              onClick: () => {
                session = saved;
                examScreen();
              },
            }),
            el('button', {
              class: 'button button-light',
              type: 'button',
              text: 'Descartar e começar outro',
              onClick: () => {
                removeKey(KEY);
                startScreen();
              },
            })
          )
        )
      : null,
    el(
      'div',
      { class: 'panel' },
      el('h2', { text: isValid ? 'Ou comece um novo' : 'Pronto para começar?' }),
      el('p', {
        text: `${exam.questionCount} questões, ${exam.minutes} minutos, ${exam.passingScore} acertos para passar. A correção aparece só no fim.`,
      }),
      el(
        'div',
        { class: 'inline-option' },
        double,
        el('label', {
          for: 'double-time',
          text: `Tempo em dobro (${exam.minutes * 2} minutos), para quem tem direito a tempo ampliado na prova: dislexia, TDAH ou TEA.`,
        })
      ),
      el(
        'p',
        { class: 'actions' },
        el('button', {
          class: 'button button-large',
          type: 'button',
          id: 'start-mock-exam',
          text: 'Começar o simulado',
          onClick: () => begin(double.checked),
        })
      )
    )
  );
}

function begin(doubleTime) {
  const { exam } = bank;
  const drawn = drawMockExam(bank.questions, exam.distribution);
  const limit = exam.minutes * 60 * (doubleTime ? 2 : 1);
  session = {
    ids: drawn.map(q => q.id),
    orders: Object.fromEntries(drawn.map(q => [q.id, optionOrder(q)])),
    answers: {},
    startedAt: Date.now(),
    endsAt: Date.now() + limit * 1000,
    limitSeconds: limit,
    current: 0,
  };
  save();
  examScreen();
}

/** Numbered buttons to jump from question to question. Returns { root, update }. */
function createMap(goTo) {
  const map = el('ol', { class: 'map', 'aria-label': 'Ir para a questão' });
  const buttons = session.ids.map((id, i) => {
    const b = el('button', {
      type: 'button',
      text: String(i + 1),
      'aria-label': `Questão ${i + 1}`,
      onClick: () => goTo(i, true),
    });
    map.append(el('li', {}, b));
    return b;
  });
  function update() {
    buttons.forEach((b, i) => {
      const done = session.ids[i] in session.answers;
      b.classList.toggle('answered', done);
      b.setAttribute('aria-label', `Questão ${i + 1}${done ? ', respondida' : ', em branco'}`);
      if (i === session.current) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }
  return { root: map, update };
}

/** Fixed bar with the position, the clock and the progress line. Returns { root, update, tick }. */
function createBar(total) {
  const display = el('span', { class: 'clock', role: 'timer', 'aria-label': 'Tempo restante' });
  const count = el('span', {});
  const line = el('span', {});
  return {
    root: el('div', { class: 'exam-bar' }, count, display, el('div', { class: 'progress-line' }, line)),
    update() {
      const answered = Object.keys(session.answers).length;
      count.textContent = `Questão ${session.current + 1} de ${total} · ${answered} respondidas`;
      line.style.width = `${percentage(answered, total)}%`;
    },
    tick() {
      const left = Math.round((session.endsAt - Date.now()) / 1000);
      display.textContent = formatTime(left);
      display.classList.toggle('ending', left <= 300);
      if (left <= 0) finish(true);
    },
  };
}

function navigationButtons(isLast, goTo, askToFinish) {
  return el(
    'div',
    { class: 'exam-navigation' },
    el('button', {
      class: 'button button-light',
      type: 'button',
      id: 'previous',
      text: 'Anterior',
      disabled: session.current === 0,
      onClick: () => goTo(session.current - 1, true),
    }),
    !isLast
      ? el('button', {
          class: 'button',
          type: 'button',
          id: 'next',
          text: 'Próxima',
          onClick: () => goTo(session.current + 1, true),
        })
      : el('button', {
          class: 'button',
          type: 'button',
          id: 'next',
          text: 'Finalizar simulado',
          onClick: askToFinish,
        })
  );
}

function mapPanel(map, askToFinish) {
  return el(
    'div',
    { class: 'panel' },
    el('h2', { text: 'Mapa das questões' }),
    el('p', {
      class: 'muted',
      text: 'As questões já respondidas ficam preenchidas. Toque em um número para ir até ela.',
    }),
    map.root,
    el(
      'p',
      { class: 'actions' },
      el('button', {
        class: 'button button-light',
        type: 'button',
        id: 'finish',
        text: 'Finalizar simulado',
        onClick: askToFinish,
      })
    )
  );
}

/** Fills in and shows the "Finalizar o simulado?" (finish the mock exam?) dialog. */
function showConfirmation(confirmation, blank) {
  fill(
    confirmation,
    el('h2', { text: 'Finalizar o simulado?' }),
    el('p', {
      text: blank
        ? `Você deixou ${blank} ${blank === 1 ? 'questão' : 'questões'} em branco. Questão em branco conta como erro.`
        : 'Você respondeu todas as questões.',
    }),
    el(
      'p',
      { class: 'actions' },
      el('button', {
        class: 'button',
        type: 'button',
        id: 'confirm-finish-button',
        text: 'Finalizar e ver o resultado',
        onClick: finish,
      }),
      el('button', {
        class: 'button button-light',
        type: 'button',
        text: 'Voltar para as questões',
        onClick: () => {
          confirmation.hidden = true;
        },
      })
    )
  );
  confirmation.hidden = false;
  confirmation.scrollIntoView({ block: 'center' });
  confirmation.querySelector('button').focus();
}

function examScreen() {
  clearInterval(clock);
  const total = session.ids.length;
  const bar = createBar(total);
  const map = createMap(goTo);
  const stage = el('div', {});
  const confirmation = el('div', { class: 'panel', hidden: true, id: 'confirm-finish' });

  function update() {
    bar.update();
    map.update();
  }

  function goTo(index, focusCard) {
    session.current = Math.max(0, Math.min(total - 1, index));
    save();
    const q = questionById(session.ids[session.current]);
    const card = questionCard(q, {
      bank,
      order: session.orders[q.id],
      chosen: session.answers[q.id] ?? null,
      number: session.current + 1,
      total,
      onChoose: original => {
        session.answers[q.id] = original;
        save();
        update();
      },
    });
    // The mock exam shows neither subject nor difficulty, as in the real exam.
    card.root.querySelector('.question-meta').textContent = `Questão ${session.current + 1} de ${total}`;
    fill(stage, card.root, navigationButtons(session.current === total - 1, goTo, askToFinish));
    confirmation.hidden = true;
    update();
    if (focusCard) card.root.querySelector('.statement').focus({ preventScroll: false });
  }

  function askToFinish() {
    showConfirmation(confirmation, total - Object.keys(session.answers).length);
  }

  fill(root, bar.root, stage, confirmation, mapPanel(map, askToFinish));
  goTo(session.current, false);
  bar.tick();
  clock = setInterval(bar.tick, 1000);
}

function finish(timeUp = false) {
  clearInterval(clock);
  const questions = session.ids.map(questionById);
  const result = grade(questions, session.answers, bank.exam.passingScore);
  const seconds = Math.min(session.limitSeconds, Math.max(0, Math.round((Date.now() - session.startedAt) / 1000)));
  let state = readState();
  const now = Date.now();
  for (const q of questions) state = recordAnswer(state, q.id, session.answers[q.id] === q.correctOption, now);
  state = recordMockExam(state, result, seconds, now);
  writeState(state);
  removeKey(KEY);
  const data = { bank, session, questions, result, seconds, timeUp: timeUp === true };
  showResult(root, data, () => {
    startScreen();
    root.scrollIntoView();
  });
}

loadBank()
  .then(data => {
    bank = data;
    startScreen();
  })
  .catch(error => loadError(root, error));
