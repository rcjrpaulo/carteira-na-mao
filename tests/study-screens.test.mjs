// Study screens on the real page (jsdom): practice, missed questions, daily question, question
// page, signs quiz, progress, printing and "continue where you left off".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, bank, content, htmlOf, answerWith, BASE } from './support/browser.mjs';
import { DAY_MS, initialState, dailyQuestion } from '../src/js/core.mjs';

const NOW = Date.parse('2026-12-30T15:00:00Z');
const XSS = '<img src=x onerror=alert(1)>';
const q0 = bank.questions[0];
const q1 = bank.questions[1];
const { exam } = bank;
const state = (changes = {}) => ({ ...initialState(), ...changes });
const clock = t => t.mock.timers.enable({ apis: ['Date'], now: NOW });
const confirmAnswer = screen => screen.$('[data-action="confirm"]').click();
const next = screen => screen.$('[data-action="next"]').click();
const mockExam = (correct, changes = {}) => ({
  at: NOW - DAY_MS,
  correct,
  total: exam.questionCount,
  passed: correct >= exam.passingScore,
  seconds: 1800,
  byModule: {},
  ...changes,
});

// ------------------------------------------------------------------ practice
test('practice: lists the subjects with the total and how many the person has already seen', async () => {
  const screen = await open('/treino/', {
    stored: { 'cnm:state': state({ questions: { [q0.id]: { answered: 1, correct: 1, lastAt: 1 } } }) },
  });
  assert.equal(screen.$$('.card').length >= bank.modules.length + 1, true);
  const card = screen.$(`[data-module="${q0.module}"]`);
  assert.ok(
    card.textContent.includes(`${bank.questions.filter(q => q.module === q0.module).length} questões · você já viu 1`)
  );
});

test('practice: a round of 10 questions grades at once, stores and sums up the missed ones', async () => {
  const screen = await open('/treino/');
  screen.$('#app-practice [data-module=""]').click();
  assert.equal(screen.text('.eyebrow'), 'Treino · Todos os assuntos');
  const confirm = screen.$('[data-action="confirm"]');
  assert.equal(confirm.disabled, true, 'only confirms after a choice');
  let wrong;
  for (let i = 0; i < 10; i++) {
    const q = answerWith(screen, i !== 3);
    if (i === 3) wrong = q;
    confirmAnswer(screen);
    assert.equal(screen.text('.verdict'), i === 3 ? 'Você errou.' : 'Você acertou.');
    assert.ok(screen.text('.feedback').includes(q.explanation.replace(/\s+/g, ' ')));
    assert.equal(screen.document.activeElement, screen.$('.verdict'));
    assert.equal(screen.text('[data-action="next"]'), i === 9 ? 'Ver o resumo' : 'Próxima questão');
    next(screen);
  }
  assert.ok(screen.text('#practice-summary').includes('9 de 10 acertos (90%)'));
  assert.ok(screen.$(`#practice-summary a[href="${BASE}/questoes/${wrong.id}/"]`));
  assert.ok(screen.button('Revisar minhas erradas'));
  assert.deepEqual(Object.keys(screen.stored('cnm:state').missed), [wrong.id]);
  screen.button('Mais uma rodada').click();
  assert.ok(screen.text('.question-meta').startsWith('Questão 1 de 10'));
});

test('practice: subject, topic and quantity through the URL; an invalid value is ignored', async () => {
  const module = bank.modules.find(m => m.id === q0.module);
  const topic = module.topics.find(x => x.id === q0.topic);
  const screen = await open('/treino/', { search: `?m=${module.id}&t=${topic.id}&n=1` });
  assert.equal(screen.text('.eyebrow'), `Treino · ${module.name} · ${topic.name}`);
  answerWith(screen, true);
  confirmAnswer(screen);
  next(screen);
  assert.ok(screen.text('#practice-summary').includes('Nenhum erro nesta rodada.'));
  assert.equal(screen.button('Revisar minhas erradas'), undefined);

  const all = await open('/treino/', { search: `?m=${module.id}&n=0` });
  assert.ok(
    all.text('.question-meta').startsWith(`Questão 1 de ${bank.questions.filter(q => q.module === module.id).length} `)
  );
  const fallback = await open('/treino/', { search: `?m=${module.id}&t=${encodeURIComponent(XSS)}` });
  assert.ok(fallback.text('.question-meta').startsWith('Questão 1 de 10 '));
  const malicious = await open('/treino/', { search: `?m=${encodeURIComponent(XSS)}` });
  assert.ok(malicious.$('#practice-quantity'), 'an unknown subject falls back to the choice');
  assert.equal(malicious.$('#app-practice img'), null);
});

