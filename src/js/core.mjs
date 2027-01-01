// Core logic of Carteira na Mão.
// Pure functions, used in the browser and in the tests (node --test).
// Nothing here touches the DOM or localStorage.

export const STATE_VERSION = 2;
/** Correct answers in a row for a question to leave "Minhas erradas" (missed questions). */
export const STREAK_TO_MASTER = 3;
/** Wait, in days, before the next review, according to the streak so far. */
export const INTERVAL_DAYS = [0, 1, 3];
export const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_HISTORY = 60;
/** Format of the question ids ("sin-001"). */
export const QUESTION_ID = /^[a-z]{3}-\d{3,5}$/;

/** 32-bit FNV-1a hash of a text. */
export function hashText(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic pseudorandom generator (mulberry32). Accepts a number or a text as seed. */
export function createRng(seed) {
  let a = typeof seed === 'number' ? seed >>> 0 : hashText(seed);
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates. Returns a shuffled copy. */
export function shuffle(list, rng = Math.random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Display order of the options of a question.
 * Returns an array in which each screen position holds the original index of the option.
 */
export function optionOrder(question, rng = Math.random) {
  return shuffle(
    question.options.map((_, i) => i),
    rng
  );
}

/**
 * Draws a mock exam balanced by module.
 * distribution: { module: quantity }. If a module does not have enough questions,
 * what is missing is completed with questions from the other modules, without repetition.
 */
export function drawMockExam(questions, distribution, rng = Math.random) {
  const total = Object.values(distribution).reduce((s, n) => s + n, 0);
  const chosen = [];
  const used = new Set();
  for (const [module, quantity] of Object.entries(distribution)) {
    const inModule = shuffle(
      questions.filter(q => q.module === module),
      rng
    );
    for (const q of inModule.slice(0, quantity)) {
      chosen.push(q);
      used.add(q.id);
    }
  }
  if (chosen.length < total) {
    const rest = shuffle(
      questions.filter(q => !used.has(q.id)),
      rng
    );
    for (const q of rest) {
      if (chosen.length >= total) break;
      chosen.push(q);
      used.add(q.id);
    }
  }
  return shuffle(chosen, rng);
}

/**
 * Grades a set of questions.
 * answers: { questionId: ORIGINAL index of the chosen option }. No answer counts as wrong.
 */
export function grade(questions, answers, passingScore) {
  const byModule = {};
  const missed = [];
  const correctIds = [];
  let correct = 0;
  let blank = 0;
  for (const q of questions) {
    const chosen = answers[q.id];
    const hasAnswer = Number.isInteger(chosen);
    const isCorrect = hasAnswer && chosen === q.correctOption;
    if (!byModule[q.module]) byModule[q.module] = { correct: 0, total: 0 };
    byModule[q.module].total++;
    if (!hasAnswer) blank++;
    if (isCorrect) {
      correct++;
      byModule[q.module].correct++;
      correctIds.push(q.id);
    } else {
      missed.push(q.id);
    }
  }
  return {
    correct,
    total: questions.length,
    blank,
    passed: correct >= passingScore,
    passingScore,
    byModule,
    missed,
    correctIds,
  };
}

/** Date (YYYY-MM-DD) in the Brasília time zone, so that the daily question is the same for everyone. */
export function brazilDateISO(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Daily question: deterministic choice by date, without depending on a build. */
export function dailyQuestion(questions, dateISO) {
  if (!questions.length) return null;
  const sorted = questions.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const index = hashText(`questao-do-dia:${dateISO}`) % sorted.length;
  return sorted[index];
}

/** Initial state stored in the browser. */
export function initialState() {
  return { v: STATE_VERSION, questions: {}, missed: {}, mockExams: [], signs: { answered: 0, correct: 0 } };
}

/**
 * Records an answer: updates the statistics of the question and the missed questions box.
 * Wrong: it enters (or goes back to) the box with a streak of zero.
 * Right and in the box: adds one to the streak; with STREAK_TO_MASTER, it leaves the box.
 * Returns a new state (does not change the one received).
 */
export function recordAnswer(state, id, isCorrect, now = Date.now()) {
  if (typeof id !== 'string' || !QUESTION_ID.test(id)) return state;
  const next = { ...state, questions: { ...state.questions }, missed: { ...state.missed } };
  const previous = next.questions[id] || { answered: 0, correct: 0 };
  next.questions[id] = {
    answered: previous.answered + 1,
    correct: previous.correct + (isCorrect ? 1 : 0),
    lastAt: now,
  };
  const item = next.missed[id];
  if (!isCorrect) {
    next.missed[id] = { streak: 0, dueAt: now, misses: (item ? item.misses : 0) + 1 };
  } else if (item) {
    const streak = item.streak + 1;
    if (streak >= STREAK_TO_MASTER) {
      delete next.missed[id];
    } else {
      const days = INTERVAL_DAYS[Math.min(streak, INTERVAL_DAYS.length - 1)];
      next.missed[id] = { streak, dueAt: now + days * DAY_MS, misses: item.misses };
    }
  }
  return next;
}

/** Ids of the missed box that can already be reviewed, from the oldest to the newest. */
export function dueMissed(state, now = Date.now()) {
  return Object.entries(state.missed)
    .filter(([, item]) => item.dueAt <= now)
    .sort((a, b) => a[1].dueAt - b[1].dueAt || (a[0] < b[0] ? -1 : 1))
    .map(([id]) => id);
}

/** Next date (ms) when some missed question becomes available; null if the box is empty. */
export function nextReview(state) {
  const dates = Object.values(state.missed).map(i => i.dueAt);
  return dates.length ? Math.min(...dates) : null;
}

/** Stores the result of a mock exam in the history (keeps the last MAX_HISTORY). */
export function recordMockExam(state, result, seconds, now = Date.now()) {
  const record = {
    at: now,
    correct: result.correct,
    total: result.total,
    passed: result.passed,
    seconds,
    byModule: result.byModule,
  };
  return { ...state, mockExams: [...state.mockExams, record].slice(-MAX_HISTORY) };
}

/** Correct answers by module, adding up everything the person has already answered on the site. */
export function performanceByModule(state, questions) {
  const moduleOf = new Map(questions.map(q => [q.id, q.module]));
  const output = {};
  for (const [id, s] of Object.entries(state.questions)) {
    const module = moduleOf.get(id);
    if (!module) continue;
    if (!output[module]) output[module] = { answered: 0, correct: 0, seen: 0 };
    output[module].answered += s.answered;
    output[module].correct += s.correct;
    output[module].seen += 1;
  }
  return output;
}

/**
 * "Ready for the exam?" based on actual performance. It is neither a forecast nor a promise.
 * - no-data: fewer than 3 complete mock exams.
 * - green: the last 3 mock exams with room to spare (margin of 4 correct answers above the minimum)
 *   and no module with at least 10 answers below 70% correct.
 * - yellow: average of the last 3 mock exams equal to or above the minimum.
 * - red: average of the last 3 below the minimum.
 */
export function readiness(state, questions, exam) {
  const complete = state.mockExams.filter(s => s.total === exam.questionCount);
  const recent = complete.slice(-3);
  const modules = performanceByModule(state, questions);
  const weakModules = Object.entries(modules)
    .filter(([, m]) => m.answered >= 10 && m.correct / m.answered < 0.7)
    .map(([module, m]) => ({ module, rate: m.correct / m.answered }))
    .sort((a, b) => a.rate - b.rate);
  if (recent.length < 3) {
    return { level: 'no-data', remaining: 3 - recent.length, weakModules, average: null, recent };
  }
  const average = recent.reduce((s, x) => s + x.correct, 0) / recent.length;
  const margin = exam.passingScore + 4;
  let level;
  if (recent.every(s => s.correct >= margin) && weakModules.length === 0) level = 'green';
  else if (average >= exam.passingScore) level = 'yellow';
  else level = 'red';
  return { level, remaining: 0, weakModules, average, recent };
}

/** 3725 -> "1:02:05"; 125 -> "2:05". */
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? `${h}:` : '') + `${mm}:${String(r).padStart(2, '0')}`;
}

/** Date in ms -> "31/12/2026". */
export function shortDate(ms) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms));
}

