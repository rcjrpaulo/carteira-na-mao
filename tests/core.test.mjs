import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as core from '../src/js/core.mjs';
import * as externalData from '../src/js/external-data.mjs';

const n = { ...core, ...externalData };

const MODULES = ['a', 'b', 'c'];
function bank(byModule = 10) {
  return MODULES.flatMap(m =>
    Array.from({ length: byModule }, (_, i) => ({
      id: `${m.repeat(3)}-${String(i + 1).padStart(3, '0')}`,
      module: m,
      options: ['w', 'x', 'y', 'z'],
      correctOption: i % 4,
    }))
  );
}
const EXAM = { questionCount: 30, passingScore: 20, minutes: 60, optionCount: 4 };

test('hashText is deterministic and tells texts apart', () => {
  assert.equal(n.hashText('abc'), n.hashText('abc'));
  assert.notEqual(n.hashText('abc'), n.hashText('abd'));
  assert.ok(Number.isInteger(n.hashText('x')) && n.hashText('x') >= 0);
});

test('createRng with the same seed repeats the sequence and stays in [0, 1)', () => {
  const a = n.createRng('seed');
  const b = n.createRng('seed');
  const c = n.createRng('another');
  const sa = Array.from({ length: 50 }, a);
  const sb = Array.from({ length: 50 }, b);
  const sc = Array.from({ length: 50 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(x => x >= 0 && x < 1));
});

test('shuffle returns a permutation and does not change the original list', () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8];
  const copy = original.slice();
  const output = n.shuffle(original, n.createRng(7));
  assert.deepEqual(original, copy);
  assert.deepEqual(
    output.slice().sort((x, y) => x - y),
    original
  );
  assert.notDeepEqual(output, original);
});

test('optionOrder is a permutation of the indexes and moves the correct one around over several questions', () => {
  const q = { options: ['a', 'b', 'c', 'd'], correctOption: 0 };
  const rng = n.createRng(1);
  const positions = new Set();
  for (let i = 0; i < 60; i++) {
    const order = n.optionOrder(q, rng);
    assert.deepEqual(order.slice().sort(), [0, 1, 2, 3]);
    positions.add(order.indexOf(q.correctOption));
  }
  assert.equal(positions.size, 4);
});

test('drawMockExam respects the distribution by module and does not repeat a question', () => {
  const dist = { a: 5, b: 3, c: 2 };
  const s = n.drawMockExam(bank(), dist, n.createRng(3));
  assert.equal(s.length, 10);
  assert.equal(new Set(s.map(q => q.id)).size, 10);
  for (const [m, quantity] of Object.entries(dist)) assert.equal(s.filter(q => q.module === m).length, quantity);
});

test('drawMockExam fills up with other modules when one of them lacks questions', () => {
  const qs = bank(10).filter(q => q.module !== 'c' || q.id <= 'ccc-002');
  const s = n.drawMockExam(qs, { a: 4, b: 4, c: 6 }, n.createRng(9));
  assert.equal(s.length, 14);
  assert.equal(new Set(s.map(q => q.id)).size, 14);
  assert.equal(s.filter(q => q.module === 'c').length, 2);
});

test('drawMockExam with different seeds generates different exams', () => {
  const dist = { a: 5, b: 5, c: 5 };
  const s1 = n.drawMockExam(bank(), dist, n.createRng(1)).map(q => q.id);
  const s2 = n.drawMockExam(bank(), dist, n.createRng(2)).map(q => q.id);
  const s1b = n.drawMockExam(bank(), dist, n.createRng(1)).map(q => q.id);
  assert.deepEqual(s1, s1b);
  assert.notDeepEqual(s1, s2);
});

test('grade: 20 out of 30 passes, 19 fails, blank counts as wrong', () => {
  const qs = bank(10);
  const answers = {};
  qs.slice(0, 20).forEach(q => (answers[q.id] = q.correctOption));
  qs.slice(20, 25).forEach(q => (answers[q.id] = (q.correctOption + 1) % 4));
  const r = n.grade(qs, answers, 20);
  assert.equal(r.correct, 20);
  assert.equal(r.total, 30);
  assert.equal(r.blank, 5);
  assert.equal(r.passed, true);
  assert.equal(r.missed.length, 10);
  assert.equal(r.correctIds.length, 20);
  assert.deepEqual(r.byModule, {
    a: { correct: 10, total: 10 },
    b: { correct: 10, total: 10 },
    c: { correct: 0, total: 10 },
  });
  delete answers[qs[0].id];
  const r2 = n.grade(qs, answers, 20);
  assert.equal(r2.correct, 19);
  assert.equal(r2.passed, false);
});

