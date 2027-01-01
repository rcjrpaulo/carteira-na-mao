// Data saved by the Portuguese version of the site (until December 2026) has to keep working.
// The literals below follow, shortened, what that version stored in Chrome: do not "translate" them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, CONFIG_ENABLED } from './support/browser.mjs';

const NOW = 1798731034000; // ten minutes after the last saved answer
const OLD_STATE =
  '{"v":1,"q":{"sin-030":{"r":3,"a":0,"u":1798730434000},"inf-050":{"r":3,"a":1,"u":1798730434000},"cir-038":{"r":4,"a":4,"u":1798730434000}},"erradas":{"sin-030":{"s":0,"d":1798730434000,"e":3},"inf-050":{"s":1,"d":1798816834000,"e":2}},"simulados":[{"t":1798730434000,"acertos":22,"total":30,"aprovado":true,"seg":1234,"porModulo":{"sinalizacao":{"acertos":5,"total":6},"infracoes":{"acertos":7,"total":9}}},{"t":1798730434000,"acertos":9,"total":30,"aprovado":false,"seg":0,"porModulo":{}}],"placas":{"r":10,"a":4}}';
const OLD_MOCK_EXAM =
  '{"ids":["sin-030","inf-050","cir-038"],"ordens":{"sin-030":[3,2,1,0],"inf-050":[0,2,1,3],"cir-038":[1,0,3,2]},"respostas":{"sin-030":2},"inicio":1798730434000,"fim":1798734034000,"limite":3600,"atual":1}';
const OLD_DAILY_QUESTION = '{"data":"2026-12-31","id":"sin-030","marcada":1}';
const OLD_CONSENT = '{"v":1,"ads":true,"ga":false,"em":1798729200000}';

const NEW_STATE = {
  v: 2,
  questions: {
    'sin-030': { answered: 3, correct: 0, lastAt: 1798730434000 },
    'inf-050': { answered: 3, correct: 1, lastAt: 1798730434000 },
    'cir-038': { answered: 4, correct: 4, lastAt: 1798730434000 },
  },
  missed: {
    'sin-030': { streak: 0, dueAt: 1798730434000, misses: 3 },
    'inf-050': { streak: 1, dueAt: 1798816834000, misses: 2 },
  },
  mockExams: [
    {
      at: 1798730434000,
      correct: 22,
      total: 30,
      passed: true,
      seconds: 1234,
      byModule: { sinalizacao: { correct: 5, total: 6 }, infracoes: { correct: 7, total: 9 } },
    },
    { at: 1798730434000, correct: 9, total: 30, passed: false, seconds: 0, byModule: {} },
  ],
  signs: { answered: 10, correct: 4 },
};
const NEW_MOCK_EXAM = {
  ids: ['sin-030', 'inf-050', 'cir-038'],
  orders: { 'sin-030': [3, 2, 1, 0], 'inf-050': [0, 2, 1, 3], 'cir-038': [1, 0, 3, 2] },
  answers: { 'sin-030': 2 },
  startedAt: 1798730434000,
  endsAt: 1798734034000,
  limitSeconds: 3600,
  current: 1,
};

const clock = t => t.mock.timers.enable({ apis: ['Date'], now: NOW });
const keys = screen => Object.keys(screen.window.localStorage).sort();

test('every old key becomes the new one, field by field, and the old one is removed', async t => {
  clock(t);
  const screen = await open('/', {
    stored: {
      'cnm:v1': OLD_STATE,
      'cnm:simulado': OLD_MOCK_EXAM,
      'cnm:qdd': OLD_DAILY_QUESTION,
      'cnm:consentimento': OLD_CONSENT,
      'other-site': 'stays',
    },
  });
  assert.deepEqual(keys(screen), ['cnm:consent', 'cnm:daily-question', 'cnm:mock-exam', 'cnm:state', 'other-site']);
  assert.deepEqual(screen.stored('cnm:state'), NEW_STATE);
  assert.deepEqual(screen.stored('cnm:mock-exam'), NEW_MOCK_EXAM);
  assert.deepEqual(screen.stored('cnm:daily-question'), { date: '2026-12-31', id: 'sin-030', chosen: 1 });
  assert.deepEqual(screen.stored('cnm:consent'), { v: 2, ads: true, ga: false, at: 1798729200000 });
  assert.deepEqual(
    screen.$$('#resume li').map(li => li.textContent),
    [
      'Continuar o simulado em andamento',
      'Revisar 1 questão errada',
      'Último simulado: 9 de 30 (reprovado). Ver meu progresso',
    ]
  );
});

test('the mock exam left open in the old version is resumed with the same order and the same answer', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setInterval'], now: NOW });
  const screen = await open('/simulado/', { stored: { 'cnm:simulado': OLD_MOCK_EXAM } });
  screen.$('#resume-mock-exam').click();
  assert.equal(screen.text('.question-meta'), 'Questão 2 de 3');
  assert.equal(screen.text('.clock'), '50:00');
  screen.$('#previous').click();
  assert.equal(screen.$('.question input:checked').value, '2');
  assert.deepEqual(
    screen.$$('.option').map(a => a.dataset.original),
    ['3', '2', '1', '0']
  );
});