test('practice: a subject without questions says so instead of breaking', async () => {
  const screen = await open('/treino/', {
    search: `?m=${q0.module}`,
    data: { ...bank, questions: bank.questions.filter(q => q.module !== q0.module) },
  });
  assert.equal(screen.text('#app-practice .notice'), 'Ainda não há questões para esta escolha.');
});

test('confirming without a ticked option records no answer', async () => {
  const screen = await open('/treino/', { search: `?m=${q0.module}` });
  const button = screen.$('[data-action="confirm"]');
  button.disabled = false; // someone tampered with the page
  button.click();
  assert.equal(screen.$('.feedback').hidden, true);
  assert.equal(screen.stored('cnm:state'), null);
});

// ------------------------------------------------------------------ missed questions
test('missed questions: an empty list invites the person to study; an id that left the bank does not count', async () => {
  const screen = await open('/minhas-erradas/', {
    stored: { 'cnm:state': state({ missed: { 'zzz-001': { streak: 0, dueAt: 0, misses: 1 } } }) },
  });
  assert.equal(screen.text('#missed-empty h2'), 'Sua lista está vazia');
});

test('missed questions: three correct answers in a row take the question out; a miss resets the streak', async t => {
  clock(t);
  const screen = await open('/minhas-erradas/', {
    stored: {
      'cnm:state': state({
        missed: {
          [q0.id]: { streak: 2, dueAt: NOW - 2, misses: 1 },
          [q1.id]: { streak: 1, dueAt: NOW - 1, misses: 1 },
        },
      }),
    },
  });
  assert.equal(screen.text('#missed-total'), '2');
  assert.equal(screen.text('#review-missed'), 'Revisar 2 questões');
  screen.$('#review-missed').click();
  assert.ok(screen.text('#app-missed').includes('Acertos seguidos nesta questão: 2 de 3.'));
  answerWith(screen, true);
  confirmAnswer(screen);
  assert.ok(screen.text('#app-missed').includes('3 acertos seguidos: esta questão saiu da sua lista.'));
  next(screen);
  answerWith(screen, false);
  confirmAnswer(screen);
  assert.ok(screen.text('#app-missed').includes('voltou para zero'));
  assert.equal(screen.text('[data-action="next"]'), 'Concluir revisão');
  next(screen);
  assert.ok(screen.text('#missed-end').includes('Você acertou 1 de 2. 1 questão saiu da lista.'));
  screen.button('Ver minha lista').click();
  assert.equal(screen.text('#missed-total'), '1');
  assert.equal(screen.text('#review-missed'), 'Revisar 1 questão');
});

test('missed questions: nothing due shows when it comes back and allows reviewing anyway', async t => {
  clock(t);
  const dueIn = days => ({ streak: 1, dueAt: NOW + days * DAY_MS, misses: 1 });
  const tomorrow = await open('/minhas-erradas/', {
    stored: { 'cnm:state': state({ missed: { [q0.id]: dueIn(1), [q1.id]: dueIn(3) } }) },
  });
  assert.equal(tomorrow.text('#missed-due'), '0');
  assert.ok(tomorrow.text('#missed-summary').includes('fica disponível amanhã.'));
  assert.ok(tomorrow.text('.questions-list').includes('próxima revisão em 3 dias (02/01/2027)'));
  tomorrow.$('#review-anyway').click();
  answerWith(tomorrow, true);
  confirmAnswer(tomorrow);
  assert.ok(tomorrow.text('#app-missed').includes('Acertos seguidos: 2 de 3. Ela volta em 3 dias'));
  next(tomorrow);
  answerWith(tomorrow, true);
  confirmAnswer(tomorrow);
  next(tomorrow);
  assert.ok(tomorrow.text('#missed-end').includes('Você acertou 2 de 2. 0 questões saíram da lista.'));
});