test('grade uses the original index of the option, not its position on screen', () => {
  const q = { id: 'aaa-001', module: 'a', options: ['w', 'x', 'y', 'z'], correctOption: 2 };
  const order = [3, 2, 0, 1]; // on screen, the correct one is at position 1
  const chosenOnScreen = 1;
  assert.equal(n.grade([q], { 'aaa-001': order[chosenOnScreen] }, 1).correct, 1);
  assert.equal(n.grade([q], { 'aaa-001': chosenOnScreen }, 1).correct, 0);
});

test('brazilDateISO uses the Brasilia time zone', () => {
  assert.equal(n.brazilDateISO(new Date('2026-12-31T02:30:00Z')), '2026-12-30');
  assert.equal(n.brazilDateISO(new Date('2026-12-31T03:00:00Z')), '2026-12-31');
});

test('dailyQuestion is the same on the same day, does not depend on the order of the bank and varies between days', () => {
  const qs = bank(20);
  const today = n.dailyQuestion(qs, '2026-12-30');
  assert.equal(n.dailyQuestion(qs.slice().reverse(), '2026-12-30').id, today.id);
  const ids = new Set();
  for (let d = 1; d <= 28; d++) ids.add(n.dailyQuestion(qs, `2027-02-${String(d).padStart(2, '0')}`).id);
  assert.ok(ids.size >= 15, `expected variety, got ${ids.size}`);
  assert.equal(n.dailyQuestion([], '2026-12-30'), null);
});

test('normalizeState returns a valid state for any input', () => {
  assert.deepEqual(n.normalizeState(null), n.initialState());
  assert.deepEqual(n.normalizeState('garbage'), n.initialState());
  assert.deepEqual(n.normalizeState({ v: 99, questions: { x: 1 } }), n.initialState());
  const ok = n.normalizeState({
    v: 2,
    questions: { 'aaa-001': { answered: 1, correct: 1 } },
    missed: null,
    mockExams: 'x',
    signs: { answered: 3, correct: 2 },
  });
  assert.deepEqual(ok.missed, {});
  assert.deepEqual(ok.mockExams, []);
  assert.deepEqual(ok.signs, { answered: 3, correct: 2 });
  assert.equal(ok.questions['aaa-001'].answered, 1);
});

test('recordAnswer: a miss puts it in the box, three correct answers in a row take it out', () => {
  const t0 = 1_800_000_000_000;
  const e = n.initialState();
  const frozen = JSON.stringify(e);
  let e1 = n.recordAnswer(e, 'aaa-001', false, t0);
  assert.equal(JSON.stringify(e), frozen, 'must not change the state it receives');
  assert.deepEqual(e1.missed['aaa-001'], { streak: 0, dueAt: t0, misses: 1 });
  assert.deepEqual(n.dueMissed(e1, t0), ['aaa-001']);

  e1 = n.recordAnswer(e1, 'aaa-001', true, t0);
  assert.equal(e1.missed['aaa-001'].streak, 1);
  assert.equal(e1.missed['aaa-001'].dueAt, t0 + 1 * n.DAY_MS);
  assert.deepEqual(n.dueMissed(e1, t0), [], 'after the first correct answer it only comes back the next day');
  assert.deepEqual(n.dueMissed(e1, t0 + n.DAY_MS), ['aaa-001']);

  e1 = n.recordAnswer(e1, 'aaa-001', true, t0 + n.DAY_MS);
  assert.equal(e1.missed['aaa-001'].streak, 2);
  assert.equal(e1.missed['aaa-001'].dueAt, t0 + n.DAY_MS + 3 * n.DAY_MS);

  e1 = n.recordAnswer(e1, 'aaa-001', true, t0 + 4 * n.DAY_MS);
  assert.equal(e1.missed['aaa-001'], undefined, 'the third correct answer in a row takes it out of the box');
  assert.deepEqual(e1.questions['aaa-001'], { answered: 4, correct: 3, lastAt: t0 + 4 * n.DAY_MS });
});