test('the old privacy choice is respected: no notice, and only what was accepted is loaded', async t => {
  clock(t);
  for (const [raw, scripts] of [
    [OLD_CONSENT, 1],
    [OLD_CONSENT.replace('"ads":true', '"ads":false'), 0],
  ]) {
    const screen = await open('/', { config: CONFIG_ENABLED, stored: { 'cnm:consentimento': raw } });
    assert.equal(screen.$('#consent').hidden, true);
    assert.equal(screen.thirdPartyScripts().length, scripts);
  }
});

test('running again changes nothing, and what is already in the new format wins', async t => {
  clock(t);
  const current = { ...NEW_STATE, signs: { answered: 99, correct: 50 } };
  const screen = await open('/', { stored: { 'cnm:v1': OLD_STATE, 'cnm:state': current } });
  assert.deepEqual(screen.stored('cnm:state'), current);
  assert.deepEqual(keys(screen), ['cnm:state']);
  const { migrateLegacyStorage } = await screen.importModule('legacy-storage');
  migrateLegacyStorage();
  assert.deepEqual(screen.stored('cnm:state'), current);
});

test('between two privacy choices, the most recent one counts', async t => {
  clock(t);
  const choiceAt = at => ({ v: 2, ads: false, ga: false, at });
  const newer = await open('/', {
    stored: { 'cnm:consentimento': OLD_CONSENT, 'cnm:consent': choiceAt(1798729200001) },
  });
  assert.deepEqual(newer.stored('cnm:consent'), choiceAt(1798729200001));
  const older = await open('/', {
    stored: { 'cnm:consentimento': OLD_CONSENT, 'cnm:consent': choiceAt(1798729199999) },
  });
  assert.equal(older.stored('cnm:consent').ads, true);
  assert.deepEqual(keys(older), ['cnm:consent']);
});

test('garbage and unknown versions are left alone and do not stop the other keys', async () => {
  for (const garbage of ['{"v":1,', 'null', '"text"', '[1]', '{"v":9}', '{}']) {
    const screen = await open('/', { stored: { 'cnm:v1': garbage, 'cnm:qdd': OLD_DAILY_QUESTION } });
    assert.deepEqual(keys(screen), ['cnm:daily-question', 'cnm:v1'], garbage);
    assert.equal(screen.window.localStorage.getItem('cnm:v1'), garbage);
    assert.deepEqual(screen.errors, []);
  }
  const unknownChoice = await open('/', { stored: { 'cnm:consentimento': OLD_CONSENT.replace('"v":1', '"v":9') } });
  assert.deepEqual(keys(unknownChoice), ['cnm:consentimento']);
  const partial = await open('/progresso/', { stored: { 'cnm:v1': '{"v":1,"q":7,"erradas":{"sin-030":"x"}}' } });
  assert.deepEqual(partial.stored('cnm:state'), { v: 2, questions: {}, missed: {}, mockExams: [], signs: {} });
  assert.ok(partial.$('#progress-empty'));
});

test('malicious keys of the old data do not reach the prototype nor the screen', async () => {
  const stored = {
    'cnm:v1':
      '{"v":1,"q":{"__proto__":{"r":1,"a":1,"u":1},"<img src=x>":{"r":1,"a":1,"u":1}},"simulados":[null,{"t":1,"acertos":"<b>","total":30}]}',
  };
  const screen = await open('/progresso/', { stored });
  assert.equal({}.answered, undefined);
  assert.equal(screen.$('#app-progress img, #app-progress b'), null);
  assert.equal(screen.text('#answer-count'), '0');
});

test('with storage full, the old data stays and is converted on the next visit', async () => {
  const stored = { 'cnm:v1': OLD_STATE };
  let setItem;
  const screen = await open('/', {
    stored,
    before: w => {
      setItem = w.Storage.prototype.setItem;
      w.Storage.prototype.setItem = () => {
        throw new w.DOMException('full', 'QuotaExceededError');
      };
    },
  });
  assert.equal(screen.window.localStorage.getItem('cnm:v1'), OLD_STATE);
  screen.window.Storage.prototype.setItem = setItem;
  const { migrateLegacyStorage } = await screen.importModule('legacy-storage');
  migrateLegacyStorage();
  assert.deepEqual(screen.stored('cnm:state'), NEW_STATE);
});

test('"delete my data" also removes old keys that could not be converted', async () => {
  const screen = await open('/privacidade/', { stored: { 'cnm:v1': '{broken', 'cnm:simulado': OLD_MOCK_EXAM } });
  screen.$('[data-erase-data]').click();
  screen.$('[data-erase-data]').click();
  assert.deepEqual(keys(screen), []);
});