test('missed questions: a question removed from the list in another tab during the review does not break the screen', async t => {
  clock(t);
  const screen = await open('/minhas-erradas/', {
    stored: { 'cnm:state': state({ missed: { [q0.id]: { streak: 0, dueAt: 0, misses: 1 } } }) },
  });
  screen.window.localStorage.clear();
  screen.$('#review-missed').click();
  assert.ok(!screen.text('#app-missed').includes('Acertos seguidos'));
  assert.equal(screen.$('.question').dataset.id, q0.id);
});

// ------------------------------------------------------------------ daily question
test('daily question: follows the Brasilia date, stores the answer and does not let the person answer again', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T01:00:00Z') });
  const expected = dailyQuestion(bank.questions, '2026-12-30');
  const screen = await open('/questao-do-dia/');
  assert.equal(screen.text('#daily-question-date'), 'Questão de 30/12/2026');
  assert.doesNotMatch(screen.document.querySelector('main').textContent, /null|undefined/);
  assert.equal(screen.$('#daily-question-date').dataset.id, expected.id);
  answerWith(screen, true);
  confirmAnswer(screen);
  assert.equal(screen.$('[data-action="next"]'), null);
  assert.deepEqual(screen.stored('cnm:daily-question'), {
    date: '2026-12-30',
    id: expected.id,
    chosen: expected.correctOption,
  });

  const wrapped = await open('/questao-do-dia/', {
    stored: { 'cnm:daily-question': { date: '2026-12-30', id: expected.id, chosen: expected.correctOption } },
  });
  assert.ok(wrapped.text('#app-daily-question').includes('Você já respondeu a questão de hoje.'));
  assert.equal(wrapped.text('.verdict'), 'Você acertou.');
  assert.equal(wrapped.stored('cnm:state'), null, 'seeing it again does not count as a new answer');

  const otherDay = await open('/questao-do-dia/', {
    stored: { 'cnm:daily-question': { date: '2026-12-29', id: expected.id, chosen: 0 } },
  });
  assert.ok(otherDay.$('[data-action="confirm"]'));
  const tampered = await open('/questao-do-dia/', {
    stored: { 'cnm:daily-question': { date: '2026-12-30', id: expected.id, chosen: 9 } },
  });
  assert.ok(tampered.$('[data-action="confirm"]'), 'an option that does not exist is ignored');
});

// ------------------------------------------------------------------ question page
test('question page: becomes interactive, with and without a sign', async () => {
  for (const q of [bank.questions.find(x => x.sign), bank.questions.find(x => !x.sign)]) {
    const screen = await open(`/questoes/${q.id}/`);
    assert.equal(screen.text('#interactive-question .question-meta'), 'Responda antes de ver a explicação');
    assert.equal(screen.$$('#interactive-question .option').length, q.options.length);
    assert.equal(Boolean(screen.$('#interactive-question .question-sign')), Boolean(q.sign));
    screen.$(`#interactive-question .option[data-original="${q.correctOption}"] input`).click();
    confirmAnswer(screen);
    assert.ok(screen.text('#interactive-question .feedback').includes('Você acertou.'));
    assert.equal(screen.button(`Página da questão ${q.id}`), undefined, 'does not point to the page itself');
  }
});

test('question page without the embedded data keeps the static version', async () => {
  const html = htmlOf(`/questoes/${q0.id}/`).replace('id="question-data"', 'id="other"');
  const screen = await open(`/questoes/${q0.id}/`, { html });
  assert.ok(!screen.text('#interactive-question').includes('Responda antes de ver a explicação'));
  assert.ok(screen.text('main').includes('Resposta correta:'));
});