test('recordAnswer: a miss in the middle resets the streak and adds up the misses', () => {
  let e = n.recordAnswer(n.initialState(), 'aaa-001', false, 1000);
  e = n.recordAnswer(e, 'aaa-001', true, 2000);
  e = n.recordAnswer(e, 'aaa-001', false, 3000);
  assert.deepEqual(e.missed['aaa-001'], { streak: 0, dueAt: 3000, misses: 2 });
});

test('recordAnswer: getting right a question that is not in the box creates no entry', () => {
  const e = n.recordAnswer(n.initialState(), 'aaa-001', true, 1000);
  assert.deepEqual(e.missed, {});
  assert.equal(e.questions['aaa-001'].correct, 1);
});

test('dueMissed sorts from oldest to newest; nextReview returns the earliest date', () => {
  let e = n.initialState();
  e = n.recordAnswer(e, 'bbb-001', false, 5000);
  e = n.recordAnswer(e, 'aaa-001', false, 3000);
  e = n.recordAnswer(e, 'ccc-001', false, 9000);
  assert.deepEqual(n.dueMissed(e, 6000), ['aaa-001', 'bbb-001']);
  assert.equal(n.nextReview(e), 3000);
  assert.equal(n.nextReview(n.initialState()), null);
});

test('recordMockExam stores the result and limits the history', () => {
  let e = n.initialState();
  const r = { correct: 22, total: 30, passed: true, byModule: { a: { correct: 22, total: 30 } } };
  for (let i = 0; i < n.MAX_HISTORY + 5; i++) e = n.recordMockExam(e, { ...r, correct: i % 31 }, 100 + i, i);
  assert.equal(e.mockExams.length, n.MAX_HISTORY);
  assert.equal(e.mockExams.at(-1).at, n.MAX_HISTORY + 4);
  assert.equal(e.mockExams.at(-1).seconds, 100 + n.MAX_HISTORY + 4);
});

test('performanceByModule adds up answers and ignores ids that left the bank', () => {
  let e = n.initialState();
  e = n.recordAnswer(e, 'aaa-001', true, 1);
  e = n.recordAnswer(e, 'aaa-001', false, 2);
  e = n.recordAnswer(e, 'aaa-002', true, 3);
  e = n.recordAnswer(e, 'zzz-999', true, 4);
  const d = n.performanceByModule(e, bank());
  assert.deepEqual(d, { a: { answered: 3, correct: 2, seen: 2 } });
});

function stateWithMockExams(scores) {
  let e = n.initialState();
  scores.forEach(
    (correct, i) => (e = n.recordMockExam(e, { correct, total: 30, passed: correct >= 20, byModule: {} }, 600, i))
  );
  return e;
}

test('readiness: no data with fewer than 3 full mock exams', () => {
  const p = n.readiness(stateWithMockExams([30, 30]), bank(), EXAM);
  assert.equal(p.level, 'no-data');
  assert.equal(p.remaining, 1);
  const partial = n.recordMockExam(
    stateWithMockExams([30, 30]),
    { correct: 10, total: 10, passed: true, byModule: {} },
    1,
    9
  );
  assert.equal(n.readiness(partial, bank(), EXAM).level, 'no-data', 'an incomplete mock exam does not count');
});

test('readiness: green only with a margin in the last 3 and no weak subject', () => {
  assert.equal(n.readiness(stateWithMockExams([10, 24, 25, 26]), bank(), EXAM).level, 'green');
  assert.equal(n.readiness(stateWithMockExams([24, 25, 23]), bank(), EXAM).level, 'yellow');
  let weak = stateWithMockExams([24, 25, 26]);
  for (let i = 0; i < 10; i++) weak = n.recordAnswer(weak, 'aaa-001', i < 5, i);
  const p = n.readiness(weak, bank(), EXAM);
  assert.equal(p.level, 'yellow');
  assert.equal(p.weakModules[0].module, 'a');
});

test('readiness: yellow with the average at the minimum, red below it', () => {
  assert.equal(n.readiness(stateWithMockExams([20, 20, 20]), bank(), EXAM).level, 'yellow');
  assert.equal(n.readiness(stateWithMockExams([19, 20, 20]), bank(), EXAM).level, 'red');
  assert.equal(
    n.readiness(stateWithMockExams([30, 30, 30, 10, 12, 15]), bank(), EXAM).level,
    'red',
    'only the last 3 count'
  );
});

