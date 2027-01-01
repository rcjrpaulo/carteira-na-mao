// npm run e2e: end-to-end tests in the browser (Chrome installed on the machine, through puppeteer-core).
// Starts the local server under the basePath, takes a whole mock exam and checks the score, the review,
// missed questions, practice, daily question, signs quiz, progress, printing and responsiveness.
// Security and privacy: every request is intercepted and the test fails if any leaves the
// site's origin; malicious input (URL and localStorage) cannot become HTML; and a second
// version of the site, generated with test AdSense and GA4, proves that nothing from Google is requested before
// consent (the Google addresses are answered right here, without leaving the machine).
// Requires "npm run build" first. Port: PORT (default 8102).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { createSiteServer } from './serve.mjs';
import { loadConfig, ROOT } from './lib/content.mjs';
import { chromePath } from './lib/chrome.mjs';

const PORT = Number(process.env.PORT || 8102);
const config = loadConfig();
const base = (config.basePath || '').replace(/\/$/, '');
const ORIGIN = `http://localhost:${PORT}`;
const BASE_URL = `http://localhost:${PORT}${base}`;
let checks = 0;
const failures = [];
function check(condition, description) {
  checks++;
  if (!condition) {
    failures.push(description);
    console.error(`  FAILED: ${description}`);
  }
}
const equal = (actual, expected, description) =>
  check(actual === expected, `${description} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
const step = name => console.log(`- ${name}`);

const listen = srv => new Promise((ok, error) => srv.once('error', error).listen(PORT, '127.0.0.1', ok));
const close = srv => new Promise(ok => srv.close(ok));
let server = createSiteServer();
await listen(server);
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  userDataDir: mkdtempSync(join(tmpdir(), 'cnm-e2e-')),
  args: ['--disable-gpu', '--no-first-run', '--no-default-browser-check'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 900 });
  const consoleErrors = [];
  const badResponses = [];
  page.on('console', m => m.type() === 'error' && consoleErrors.push(`${page.url()}: ${m.text()}`));
  page.on('pageerror', e => consoleErrors.push(`${page.url()}: ${e.message}`));
  page.on('response', r => r.status() >= 400 && badResponses.push(`${r.status()} ${r.url()}`));
  page.on('requestfailed', r => badResponses.push(`failed ${r.url()}`));
  // No scroll animation, so that the clicks land in the right place.
  const MEDIA = [{ name: 'prefers-reduced-motion', value: 'reduce' }];
  await page.emulateMediaFeatures(MEDIA);
  // Every request goes through here. Outside the site's origin: blocks and records it (the test fails).
  const offOrigin = [];
  const googleRequests = [];
  let simulateGoogle = false;
  await page.setRequestInterception(true);
  page.on('request', r => {
    const url = r.url();
    if (url.startsWith(`${ORIGIN}/`)) return r.continue();
    if (simulateGoogle && /^https:\/\/(www\.googletagmanager\.com|pagead2\.googlesyndication\.com)\//.test(url)) {
      googleRequests.push(url);
      return r.respond({
        status: 200,
        contentType: 'text/javascript',
        headers: { 'access-control-allow-origin': '*' },
        body: '/* response simulated by the test */',
      });
    }
    offOrigin.push(url);
    return r.abort();
  });
  const dialogs = [];
  page.on('dialog', async d => {
    dialogs.push(d.message());
    await d.dismiss();
  });
  const goTo = path => page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle0' });
  const text = selector => page.$eval(selector, e => e.textContent.trim());
  const exists = async selector => (await page.$(selector)) !== null;
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('cnm:state') || 'null'));

  const bank = await (await fetch(`${BASE_URL}/data/bank.json`)).json();
  const question = id => bank.questions.find(q => q.id === id);
  const { exam } = bank;

  // ------------------------------------------------------------ Home
  step('Home page under the basePath');
  const answer = await goTo('/');
  equal(answer.status(), 200, 'home answers 200');
  check((await text('h1')).length > 10, 'home has a title');
  equal(await page.$eval('html', e => e.lang), 'pt-BR', 'lang of the page');
  check(
    !(await page.$eval('#resume', e => !e.hidden)),
    'without stored data, the box "continue de onde parou" stays hidden'
  );
  check(
    (await page.$eval('.footer', r => r.textContent)).includes('Preferências de privacidade'),
    'the footer has the permanent link to the privacy preferences'
  );
  equal(
    await page.$eval(
      'meta[http-equiv="Content-Security-Policy"]',
      m => m.content.includes("script-src 'self';") && !m.content.includes('unsafe') && !m.content.includes('http')
    ),
    true,
    'restrictive CSP on the page'
  );
  await page.keyboard.press('Tab');
  equal(
    await page.evaluate(() => document.activeElement.className),
    'skip-link',
    'the first Tab leads to the link that skips to the content'
  );
  equal((await page.goto(`${BASE_URL}/does-not-exist/`)).status(), 404, 'a missing address answers 404');
  check((await text('h1')).includes('não encontrada'), 'our own 404 page');
  badResponses.length = 0;
  consoleErrors.length = 0;

  // ------------------------------------------------------------ Full mock exam
  /** Takes a mock exam: gets `correctCount` right, `wrongCount` wrong and leaves the rest blank. */
  async function takeMockExam(correctCount, wrongCount) {
    await goTo('/simulado/');
    await page.waitForSelector('#start-mock-exam');
    await page.click('#start-mock-exam');
    await page.waitForSelector('.question[data-id]');
    const chosenById = {};
    const ids = [];
    let shuffled = 0;
    for (let i = 0; i < exam.questionCount; i++) {
      await page.waitForFunction(
        n => document.querySelector('.question-meta')?.textContent.startsWith(`Questão ${n} de`),
        {},
        i + 1
      );
      const id = await page.$eval('.question', e => e.dataset.id);
      ids.push(id);
      const q = question(id);
      const order = await page.$$eval('.question .option', ls => ls.map(l => Number(l.dataset.original)));
      if (order.join() !== '0,1,2,3') shuffled++;
      const texts = await page.$$eval('.question .option', ls =>
        ls.map(l => l.querySelector('.option-text').lastChild.textContent)
      );
      check(
        order.every((originalIndex, position) => texts[position] === q.options[originalIndex]),
        `the text of the options matches the original index (${id})`
      );
      let choice = null;
      if (i < correctCount) choice = q.correctOption;
      else if (i < correctCount + wrongCount) choice = (q.correctOption + 1) % exam.optionCount;
      if (choice !== null) {
        await page.click(`.question .option[data-original="${choice}"]`);
        chosenById[id] = choice;
      }
      if (i < exam.questionCount - 1) await page.click('#next');
    }
    return { ids, chosenById, shuffled };
  }

  step('Full mock exam: 22 correct, 6 missed, 2 blank');
  const s1 = await takeMockExam(22, 6);
  equal(new Set(s1.ids).size, exam.questionCount, 'the mock exam has 30 different questions');
  for (const [m, quantity] of Object.entries(exam.distribution))
    equal(s1.ids.filter(id => question(id).module === m).length, quantity, `distribution of the module ${m}`);
  check(s1.shuffled >= 20, `options shuffled on screen (${s1.shuffled} of 30 out of the original order)`);
  // The test can finish the questions before the first second, with the clock still at 1:00:00.
  const clock = await text('.clock');
  check(/^(1:00:00|5\d:\d{2})$/.test(clock), `the clock counts from 60 minutes (got ${clock})`);
  check(/28 respondidas/.test(await text('.exam-bar')), 'the bar shows 28 answered');
  equal((await page.$$('.map button.answered')).length, 28, 'the map marks 28 answered');
  await page.click('#next'); // on the last question, the button becomes "Finalizar simulado" (finish mock exam)
  await page.waitForSelector('#confirm-finish:not([hidden])');
  check((await text('#confirm-finish')).includes('2 questões em branco'), 'the confirmation warns about the 2 blanks');
  await page.click('#confirm-finish-button');
  await page.waitForSelector('#result');
  equal(await text('#result-correct'), '22', 'score of the mock exam');
  equal(await text('#result-badge'), 'Aprovado', 'passed with 22');
  equal(await page.$eval('#result', e => e.dataset.passed), 'yes', 'marked as passed');
  check((await text('#result')).includes('Em branco: 2'), 'the result shows 2 blanks');
  const moduleRows = await page.$$eval('#result tbody tr', trs =>
    trs.map(tr => [...tr.children].map(td => td.textContent))
  );
  equal(
    moduleRows.length,
    Object.keys(exam.distribution).length,
    'the table of correct answers by subject has the 6 subjects'
  );
  equal(
    moduleRows.reduce((s, l) => s + Number(l[1].split(' de ')[0]), 0),
    22,
    'correct answers by subject add up to the score'
  );

  step('Review question by question');
  const review = await page.$$eval('#review-list .question', cs =>
    cs.map(c => ({
      id: c.dataset.id,
      isCorrect: c.dataset.correct,
      correctOption: c.querySelector('.option-correct')?.dataset.original,
      wrong: c.querySelector('.option-wrong')?.dataset.original ?? null,
      feedback: c.querySelector('.feedback').hidden ? '' : c.querySelector('.feedback').textContent,
      locked: [...c.querySelectorAll('input')].every(i => i.disabled),
    }))
  );
  equal(review.length, 30, 'the review lists the 30 questions');
  equal(review.filter(r => r.isCorrect === 'yes').length, 22, 'the review marks 22 correct answers');
  equal(review.map(r => r.id).join(), s1.ids.join(), 'the review follows the order of the exam');
  for (const r of review) {
    const q = question(r.id);
    const chosen = s1.chosenById[r.id];
    check(Number(r.correctOption) === q.correctOption, `the review highlights the correct option (${r.id})`);
    check(
      r.feedback.includes(q.explanation) && r.feedback.includes(`Base legal: ${q.legalBasis}`),
      `the review brings the explanation and the legal basis (${r.id})`
    );
    check(r.locked, `options locked in the review (${r.id})`);
    if (chosen === undefined)
      check(r.feedback.includes('Você deixou em branco') && r.wrong === null, `blank indicated (${r.id})`);
    else if (chosen === q.correctOption)
      check(r.feedback.includes('Você acertou') && r.wrong === null, `correct answer indicated (${r.id})`);
    else
      check(
        r.feedback.includes('Você errou') && Number(r.wrong) === chosen,
        `miss indicated with the ticked option (${r.id})`
      );
  }
  await page.click('#missed-filter');
  equal((await page.$$('#review-list .question')).length, 8, 'the filter "só as que errei" shows 8');
  let e = await state();
  equal(e.mockExams.length, 1, 'mock exam stored in the history');
  equal(e.mockExams[0].correct, 22, 'the history stores the score');
  equal(Object.keys(e.missed).length, 8, '8 questions went to the missed questions');
  equal(Object.keys(e.questions).length, 30, 'statistics of the 30 questions recorded');
  equal(
    await page.evaluate(() => localStorage.getItem('cnm:mock-exam')),
    null,
    'the mock exam in progress is cleared on finishing'
  );

  step('Failed mock exam: 19 correct');
  await takeMockExam(19, 11);
  await page.click('#next');
  await page.waitForSelector('#confirm-finish:not([hidden])');
  check((await text('#confirm-finish')).includes('respondeu todas'), 'confirmation without blank questions');
  await page.click('#confirm-finish-button');
  await page.waitForSelector('#result');
  equal(await text('#result-correct'), '19', 'score of the second mock exam');
  equal(await text('#result-badge'), 'Reprovado', 'failed with 19 (the minimum is 20)');

  step('Mock exam in progress: reload, resume, double time and end of the time');
  await goTo('/simulado/');
  await page.click('#double-time');
  await page.click('#start-mock-exam');
  await page.waitForSelector('.question[data-id]');
  check(
    /^(2:00:00|1:59:5\d)$/.test(await text('.clock')),
    `double time starts at 120 minutes (got ${await text('.clock')})`
  );
  const firstId = await page.$eval('.question', el => el.dataset.id);
  await page.click(`.question .option[data-original="${question(firstId).correctOption}"]`);
  await page.click('#next');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#resume-mock-exam');
  await page.click('#resume-mock-exam');
  await page.waitForSelector('.question[data-id]');
  check(
    /Questão 2 de 30 · 1 respondidas/.test(await text('.exam-bar')),
    'after reloading, it continues at question 2 with 1 answered'
  );
  await page.click('#previous');
  equal(
    await page.$eval('.question input:checked', i => Number(i.value)),
    question(firstId).correctOption,
    'the ticked answer is restored'
  );
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('cnm:mock-exam'));
    s.endsAt = Date.now() + 2500;
    localStorage.setItem('cnm:mock-exam', JSON.stringify(s));
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('#resume-mock-exam');
  await page.waitForSelector('#result', { timeout: 10000 });
  check((await text('#result')).includes('O tempo acabou'), 'the mock exam ends by itself when the time is up');
  equal(await text('#result-correct'), '1', 'score of the mock exam ended by time');
  e = await state();
  equal(e.mockExams.length, 3, 'three mock exams in the history');

  // ------------------------------------------------------------ Missed questions
  step('Missed questions');
  const totalMissed = Object.keys(e.missed).length;
  await goTo('/minhas-erradas/');
  await page.waitForSelector('#missed-total');
  equal(Number(await text('#missed-total')), totalMissed, 'total of the list of missed questions');
  // Whoever missed a question in one mock exam and got the same one right in the next already has a streak of 1,
  // with the review only tomorrow: that is why "to review now" can be lower than the total.
  const dueNow = Object.values(e.missed).filter(item => item.dueAt <= Date.now()).length;
  equal(Number(await text('#missed-due')), dueNow, 'count of what is available to review now');
  check(dueNow > 0 && dueNow <= totalMissed, 'there are missed questions to review now');
  await page.click('#review-missed');
  await page.waitForSelector('.question[data-id]');
  const missedId1 = await page.$eval('.question', el => el.dataset.id);
  check(await page.$eval('[data-action="confirm"]', b => b.disabled), 'confirm stays disabled until a choice is made');
  await page.click(`.question .option[data-original="${question(missedId1).correctOption}"]`);
  await page.click('[data-action="confirm"]');
  check((await text('.verdict')).includes('Você acertou'), 'correct answer in the review');
  check((await text('#app-missed')).includes('Acertos seguidos: 1 de 3'), 'counts 1 of 3 correct answers in a row');
  e = await state();
  equal(e.missed[missedId1].streak, 1, 'streak saved');
  check(e.missed[missedId1].dueAt > Date.now() + 23 * 3600 * 1000, 'the next review is set for the next day');
  await page.click('[data-action="next"]');
  await page.waitForFunction(previous => document.querySelector('.question')?.dataset.id !== previous, {}, missedId1);
  const missedId2 = await page.$eval('.question', el => el.dataset.id);
  await page.click(`.question .option[data-original="${(question(missedId2).correctOption + 2) % 4}"]`);
  await page.click('[data-action="confirm"]');
  check((await text('.verdict')).includes('Você errou'), 'miss in the review');
  check((await text('#app-missed')).includes('voltou para zero'), 'a miss resets the streak');
  // Three correct answers in a row take the question off the list (simulating the passing days in the storage).
  await page.evaluate(id => {
    const s = JSON.parse(localStorage.getItem('cnm:state'));
    s.missed = { [id]: { streak: 2, dueAt: Date.now() - 1000, misses: 1 } };
    localStorage.setItem('cnm:state', JSON.stringify(s));
  }, missedId1);
  await goTo('/minhas-erradas/');
  await page.click('#review-missed');
  await page.waitForSelector('.question[data-id]');
  await page.click(`.question .option[data-original="${question(missedId1).correctOption}"]`);
  await page.click('[data-action="confirm"]');
  check(
    (await text('#app-missed')).includes('saiu da sua lista'),
    'the third correct answer in a row takes the question off the list'
  );
  await page.click('[data-action="next"]');
  await page.waitForSelector('#missed-end');
  await goTo('/minhas-erradas/');
  check(await exists('#missed-empty'), 'an empty list shows guidance');

  // ------------------------------------------------------------ Practice
  step('Practice by subject');
  await goTo('/treino/?m=sinalizacao&n=3');
  await page.waitForSelector('.question[data-id]');
  for (let i = 0; i < 3; i++) {
    const id = await page.$eval('.question', el => el.dataset.id);
    equal(question(id).module, 'sinalizacao', 'practice brings only the requested subject');
    const q = question(id);
    await page.click(`.question .option[data-original="${i === 0 ? (q.correctOption + 1) % 4 : q.correctOption}"]`);
    await page.click('[data-action="confirm"]');
    check(
      (await text('.verdict')).includes(i === 0 ? 'Você errou' : 'Você acertou'),
      `graded at once (question ${i + 1})`
    );
    check((await text('.feedback')).includes(q.explanation), 'the explanation appears after answering');
    await page.click('[data-action="next"]');
    if (i < 2)
      await page.waitForFunction(previous => document.querySelector('.question')?.dataset.id !== previous, {}, id);
  }
  await page.waitForSelector('#practice-summary');
  check((await text('#practice-summary')).includes('2 de 3 acertos'), 'summary of the practice');
  await goTo('/treino/');
  await page.waitForSelector('button.card');
  equal((await page.$$('button.card')).length, bank.modules.length + 1, 'the choice screen lists the subjects');
  await page.click('button.card[data-module="primeiros-socorros"]');
  await page.waitForSelector('.question[data-id]');
  equal(
    question(await page.$eval('.question', el => el.dataset.id)).module,
    'primeiros-socorros',
    'subject chosen on screen'
  );

  // ------------------------------------------------------------ Daily question
  step('Daily question');
  await goTo('/questao-do-dia/');
  await page.waitForSelector('.question[data-id]');
  const dailyId = await page.$eval('.question', el => el.dataset.id);
  await page.click(`.question .option[data-original="${question(dailyId).correctOption}"]`);
  await page.click('[data-action="confirm"]');
  check((await text('.verdict')).includes('Você acertou'), 'daily question graded');
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.question[data-revealed="yes"]');
  equal(await page.$eval('.question', el => el.dataset.id), dailyId, 'same question when reloading on the same day');
  check(
    (await text('#app-daily-question')).includes('já respondeu a questão de hoje'),
    'does not allow answering twice on the same day'
  );

  // ------------------------------------------------------------ Question page
  step('Page of a question');
  const signQuestion = bank.questions.find(q => q.sign);
  await goTo(`/questoes/${signQuestion.id}/`);
  await page.waitForSelector('#interactive-question .question');
  equal(await text('h1'), signQuestion.statement, 'the title of the page is the statement');
  check(await exists('#interactive-question img'), 'a question with a sign shows the image');
  const width = await page.$eval('#interactive-question img', i => i.naturalWidth);
  check(width > 0, 'image of the sign loaded');
  await page.click(`#interactive-question .option[data-original="${signQuestion.correctOption}"]`);
  await page.click('[data-action="confirm"]');
  check((await text('.verdict')).includes('Você acertou'), 'question of the page graded');
  await page.setJavaScriptEnabled(false);
  await goTo(`/questoes/${signQuestion.id}/`);
  equal((await page.$$('.static-options li')).length, 4, 'without JavaScript, the page shows the 4 options');
  check(
    (await text('.answer')).includes(signQuestion.explanation),
    'without JavaScript, the explanation is in the HTML'
  );
  await page.setJavaScriptEnabled(true);

  // ------------------------------------------------------------ Signs quiz
  step('Signs quiz');
  await goTo('/placas/quiz/');
  await page.click('#start-quiz');
  for (let i = 0; i < 10; i++) {
    await page.waitForFunction(
      n => document.querySelector('.question-meta')?.textContent.startsWith(`Placa ${n} de`),
      {},
      i + 1
    );
    const code = await page.$eval('.question', el => el.dataset.code);
    equal((await page.$$('.quiz-options button')).length, 4, 'the quiz shows 4 options');
    const loaded = await page
      .waitForFunction(
        () => {
          const img = document.querySelector('.quiz-sign img');
          return img && img.complete && img.naturalWidth > 0;
        },
        { timeout: 5000 }
      )
      .then(
        () => true,
        () => false
      );
    check(loaded, `image of the sign ${code} loaded`);
    const choice =
      i === 0
        ? await page.$$eval('.quiz-options button', (bs, c) => bs.find(b => b.dataset.code !== c).dataset.code, code)
        : code;
    await page.click(`.quiz-options button[data-code="${choice}"]`);
    check((await text('.verdict')).includes(i === 0 ? 'Você errou' : 'Você acertou'), `the quiz grades sign ${i + 1}`);
    await page.click('#quiz-next');
  }
  await page.waitForSelector('#quiz-end');
  equal(await text('#quiz-correct'), '9', 'quiz score');
  e = await state();
  equal(`${e.signs.correct}/${e.signs.answered}`, '9/10', 'quiz score saved');

  // ------------------------------------------------------------ Signs and tables
  step('Signs catalog');
  await goTo('/placas/');
  const images = await page.$$eval('.signs-grid img', is => is.map(i => i.getAttribute('src')));
  equal(images.length, bank.signs.length, 'the catalog shows all the signs');
  const broken = [];
  for (const src of images) {
    const r = await fetch(`http://localhost:${PORT}${src}`);
    const body = await r.text();
    if (!r.ok || !body.includes('<svg')) broken.push(src);
  }
  equal(broken.length, 0, `all the sign images exist and are SVG (${broken.join(', ')})`);
  // The file existing is not enough: the browser must be able to draw each one.
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.signs-grid img')].map(img => {
        img.loading = 'eager';
        return img.decode().catch(() => {});
      })
    )
  );
  const notDrawn = await page.$$eval('.signs-grid img', is =>
    is.filter(i => !(i.complete && i.naturalWidth > 0)).map(i => i.getAttribute('src').split('/').pop())
  );
  equal(notDrawn.length, 0, `the browser draws every sign in the catalog (${notDrawn.join(', ')})`);

  // ------------------------------------------------------------ Progress
  step('Progress');
  await goTo('/progresso/');
  await page.waitForSelector('#readiness');
  equal(await text('#mock-exam-count'), '3', 'progress counts the mock exams');
  equal(
    await page.$eval('#readiness', el => el.dataset.level),
    'red',
    'red indicator with an average of 14 in the last 3 (22, 19 and 1)'
  );
  equal((await page.$$('#mock-exams-table tbody tr')).length, 3, 'the history lists the 3 mock exams');
  const readinessText = await text('#readiness');
  check(
    !readinessText.includes('http') && !readinessText.includes('[object'),
    'readiness indicator without leaked technical text'
  );
  if (readinessText.includes('Assuntos para reforçar'))
    check(
      (await page.$$('#readiness a[href*="/treino/?m="]')).length > 0,
      'the subjects to reinforce become practice links'
    );
  equal((await page.$$('.bars li')).length, bank.modules.length, 'one bar per subject');
  await goTo('/');
  check(
    await page.$eval('#resume', el => !el.hidden && el.textContent.includes('Último simulado')),
    'home shows "continue de onde parou"'
  );
  await goTo('/progresso/');
  await page.click('#erase-data');
  await page.click('#confirm-erase');
  await page.waitForSelector('#progress-empty');
  equal(
    await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    0,
    'erasing my data clears the storage'
  );

  // ------------------------------------------------------------ Print
  step('Printable mock exam');
  const printedIds = async n => {
    await goTo(`/simulado-para-imprimir/?n=${n}`);
    await page.waitForSelector('#sheet');
    return page.$$eval('.printed-question', qs =>
      qs.map(q => q.dataset.id + ':' + [...q.querySelectorAll('ol li')].map(li => li.textContent).join('|'))
    );
  };
  const print7 = await printedIds(7);
  equal(print7.length, 30, 'the printed sheet has 30 questions');
  equal((await page.$$('#printed-answer-key ol li')).length, 30, 'the commented answer key has 30 items');
  const answerKeyOk = await page.$$eval('#printed-answer-key ol li', lis =>
    lis.every(li => li.textContent.includes('Base legal:'))
  );
  check(answerKeyOk, 'the answer key brings the legal basis of each question');
  const print8 = await printedIds(8);
  const print7Again = await printedIds(7);
  equal(print7Again.join('#'), print7.join('#'), 'the same number generates the same exam');
  check(print8.join('#') !== print7.join('#'), 'different numbers generate different exams');
  // The printed answer key matches the bank: the letter shown corresponds to the correct option.
  const letters = await page.$$eval('#printed-answer-key ol li strong', ss => ss.map(s => s.textContent.trim()));
  const sheetIds = print7Again.map(x => x.split(':')[0]);
  check(
    letters.every((t, i) => t.slice(3) === question(sheetIds[i]).options[question(sheetIds[i]).correctOption]),
    'the printed answer key points to the correct option'
  );
  const optionsOnSheet = print7Again.map(x => x.slice(x.indexOf(':') + 1).split('|'));
  check(
    letters.every((t, i) => optionsOnSheet[i]['ABCD'.indexOf(t[0])] === t.slice(3)),
    'the letter in the answer key matches the printed position'
  );
  await page.emulateMediaType('print');
  equal(await page.$eval('.header', el => getComputedStyle(el).display), 'none', 'the menu disappears in print');
  equal(await page.$eval('.footer', el => getComputedStyle(el).display), 'none', 'the footer disappears in print');
  equal(
    await page.$eval('#print', el => getComputedStyle(el.closest('.no-print')).display),
    'none',
    'the buttons disappear in print'
  );
  await page.emulateMediaType('screen');

  // ------------------------------------------------------------ Malicious input
  step('Malicious input in the URL and in the storage');
  const payload = '<img src=x onerror="window.__xss=1">';
  const checkNoInjection = async description => {
    const r = await page.evaluate(() => ({
      xss: window.__xss === 1,
      injected: document.querySelectorAll('img[src="x"], script:not([src]):not([type]), [onerror], [onclick], [onload]')
        .length,
      polluted: {}.polluted,
    }));
    check(
      !r.xss && r.injected === 0 && r.polluted === undefined,
      `${description} (xss=${r.xss}, injected=${r.injected})`
    );
  };
  await goTo(
    `/treino/?m=${encodeURIComponent(payload)}&t=${encodeURIComponent('"><script>window.__xss=1</script>')}&n=${encodeURIComponent('1;alert(1)')}`
  );
  await page.waitForSelector('button.card');
  await checkNoInjection('practice with a malicious subject in the URL falls back to the choice screen');
  await goTo(`/treino/?m=sinalizacao&t=${encodeURIComponent(payload)}&n=${encodeURIComponent('-5<script>')}`);
  await page.waitForSelector('.question[data-id]');
  await checkNoInjection('practice ignores a malicious topic and quantity');
  check(
    (await text('.question-meta')).includes('de 10'),
    'an invalid quantity goes back to the default of 10 questions'
  );
  await goTo(`/simulado-para-imprimir/?n=${encodeURIComponent(payload)}`);
  await page.waitForSelector('#sheet');
  await checkNoInjection('the printable mock exam ignores a malicious number');
  check(
    /^[1-9]\d{0,3}$/.test(await page.$eval('#sheet', f => f.dataset.number)),
    'the number of the printed mock exam is always an integer from 1 to 9999'
  );
  check(/\?n=\d{1,4}$/.test(page.url()), 'the address is corrected to a valid number');
  await goTo(`/questoes/${signQuestion.id}/?x=${encodeURIComponent(payload)}#${encodeURIComponent(payload)}`);
  await checkNoInjection('the question page ignores unknown parameters and anchors');
  await goTo(
    `/?next=${encodeURIComponent('https://evil.example/')}&url=${encodeURIComponent('//evil.example')}&redirect=${encodeURIComponent('javascript:alert(1)')}`
  );
  await new Promise(ok => setTimeout(ok, 300));
  check(page.url().startsWith(`${BASE_URL}/?next=`), 'no URL parameter redirects the page');
  // Tampered storage: keys with HTML, __proto__, wrong types and broken JSON.
  await page.evaluate(p => {
    const state = {
      v: 2,
      questions: {
        [p]: { answered: 1, correct: 1, lastAt: 1 },
        'sin-001': { answered: 2, correct: 1, lastAt: Date.now() },
      },
      missed: {
        [p]: { streak: 0, dueAt: 0, misses: 1 },
        'sin-001': { streak: 0, dueAt: 0, misses: 1 },
        'zzz-999': { streak: 0, dueAt: 0, misses: 1 },
      },
      mockExams: [
        { at: p, correct: p, total: 30, passed: true, seconds: p, byModule: { [p]: { correct: 1, total: 1 } } },
        { at: Date.now(), correct: 21, total: 30, passed: true, seconds: 100, byModule: {} },
        p,
      ],
      signs: { answered: p, correct: p },
    };
    localStorage.setItem('cnm:state', JSON.stringify(state).replace('{"v":2,', '{"v":2,"__proto__":{"polluted":1},'));
    localStorage.setItem(
      'cnm:mock-exam',
      JSON.stringify({
        ids: [p, '__proto__'],
        orders: { [p]: [p] },
        answers: { [p]: p },
        endsAt: Date.now() + 1e6,
        limitSeconds: 3600,
        current: p,
      })
    );
    localStorage.setItem('cnm:daily-question', JSON.stringify({ date: p, id: p, chosen: p }));
    localStorage.setItem('cnm:consent', JSON.stringify({ v: 2, ads: true, ga: true, at: Date.now() }));
  }, payload);
  for (const path of [
    '/',
    '/progresso/',
    '/minhas-erradas/',
    '/simulado/',
    '/questao-do-dia/',
    '/treino/',
    '/placas/quiz/',
    '/privacidade/',
  ]) {
    await goTo(path);
    await checkNoInjection(`${path} with tampered storage`);
  }
  await goTo('/progresso/');
  await page.waitForSelector('#readiness');
  equal(await text('#mock-exam-count'), '2', 'progress only counts the mock exam records with a valid format');
  check(!(await text('#conteudo')).includes('<img'), 'no tampered text appears in the progress');
  await goTo('/minhas-erradas/');
  equal(Number(await text('#missed-total')), 1, 'missed questions only lists ids that exist in the bank');
  await goTo('/simulado/');
  await page.waitForSelector('#start-mock-exam');
  check(!(await exists('#resume-mock-exam')), 'a tampered mock exam in progress is discarded');
  equal(await page.evaluate(() => localStorage.getItem('cnm:mock-exam')), null, 'and removed from the storage');
  await page.evaluate(() => {
    for (const key of ['cnm:state', 'cnm:mock-exam', 'cnm:daily-question', 'cnm:consent'])
      localStorage.setItem(key, '{this is not json');
  });
  for (const path of ['/', '/progresso/', '/simulado/', '/questao-do-dia/']) {
    await goTo(path);
    await checkNoInjection(`${path} with broken JSON in the storage`);
  }
  await page.waitForSelector('.question[data-id]');

  step('Erase my data from this device (privacy policy)');
  await page.evaluate(() => {
    localStorage.setItem(
      'cnm:state',
      JSON.stringify({
        v: 2,
        questions: { 'sin-001': { answered: 1, correct: 1, lastAt: 1 } },
        missed: {},
        mockExams: [],
        signs: { answered: 0, correct: 0 },
      })
    );
    localStorage.setItem('other-site:key', 'not from this site');
  });
  await goTo('/privacidade/');
  check(
    (await text('h1')) === 'Política de privacidade' && (await exists('#preferencias')),
    'privacy policy with the preferences section'
  );
  await page.click('[data-erase-data]');
  equal(
    await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    4,
    'the first click only asks for confirmation'
  );
  await page.click('[data-erase-data]');
  equal(
    await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    0,
    'the second click erases everything that belongs to the site'
  );
  equal(
    await page.evaluate(() => localStorage.getItem('other-site:key')),
    'not from this site',
    'keys of other sites on the same domain are not touched'
  );
  check((await text('#erase-notice')).includes('foi apagado'), 'the page confirms that it erased');
  await page.evaluate(() => localStorage.clear());

  // ------------------------------------------------------------ Old data
  step('Data saved by the old version of the site');
  await page.evaluate(
    ids => {
      const now = Date.now();
      localStorage.setItem(
        'cnm:v1',
        JSON.stringify({
          v: 1,
          q: { [ids[0]]: { r: 2, a: 1, u: now - 1000 } },
          erradas: { [ids[0]]: { s: 2, d: now - 1000, e: 1 } },
          simulados: [{ t: now - 1000, acertos: 21, total: 30, aprovado: true, seg: 900, porModulo: {} }],
          placas: { r: 10, a: 9 },
        })
      );
      localStorage.setItem(
        'cnm:simulado',
        JSON.stringify({
          ids,
          ordens: { [ids[0]]: [3, 2, 1, 0] },
          respostas: { [ids[0]]: 2 },
          inicio: now - 60000,
          fim: now + 3540000,
          limite: 3600,
          atual: 0,
        })
      );
    },
    bank.questions.slice(0, 3).map(q => q.id)
  );
  await goTo('/progresso/');
  await page.waitForSelector('#readiness');
  equal(await text('#mock-exam-count'), '1', 'the history of the old version appears in the progress');
  equal(
    await page.evaluate(() => Object.keys(localStorage).sort().join()),
    'cnm:mock-exam,cnm:state',
    'the old keys became the new ones'
  );
  await goTo('/minhas-erradas/');
  equal(await text('#missed-due'), '1', 'the missed question of the old version is still due');
  await goTo('/simulado/');
  await page.click('#resume-mock-exam');
  await page.waitForSelector('.question[data-id]');
  equal(
    await page.$$eval('.question .option', ls => ls.map(l => l.dataset.original).join()),
    '3,2,1,0',
    'the mock exam of the old version keeps the order of the options'
  );
  equal(await page.$eval('.question input:checked', i => i.value), '2', 'and the answer that was ticked');
  await page.evaluate(() => localStorage.clear());

  // ------------------------------------------------------------ Responsive, dark theme and monetization off
  step('Responsive at 320 px and 390 px, dark theme');
  const checkNoSideScroll = async (path, width) => {
    await page.setViewport({ width, height: 700, isMobile: true });
    await goTo(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    check(overflow <= 0, `${path} at ${width}px without side scrolling (overflow of ${overflow}px)`);
  };
  const sampleGuide = '/guias/como-e-a-prova-teorica/';
  for (const path of [
    '/',
    '/simulado/',
    '/treino/',
    '/placas/',
    '/placas/r-1/',
    '/tabelas/infracoes-e-pontos/',
    '/tabelas/limites-de-velocidade/',
    sampleGuide,
    '/detran/',
    '/detran/sp/',
    `/questoes/${signQuestion.id}/`,
    '/progresso/',
    '/simulado-para-imprimir/?n=3',
    '/privacidade/',
  ]) {
    await checkNoSideScroll(path, 320);
  }
  await checkNoSideScroll('/', 390);
  await goTo('/simulado/');
  await page.click('#start-mock-exam');
  await page.waitForSelector('.question[data-id]');
  check(
    (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0,
    'the mock exam in progress fits in 320px'
  );
  await page.evaluate(() => localStorage.clear());
  await page.setViewport({ width: 1100, height: 900 });
  await page.emulateMediaFeatures([...MEDIA, { name: 'prefers-color-scheme', value: 'light' }]);
  await goTo('/');
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMediaFeatures([...MEDIA, { name: 'prefers-color-scheme', value: 'dark' }]);
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(light !== dark, `the dark theme changes the background (${light} x ${dark})`);
  await page.emulateMediaFeatures([...MEDIA, { name: 'prefers-color-scheme', value: 'light' }]);
  equal((await page.$$('.ad-slot')).length, 0, 'without AdSense configured there is no ad slot');
  check(!(await exists('#consent')), 'without AdSense or GA4 there is no cookie notice');
  const thirdParties = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter(r => !r.name.startsWith(location.origin))
      .map(r => r.name)
  );
  equal(thirdParties.length, 0, 'no resource from another domain is loaded');

  equal(
    consoleErrors.length,
    0,
    `no errors in the console, including Content-Security-Policy ones (${consoleErrors.slice(0, 3).join(' | ')})`
  );
  equal(badResponses.length, 0, `no requests with an error (${badResponses.slice(0, 3).join(' | ')})`);
  equal(
    offOrigin.length,
    0,
    `default configuration: no request leaves the site's origin in the whole test (${offOrigin.slice(0, 3).join(' | ')})`
  );
  equal(dialogs.length, 0, `no alert/confirm was opened (${dialogs.join(' | ')})`);
  equal((await page.cookies()).length, 0, 'default configuration: the site stores no cookie');

  // ------------------------------------------------------------ Consent (site generated with test AdSense and GA4)
  step('Consent: version with test AdSense and GA4');
  const testFolder = mkdtempSync(join(tmpdir(), 'cnm-consent-'));
  writeFileSync(
    join(testFolder, 'config.json'),
    JSON.stringify({
      ...config,
      adsenseClient: 'ca-pub-0000000000000000',
      ga4Id: 'G-TESTE12345',
      contactEmail: 'contato@exemplo.com.br',
    })
  );
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'build.mjs')], {
    env: { ...process.env, CNM_CONFIG: join(testFolder, 'config.json'), CNM_DIST: join(testFolder, 'dist') },
    stdio: 'pipe',
  });
  await close(server);
  server = createSiteServer({ dist: join(testFolder, 'dist') });
  await listen(server);
  simulateGoogle = true;
  const resetRequests = () => {
    googleRequests.length = 0;
  };
  const dataLayers = () =>
    page.evaluate(() =>
      window.dataLayer
        ? Array.from(window.dataLayer).map(a => Array.from(a).map(x => (x instanceof Date ? 'date' : x)))
        : null
    );
  const storedChoice = () => page.evaluate(() => JSON.parse(localStorage.getItem('cnm:consent') || 'null'));
  const noticeVisible = () => page.$eval('#consent', c => !c.hidden);
  const DENIED = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  };
  const adsRequests = () => googleRequests.filter(u => u.includes('pagead2.googlesyndication.com')).length;
  const gaRequests = () => googleRequests.filter(u => u.includes('googletagmanager.com')).length;

  await goTo('/');
  check(await noticeVisible(), 'first visit: the privacy notice appears');
  equal(googleRequests.length, 0, 'before the choice, no request to Google');
  equal(await dataLayers(), null, 'before the choice, not even the dataLayer exists');
  equal((await page.cookies()).length, 0, 'before the choice, no cookie');
  equal(
    await page.$$eval('#consent input[type=checkbox]', cs => cs.filter(c => c.checked).length),
    0,
    'no pre-ticked box'
  );
  equal(
    await page.$$eval('.ad-slot', vs => vs.filter(v => v.getBoundingClientRect().height > 0).length),
    0,
    'without consent, the ad slot takes no space'
  );
  const buttons = await page.$$eval('#consent [data-consent="all"], #consent [data-consent="none"]', bs =>
    bs.map(b => ({
      className: b.className,
      height: Math.round(b.getBoundingClientRect().height),
      fontSize: getComputedStyle(b).fontSize,
      background: getComputedStyle(b).backgroundColor,
    }))
  );
  check(
    buttons.length === 2 &&
      buttons[0].className === buttons[1].className &&
      buttons[0].height === buttons[1].height &&
      buttons[0].background === buttons[1].background,
    'accepting and refusing have the same visual prominence'
  );
  await goTo('/simulado/');
  check(
    (await noticeVisible()) && googleRequests.length === 0,
    'browsing without choosing loads nothing and the notice stays'
  );
  await page.click('#start-mock-exam');
  await page.waitForSelector('.question[data-id]');
  check(googleRequests.length === 0, 'using the site without answering the notice loads nothing');
  await page.evaluate(() => localStorage.removeItem('cnm:mock-exam'));

  await page.click('[data-consent="none"]');
  check(!(await noticeVisible()), 'refusing closes the notice with one click');
  let choice = await storedChoice();
  check(choice && choice.ads === false && choice.ga === false, 'the refusal is stored only in the browser');
  await goTo('/');
  check(
    !(await noticeVisible()) && googleRequests.length === 0 && (await dataLayers()) === null,
    'after refusing: no notice, no request to Google, no dataLayer'
  );
  equal((await page.cookies()).length, 0, 'after refusing, no cookie');

  await goTo('/privacidade/');
  check((await text('#preferences-status')).includes('Anúncios: recusado'), 'the policy shows the current choice');
  await page.click('[data-open-preferences]');
  check(await page.$eval('#consent-options', o => !o.hidden), 'the preferences open with separate options');
  equal(
    await page.$$eval('#consent input[type=checkbox]', cs => cs.filter(c => c.checked).length),
    0,
    'after refusing, the boxes are still unticked'
  );
  resetRequests();
  await page.click('#consent-ads');
  await page.click('[data-consent="save"]');
  await page.waitForFunction(() => document.querySelector('.ad-slot.active'));
  await new Promise(ok => setTimeout(ok, 300));
  check(
    adsRequests() === 1 && gaRequests() === 0,
    `accepting only ads loads only AdSense (ads=${adsRequests()}, ga=${gaRequests()})`
  );
  let dl = await dataLayers();
  equal(
    JSON.stringify(dl[0]),
    JSON.stringify(['consent', 'default', DENIED]),
    'Consent Mode v2: the first command is the default with everything denied'
  );
  equal(
    JSON.stringify(dl[1]),
    JSON.stringify([
      'consent',
      'update',
      { ...DENIED, ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' },
    ]),
    'then, the update with only what was accepted'
  );
  resetRequests();
  await goTo('/');
  check(adsRequests() === 1 && gaRequests() === 0, 'on the next visit the choice is remembered: only AdSense');
  check(
    (await page.$eval('.ad-slot.active .ad-label', r => r.textContent)) === 'Publicidade',
    'the ad appears identified as advertising'
  );

  await goTo('/privacidade/');
  await page.click('[data-open-preferences]');
  equal(await page.$eval('#consent-ads', c => c.checked), true, 'the preferences show what the person accepted');
  resetRequests();
  await page.click('#consent-ga');
  await page.click('[data-consent="save"]');
  await new Promise(ok => setTimeout(ok, 400));
  check(gaRequests() === 1, 'accepting analytics loads GA4');
  dl = await dataLayers();
  check(
    dl.some(a => a[0] === 'consent' && a[1] === 'update' && a[2].analytics_storage === 'granted') &&
      dl.some(a => a[0] === 'config' && a[1] === 'G-TESTE12345'),
    'GA4 is configured only after the consent'
  );

  // Revoking: erases the third-party cookies stored on the site and reloads without the scripts.
  await page.evaluate(() => {
    document.cookie = '_ga=GA1.1.test; path=/';
    document.cookie = '__gads=ID=test; path=/';
    document.cookie = 'other=stays; path=/';
  });
  await page.click('[data-open-preferences]');
  await page.click('#consent-ads');
  await page.click('#consent-ga');
  resetRequests();
  await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('[data-consent="save"]')]);
  choice = await storedChoice();
  check(choice.ads === false && choice.ga === false, 'revoking stores the refusal');
  check(
    googleRequests.length === 0 && (await dataLayers()) === null,
    'after revoking, the page reloads without anything from Google'
  );
  const cookies = (await page.cookies()).map(ck => ck.name);
  check(
    !cookies.includes('_ga') && !cookies.includes('__gads') && cookies.includes('other'),
    `revoking erases the ads and analytics cookies (left: ${cookies.join(', ')})`
  );
  await page.deleteCookie({ name: 'other', url: `${BASE_URL}/` });

  await page.click('[data-open-preferences]');
  resetRequests();
  await page.click('[data-consent="all"]');
  await new Promise(ok => setTimeout(ok, 400));
  check(adsRequests() === 1 && gaRequests() === 1, 'accepting all loads both services');
  // Expired (more than 12 months) or tampered choice: asks again and loads nothing.
  for (const [description, value] of [
    ['expired', { v: 2, ads: true, ga: true, at: Date.now() - 400 * 86400000 }],
    ['tampered', { v: 2, ads: 'true', ga: 1, at: Date.now() }],
    ['in an unknown format', 'yes'],
  ]) {
    await page.evaluate(v => localStorage.setItem('cnm:consent', JSON.stringify(v)), value);
    resetRequests();
    await goTo('/');
    check(
      (await noticeVisible()) && googleRequests.length === 0,
      `${description} choice: asks again and loads nothing`
    );
  }
  await page.click('[data-consent="all"]');
  await goTo('/privacidade/');
  await page.click('[data-erase-data]');
  await page.click('[data-erase-data]');
  equal(await storedChoice(), null, 'erasing my data also erases the privacy choice');
  resetRequests();
  await goTo('/');
  check(
    (await noticeVisible()) && googleRequests.length === 0,
    'after erasing, the site goes back to the initial state: asks and loads nothing'
  );
  equal(
    offOrigin.length,
    0,
    `with AdSense and GA4, only the two expected Google addresses were requested (${offOrigin.slice(0, 3).join(' | ')})`
  );
  equal(
    consoleErrors.length,
    0,
    `version with ads: no errors in the console nor CSP blocking (${consoleErrors.slice(0, 3).join(' | ')})`
  );
} catch (error) {
  failures.push(`exception: ${error.message}`);
  console.error(error);
} finally {
  await browser.close();
  await close(server);
}

console.log(`\nE2E: ${checks} checks, ${failures.length} failure(s).`);
if (failures.length) {
  for (const f of failures) console.error(`FAILED ${f}`);
  process.exit(1);
}