// ------------------------------------------------------------------ signs quiz
test('signs quiz: ten rounds, stored score and list of what to review', async () => {
  const screen = await open('/placas/quiz/', {
    stored: { 'cnm:state': state({ signs: { answered: 4, correct: 3 } }) },
  });
  assert.equal(screen.text('#signs-history'), 'Seu histórico no quiz: 3 acertos em 4 placas (75%).');
  screen.$('#start-quiz').click();
  let wrong;
  for (let i = 0; i < 10; i++) {
    const code = screen.$('.question').dataset.code;
    const buttons = screen.$$('.quiz-options button');
    assert.equal(buttons.length, 4);
    const correctOption = buttons.find(b => b.dataset.code === code);
    const other = buttons.find(b => b.dataset.code !== code);
    (i === 0 ? other : correctOption).click();
    if (i === 0) {
      wrong = bank.signs.find(p => p.code === code);
      assert.ok(other.classList.contains('wrong'));
    }
    assert.ok(correctOption.classList.contains('correct'));
    assert.ok(
      buttons.every(b => b.disabled),
      'it is not possible to answer twice'
    );
    assert.equal(screen.text('.verdict'), i === 0 ? 'Você errou.' : 'Você acertou.');
    if (i === 1) {
      screen.$('#quiz-next').click();
      assert.ok(screen.text('.question-meta').endsWith('· 1 acerto'));
    } else screen.$('#quiz-next').click();
  }
  assert.equal(screen.text('#quiz-correct'), '9');
  assert.ok(screen.$(`#quiz-end a[href="${BASE}/placas/${wrong.slug}/"]`));
  assert.deepEqual(screen.stored('cnm:state').signs, { answered: 14, correct: 12 });
});

test('signs quiz: getting everything right congratulates and allows playing again', async () => {
  const screen = await open('/placas/quiz/');
  assert.equal(screen.$('#signs-history'), null);
  screen.$('#start-quiz').click();
  while (!screen.$('#quiz-end')) {
    screen.$(`.quiz-options [data-code="${screen.$('.question').dataset.code}"]`).click();
    screen.$('#quiz-next').click();
  }
  assert.ok(screen.text('#quiz-end').includes('Você reconheceu todas.'));
  screen.button('Jogar de novo').click();
  assert.ok(screen.text('.question-meta').startsWith('Placa 1 de 10'));
});

// ------------------------------------------------------------------ progress
test('progress: without answers it shows the invitation, even with corrupted storage', async () => {
  for (const raw of ['{broken', JSON.stringify({ v: 99 }), JSON.stringify(XSS), 'x'.repeat(2_000_001)]) {
    const screen = await open('/progresso/', { stored: { 'cnm:state': raw } });
    assert.equal(screen.text('#progress-empty h2'), 'Você ainda não respondeu nenhuma questão');
  }
});

test('progress: without enough mock exams it says how many are missing', async () => {
  const inModule = (id, r, a) => ({
    [bank.questions.find(q => q.module === id).id]: { answered: r, correct: a, lastAt: 1 },
  });
  const [m1, m2, m3] = bank.modules;
  const screen = await open('/progresso/', {
    stored: {
      'cnm:state': state({
        questions: { ...inModule(m1.id, 10, 5), ...inModule(m2.id, 10, 9), ...inModule(m3.id, 4, 3) },
        mockExams: [mockExam(20), mockExam(10)],
      }),
    },
  });
  assert.equal(screen.$('#readiness').dataset.level, 'no-data');
  assert.ok(screen.text('#readiness').includes('Faça mais 1 simulado completo '));
  assert.ok(screen.text('#readiness').includes(`Assuntos para reforçar: ${m1.name} (50%)`));
  assert.equal(screen.text('#answer-count'), '24');
  const bars = screen.$$('.bars .bar');
  assert.ok(bars[0].classList.contains('weak'));
  assert.ok(bars[1].classList.contains('good'));
  assert.equal(bars[2].className, 'bar', 'few answers do not mark a subject as weak');
  assert.equal(bars[3].getAttribute('aria-label'), `Sem respostas em ${bank.modules[3].name}`);
  assert.equal(bars[0].firstChild.style.width, '50%');
  assert.deepEqual(
    screen.$$('#mock-exams-table tbody tr').map(tr => tr.children[2].textContent),
    ['Reprovado', 'Aprovado']
  );
  const none = await open('/progresso/', { stored: { 'cnm:state': state({ questions: inModule(m3.id, 1, 1) }) } });
  assert.ok(none.text('#readiness').includes('Faça mais 3 simulados completos'));
  assert.equal(none.$('#mock-exams-table'), null);
});

