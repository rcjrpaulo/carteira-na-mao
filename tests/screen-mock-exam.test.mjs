// Mock exam screen: clock, navigation, grading, resuming and review, on the real page (jsdom).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, bank, answerWith, settle } from './support/browser.mjs';

const NOW = Date.parse('2026-12-30T15:00:00Z');
const KEY = 'cnm:mock-exam';
const { exam } = bank;

async function openMockExam(t, options) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: NOW });
  return open('/simulado/', options);
}
const begin = async (t, options) => {
  const screen = await openMockExam(t, options);
  screen.$('#start-mock-exam').click();
  return screen;
};
/** Answers everything; `wrongCount` says how many of the last questions are answered wrong. */
function answerAll(screen, wrongCount = 0) {
  for (let i = 0; i < exam.questionCount; i++) {
    answerWith(screen, i < exam.questionCount - wrongCount);
    if (i < exam.questionCount - 1) screen.$('#next').click();
  }
}
const finish = screen => {
  screen.$('#finish').click();
  screen.$('#confirm-finish-button').click();
};
const savedValid = (changes = {}) => {
  const questions = bank.questions.slice(0, 3);
  return {
    ids: questions.map(q => q.id),
    orders: Object.fromEntries(questions.map(q => [q.id, [3, 2, 1, 0]])),
    answers: { [questions[0].id]: questions[0].correctOption },
    startedAt: NOW - 60_000,
    endsAt: NOW + 600_000,
    limitSeconds: 3600,
    current: 1,
    ...changes,
  };
};

test('the start screen presents the format of the exam and loads the bank only once, from the site itself', async t => {
  const screen = await openMockExam(t);
  assert.equal(screen.text('#app-mock-exam h2'), 'Pronto para começar?');
  assert.doesNotMatch(screen.text('#app-mock-exam'), /null|undefined|false/);
  assert.ok(
    screen
      .text('#app-mock-exam')
      .includes(`${exam.questionCount} questões, ${exam.minutes} minutos, ${exam.passingScore} acertos para passar`)
  );
  assert.equal(screen.$('#resume-mock-exam'), null);
  assert.equal(screen.calls.fetch.length, 1);
  assert.match(screen.calls.fetch[0], /^\/carteira-na-mao\/data\/bank\.json\?v=/);
});

test('starting shows the first question, the full clock and stores the mock exam in the browser', async t => {
  const screen = await begin(t);
  assert.equal(screen.text('.clock'), '1:00:00');
  assert.equal(screen.text('.exam-bar > span'), `Questão 1 de ${exam.questionCount} · 0 respondidas`);
  assert.equal(
    screen.text('.question-meta'),
    `Questão 1 de ${exam.questionCount}`,
    'without subject or difficulty, as in the real exam'
  );
  assert.equal(screen.$$('.map button').length, exam.questionCount);
  assert.equal(screen.$('#previous').disabled, true);
  const saved = screen.stored(KEY);
  assert.equal(saved.ids.length, exam.questionCount);
  assert.equal(saved.endsAt, NOW + exam.minutes * 60_000);
});

test('double time gives twice the minutes', async t => {
  const screen = await openMockExam(t);
  screen.$('#double-time').checked = true;
  screen.$('#start-mock-exam').click();
  assert.equal(screen.text('.clock'), '2:00:00');
  assert.equal(screen.stored(KEY).limitSeconds, exam.minutes * 120);
});

test('moving between questions keeps the ticked answer, the map and the focus on the statement', async t => {
  const screen = await begin(t);
  const q = answerWith(screen, true);
  assert.equal(screen.stored(KEY).answers[q.id], q.correctOption);
  assert.ok(screen.text('.exam-bar > span').endsWith('1 respondidas'));
  assert.equal(screen.$('.map button').getAttribute('aria-label'), 'Questão 1, respondida');
  screen.$('#next').click();
  assert.equal(screen.$$('.map button')[1].getAttribute('aria-current'), 'true');
  assert.equal(screen.$$('.map button')[0].getAttribute('aria-current'), null);
  assert.equal(screen.document.activeElement, screen.$('.statement'));
  screen.$('#previous').click();
  assert.equal(screen.$('.question').dataset.id, q.id);
  assert.equal(screen.$('.question input:checked').value, String(q.correctOption));
  screen.$$('.map button')[exam.questionCount - 1].click();
  assert.equal(screen.text('.question-meta'), `Questão ${exam.questionCount} de ${exam.questionCount}`);
  assert.equal(screen.text('#next'), 'Finalizar simulado');
});

test('finishing asks for confirmation, counts the blanks and lets the person go back', async t => {
  const screen = await begin(t);
  screen.$('#finish').click();
  assert.ok(screen.text('#confirm-finish').includes(`Você deixou ${exam.questionCount} questões em branco`));
  screen.button('Voltar para as questões').click();
  assert.equal(screen.$('#confirm-finish').hidden, true);
  assert.equal(screen.$('#result'), null, 'going back does not finish it');
  for (let i = 1; i < exam.questionCount; i++) {
    answerWith(screen, true);
    screen.$('#next').click();
  }
  screen.$('#next').click();
  assert.ok(screen.text('#confirm-finish').includes('Você deixou 1 questão em branco'));
  answerWith(screen, true);
  screen.$('#next').click();
  assert.ok(screen.text('#confirm-finish').includes('Você respondeu todas as questões.'));
});