test('formatTime and percentage', () => {
  assert.equal(n.formatTime(0), '0:00');
  assert.equal(n.formatTime(125), '2:05');
  assert.equal(n.formatTime(3600), '1:00:00');
  assert.equal(n.formatTime(3725), '1:02:05');
  assert.equal(n.formatTime(-5), '0:00');
  assert.equal(n.percentage(1, 3), 33);
  assert.equal(n.percentage(0, 0), 0);
});

const SIGNS = [
  { code: 'R-1', name: 'Parada obrigatória', type: 'regulatory' },
  { code: 'R-2', name: 'Dê a preferência', type: 'regulatory' },
  { code: 'R-3', name: 'Sentido proibido', type: 'regulatory' },
  { code: 'R-4a', name: 'Proibido virar à esquerda', type: 'regulatory' },
  { code: 'A-1a', name: 'Curva acentuada à esquerda', type: 'warning' },
  { code: 'A-18', name: 'Saliência ou lombada', type: 'warning' },
  { code: 'IND-x', name: 'Exemplo', type: 'informational', example: true },
];

test('signQuizOptions: 4 distinct options, including the right sign, preferring the same type', () => {
  const rng = n.createRng(5);
  for (const sign of SIGNS.slice(0, 6)) {
    const ops = n.signQuizOptions(sign, SIGNS, rng);
    assert.equal(ops.length, 4);
    assert.equal(new Set(ops.map(o => o.name)).size, 4);
    assert.ok(ops.some(o => o.code === sign.code));
  }
  const ops = n.signQuizOptions(SIGNS[0], SIGNS, rng);
  assert.ok(
    ops.every(o => o.type === 'regulatory'),
    'with 3 of the same type, it does not mix'
  );
});

test('drawQuizSigns does not include illustrative examples nor repeats a sign', () => {
  const s = n.drawQuizSigns(SIGNS, 10, n.createRng(2));
  assert.equal(s.length, 6);
  assert.ok(s.every(p => !p.example));
  assert.equal(new Set(s.map(p => p.code)).size, 6);
});

test('sortForPractice puts the never seen ones first and then those with the worst performance', () => {
  const qs = bank(2).slice(0, 4); // a-001, a-002, b-001, b-002
  let e = n.initialState();
  e = n.recordAnswer(e, 'aaa-001', true, 1); // 100%
  e = n.recordAnswer(e, 'aaa-002', false, 2); // 0%
  const order = n.sortForPractice(qs, e, n.createRng(4)).map(q => q.id);
  assert.deepEqual(order.slice(0, 2).sort(), ['bbb-001', 'bbb-002']);
  assert.deepEqual(order.slice(2), ['aaa-002', 'aaa-001']);
});

test('dailyQuestion: an empty bank returns null; a repeated id does not change the choice', () => {
  assert.equal(n.dailyQuestion([], '2026-12-30'), null);
  assert.equal(n.dailyQuestion([{ id: 'aaa-001' }, { id: 'aaa-001' }], '2026-12-30').id, 'aaa-001');
});

test('dueMissed breaks ties by the order of the id', () => {
  const missed = {
    'ccc-001': { streak: 0, dueAt: 5, misses: 1 },
    'aaa-001': { streak: 0, dueAt: 5, misses: 1 },
    'bbb-001': { streak: 0, dueAt: 5, misses: 1 },
  };
  assert.deepEqual(n.dueMissed({ missed }, 10), ['aaa-001', 'bbb-001', 'ccc-001']);
});

test('stored data with missing parts is completed with safe values', () => {
  const e = n.normalizeState({
    v: 2,
    mockExams: [{ at: 1, correct: 3, total: 30, byModule: { a: 'x', b: { correct: 1, total: 2 } } }],
  });
  assert.deepEqual(e.mockExams[0].byModule, { b: { correct: 1, total: 2 } });
  const s = n.normalizeMockExam(
    { ids: ['aaa-001'], limitSeconds: 3600, endsAt: 2000 },
    new Map([['aaa-001', 4]]),
    1000
  );
  assert.deepEqual(s.orders, { 'aaa-001': [0, 1, 2, 3] }, 'without a stored order, it uses the one in the file');
  assert.deepEqual(s.answers, {});
});