test('progress: green, yellow and red traffic light according to the last three mock exams', async () => {
  const cases = [
    [exam.questionCount, 'green', 'Sinal verde'],
    [exam.passingScore, 'yellow', 'Sinal amarelo'],
    [exam.passingScore - 5, 'red', 'Sinal vermelho'],
  ];
  for (const [correct, level, title] of cases) {
    const screen = await open('/progresso/', {
      stored: { 'cnm:state': state({ mockExams: [mockExam(correct), mockExam(correct), mockExam(correct)] }) },
    });
    assert.equal(screen.$('#readiness').dataset.level, level);
    assert.ok(screen.text('#readiness').includes(title));
    assert.ok(screen.text('#readiness').includes(`${correct},0 acertos em ${exam.questionCount}`));
  }
});

test('progress: two weak subjects come out separated by a comma; an unknown module appears by its id', async () => {
  const [m1, m2] = bank.modules;
  const ids = [m1, m2].map(m => bank.questions.find(q => q.module === m.id).id);
  const screen = await open('/progresso/', {
    data: { ...bank, modules: bank.modules.slice(1) },
    stored: {
      'cnm:state': state({
        questions: {
          [ids[0]]: { answered: 10, correct: 1, lastAt: 1 },
          [ids[1]]: { answered: 10, correct: 2, lastAt: 1 },
        },
      }),
    },
  });
  assert.ok(screen.text('#readiness').includes(`Assuntos para reforçar: ${m1.id} (10%), ${m2.name} (20%)`));
});

test('progress: link to review, and erasing the data only after confirming', async () => {
  const missed = { [q0.id]: { streak: 0, dueAt: 0, misses: 1 } };
  const q = { [q0.id]: { answered: 1, correct: 0, lastAt: 1 } };
  const both = await open('/progresso/', {
    stored: {
      'cnm:state': state({ questions: q, missed: { ...missed, [q1.id]: { streak: 0, dueAt: 0, misses: 1 } } }),
    },
  });
  assert.ok(both.button('Revisar 2 erradas'));
  const screen = await open('/progresso/', {
    stored: { 'cnm:state': state({ questions: q, missed }), 'other-site': 'stays' },
  });
  assert.ok(screen.button('Revisar 1 errada'));
  screen.$('#erase-data').click();
  screen.button('Cancelar').click();
  assert.ok(screen.stored('cnm:state'), 'cancelling does not erase');
  screen.$('#erase-data').click();
  screen.$('#confirm-erase').click();
  assert.equal(screen.stored('cnm:state'), null);
  assert.equal(screen.window.localStorage.getItem('other-site'), 'stays', 'only the keys of the site itself');
  assert.ok(screen.$('#progress-empty'));
});

// ------------------------------------------------------------------ printing
test('print: the same number generates the same exam, with a consistent answer key', async () => {
  const a = await open('/simulado-para-imprimir/', { search: '?n=42' });
  const idsA = a.$$('.printed-question').map(x => x.dataset.id);
  assert.equal(idsA.length, exam.questionCount);
  const first = bank.questions.find(q => q.id === idsA[0]);
  const position = a.$$('.printed-question')[0].querySelectorAll('li');
  const letter = 'ABCD'[[...position].findIndex(li => li.textContent === first.options[first.correctOption])];
  assert.ok(a.text('#printed-answer-key p').startsWith(`1-${letter} `));
  const withSign = idsA.filter(id => bank.questions.find(q => q.id === id).sign).length;
  assert.equal(a.$$('.printed-question img').length, withSign);
  const b = await open('/simulado-para-imprimir/', { search: '?n=42' });
  assert.deepEqual(
    b.$$('.printed-question').map(x => x.dataset.id),
    idsA
  );
  b.$('#print').click();
  assert.equal(b.calls.printCalls, 1);
});

test('print: publishing a new version of the site does not change the exam of whoever already printed it', async () => {
  const examWith = async version => {
    const screen = await open('/simulado-para-imprimir/', { search: '?n=1234', data: { ...bank, version } });
    return screen.text('#sheet');
  };
  assert.equal(await examWith('new-version'), await examWith('old-version'));
});