test('a perfect score passes, is recorded in the history and erases the mock exam in progress', async t => {
  const screen = await begin(t);
  answerAll(screen);
  t.mock.timers.setTime(NOW + 125_000);
  finish(screen);
  assert.equal(screen.$('#result').dataset.passed, 'yes');
  assert.equal(screen.text('#result-badge'), 'Aprovado');
  assert.equal(screen.text('#result-correct'), String(exam.questionCount));
  assert.ok(screen.text('#result').includes('Tempo usado: 2:05. Em branco: 0.'));
  assert.equal(screen.button('Treinar minhas erradas'), undefined);
  assert.equal(screen.$$('#review-list .question').length, exam.questionCount);
  screen.$('#missed-filter').click();
  assert.equal(screen.text('#review-list'), 'Nenhuma questão errada. Parabéns.');
  assert.equal(screen.stored(KEY), null);
  const state = screen.stored('cnm:state');
  assert.deepEqual(
    { correct: state.mockExams[0].correct, passed: state.mockExams[0].passed, seconds: state.mockExams[0].seconds },
    { correct: exam.questionCount, passed: true, seconds: 125 }
  );
  assert.equal(Object.keys(state.questions).length, exam.questionCount);
  screen.$('#new-mock-exam').click();
  assert.equal(screen.text('#app-mock-exam h2'), 'Pronto para começar?');
});

test('one correct answer below the minimum fails; the filter shows only the missed ones, with the given answer', async t => {
  const screen = await begin(t);
  const errors = exam.questionCount - exam.passingScore + 1;
  answerAll(screen, errors);
  finish(screen);
  assert.equal(screen.text('#result-badge'), 'Reprovado');
  assert.equal(screen.text('#result-correct'), String(exam.passingScore - 1));
  screen.$('#missed-filter').click();
  assert.equal(screen.$('#missed-filter').getAttribute('aria-pressed'), 'true');
  const review = screen.$$('#review-list .question');
  assert.equal(review.length, errors);
  for (const card of review)
    assert.ok(
      card.querySelector('.option-wrong').textContent.includes('Sua resposta') && card.querySelector('.option-correct')
    );
  screen.button(`Todas (${exam.questionCount})`).click();
  assert.equal(screen.$$('#review-list .question').length, exam.questionCount);
  assert.equal(
    Object.keys(screen.stored('cnm:state').missed).length,
    errors,
    'the missed ones go to the spaced review'
  );
  assert.ok(screen.button('Treinar minhas erradas').href.endsWith('/minhas-erradas/'));
});

test('when the time is up, the mock exam ends by itself with what was answered', async t => {
  const screen = await begin(t);
  answerWith(screen, true);
  t.mock.timers.setTime(NOW + exam.minutes * 60_000 - 301_000);
  t.mock.timers.tick(1000);
  assert.equal(screen.text('.clock'), '5:00');
  assert.ok(screen.$('.clock').classList.contains('ending'));
  t.mock.timers.setTime(NOW + exam.minutes * 60_000);
  t.mock.timers.tick(1000);
  assert.ok(screen.text('#result').includes('O tempo acabou.'));
  assert.ok(screen.text('#result').includes(`Em branco: ${exam.questionCount - 1}.`));
  assert.ok(screen.text('#review-list').includes('Você deixou em branco.'));
  assert.equal(
    screen.stored('cnm:state').mockExams[0].seconds,
    exam.minutes * 60,
    'the time used never exceeds the limit'
  );
});

test('a mock exam in progress can be resumed from where it stopped', async t => {
  const screen = await openMockExam(t, { stored: { [KEY]: savedValid() } });
  assert.ok(screen.text('#app-mock-exam').includes('1 de 3 questões respondidas. Restam 10:00.'));
  assert.ok(screen.text('#app-mock-exam').includes('Ou comece um novo'));
  screen.$('#resume-mock-exam').click();
  assert.equal(screen.text('.question-meta'), 'Questão 2 de 3');
  assert.deepEqual(
    screen.$$('.option').map(a => a.dataset.original),
    ['3', '2', '1', '0'],
    'the order of the options is the same as before'
  );
});

test('discarding erases the mock exam in progress', async t => {
  const screen = await openMockExam(t, { stored: { [KEY]: savedValid() } });
  screen.button('Descartar e começar outro').click();
  assert.equal(screen.stored(KEY), null);
  assert.equal(screen.$('#resume-mock-exam'), null);
});

test('a tampered stored mock exam is discarded, without taking HTML to the screen', async () => {
  for (const bad of [
    savedValid({ ids: ['<img src=x onerror=alert(1)>'] }),
    savedValid({ endsAt: NOW - 1 }),
    savedValid({ ids: ['sin-999'] }),
  ]) {
    const screen = await open('/simulado/', { stored: { [KEY]: bad } });
    assert.equal(screen.$('#resume-mock-exam'), null);
    assert.equal(screen.$('#app-mock-exam img'), null);
    assert.equal(screen.window.localStorage.getItem(KEY), null);
  }
});

test('a module outside the list appears by its id in the result table', async t => {
  const screen = await begin(t, { data: { ...bank, modules: bank.modules.slice(1) } });
  finish(screen);
  assert.equal(screen.text('#result tbody td').length > 0, true);
  assert.ok(screen.$$('#result tbody tr').some(tr => tr.firstChild.textContent === bank.modules[0].id));
});

test('without storage (blocked cookies) the mock exam works from start to finish', async t => {
  const screen = await begin(t, { noStorage: true });
  answerWith(screen, true);
  finish(screen);
  assert.equal(screen.text('#result-correct'), '1');
});

test('a network failure or an error response shows a notice instead of an empty screen', async t => {
  const record = t.mock.method(console, 'error', () => {});
  for (const fetch of [
    async () => ({ ok: false, status: 503 }),
    async () => {
      throw new TypeError('no network');
    },
  ]) {
    const screen = await open('/simulado/', { fetch });
    await settle();
    assert.ok(screen.text('#app-mock-exam').startsWith('Não foi possível carregar as questões.'));
  }
  assert.match(record.mock.calls[0].arguments[0].message, /503/);
});