/** Integer percentage, safe against division by zero. */
export function percentage(part, whole) {
  return whole ? Math.round((part / whole) * 100) : 0;
}

/**
 * Assembles the 4 options of a signs quiz question:
 * the right sign and 3 distractors, preferably of the same type.
 */
export function signQuizOptions(sign, all, rng = Math.random) {
  const sameTypeOthers = all.filter(p => p.code !== sign.code && p.type === sign.type && p.name !== sign.name);
  const others = all.filter(p => p.code !== sign.code && p.type !== sign.type && p.name !== sign.name);
  const distractors = [...shuffle(sameTypeOthers, rng), ...shuffle(others, rng)].slice(0, 3);
  return shuffle([sign, ...distractors], rng);
}

/**
 * Order of the questions in practice: first the never answered ones, then those with the worst performance.
 * Among questions in the same situation, the order is drawn.
 */
export function sortForPractice(questions, state, rng = Math.random) {
  const rank = q => {
    const s = state.questions[q.id];
    return s && s.answered ? 1 + s.correct / s.answered : 0;
  };
  return shuffle(questions, rng).sort((a, b) => rank(a) - rank(b));
}

/** Draws the signs of a quiz round (without the illustrative examples). */
export function drawQuizSigns(signs, quantity, rng = Math.random) {
  return shuffle(
    signs.filter(p => !p.example),
    rng
  ).slice(0, quantity);
}