test('print: changing the number updates the sheet and the URL; an invalid number becomes 1', async () => {
  const screen = await open('/simulado-para-imprimir/', { search: '?n=42' });
  screen.$('#exam-number').value = '7';
  screen.$('#generate').click();
  assert.equal(screen.$('#sheet').dataset.number, '7');
  assert.equal(screen.window.location.search, '?n=7');
  screen.$('#exam-number').value = '123456';
  screen.$('#generate').click();
  assert.equal(screen.$('#sheet').dataset.number, '1');
  screen.$('#draw').click();
  const drawn = Number(screen.$('#sheet').dataset.number);
  assert.ok(drawn >= 1 && drawn <= 9999);
});

test('print: without a number, or with a malicious one, it draws one and writes it in the URL', async () => {
  for (const search of ['', `?n=${encodeURIComponent(XSS)}`]) {
    const screen = await open('/simulado-para-imprimir/', { search });
    assert.match(screen.window.location.search, /^\?n=\d{1,4}$/);
    assert.equal(screen.window.location.search, `?n=${screen.$('#sheet').dataset.number}`);
  }
});

// ------------------------------------------------------------------ home
test('home: with nothing stored, "continue de onde parou" stays hidden', async () => {
  const screen = await open('/');
  assert.equal(screen.$('#resume').hidden, true);
  assert.equal(screen.calls.fetch.length, 0, 'the home page does not download the bank');
});

test('home: shows the mock exam in progress, missed questions to review and the last result', async t => {
  clock(t);
  const screen = await open('/', {
    stored: {
      'cnm:mock-exam': { endsAt: NOW + 1000 },
      'cnm:state': state({ missed: { [q0.id]: { streak: 0, dueAt: 0, misses: 1 } }, mockExams: [mockExam(25)] }),
    },
  });
  assert.equal(screen.$('#resume').hidden, false);
  assert.deepEqual(
    screen.$$('#resume li').map(li => li.textContent),
    [
      'Continuar o simulado em andamento',
      'Revisar 1 questão errada',
      `Último simulado: 25 de ${exam.questionCount} (aprovado). Ver meu progresso`,
    ]
  );
  const other = await open('/', {
    stored: {
      'cnm:mock-exam': { endsAt: NOW - 1 },
      'cnm:state': state({
        missed: { [q0.id]: { streak: 0, dueAt: 0, misses: 1 }, [q1.id]: { streak: 0, dueAt: 0, misses: 1 } },
        mockExams: [mockExam(3)],
      }),
    },
  });
  assert.deepEqual(
    other.$$('#resume li').map(li => li.textContent),
    ['Revisar 2 questões erradas', `Último simulado: 3 de ${exam.questionCount} (reprovado). Ver meu progresso`]
  );
});

test('home: a page without the resume block gives no error', async () => {
  const screen = await open('/', {
    html: htmlOf('/').replace('id="resume"', 'id="x"'),
    stored: { 'cnm:state': state({ mockExams: [mockExam(3)] }) },
  });
  assert.equal(screen.document.getElementById('x').hidden, true);
  assert.deepEqual(screen.errors, []);
});

test('a failure loading the bank gives a notice on every screen that depends on it', async t => {
  t.mock.method(console, 'error', () => {});
  for (const [path, app] of [
    ['/treino/', 'practice'],
    ['/minhas-erradas/', 'missed'],
    ['/questao-do-dia/', 'daily-question'],
    ['/placas/quiz/', 'signs-quiz'],
    ['/progresso/', 'progress'],
    ['/simulado-para-imprimir/', 'print'],
  ]) {
    const screen = await open(path, { fetch: async () => ({ ok: false, status: 500 }) });
    assert.ok(screen.text(`#app-${app}`).startsWith('Não foi possível carregar as questões.'), path);
  }
});

test('a question with HTML in the text appears as text on every question screen', async () => {
  const malicious = { ...q0, statement: XSS, explanation: XSS, legalBasis: XSS, options: [XSS, 'b', 'c', 'd'] };
  const data = { ...bank, questions: [malicious] };
  const screen = await open('/treino/', { data, search: `?m=${q0.module}` });
  answerWith(screen, true, data.questions);
  confirmAnswer(screen);
  assert.equal(screen.$('#app-practice img[src="x"]'), null);
  assert.ok(screen.text('#app-practice').includes(XSS));
  assert.ok(content.questions.includes(q0), 'the real bank was not changed');
});
