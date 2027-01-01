// Data from outside (localStorage, URL) is never used without going through these pure functions.
// Everything that does not have the expected format is discarded.
import { STREAK_TO_MASTER, DAY_MS, QUESTION_ID, MAX_HISTORY, STATE_VERSION, initialState } from './core.mjs';

export const CONSENT_VERSION = 2;
export const CONSENT_VALIDITY_DAYS = 365;
const MODULE_ID = /^[a-z0-9]+(?:-[a-z0-9]+){0,7}$/;
const MAX_ITEMS = 5000;
const MAX_COUNT = 1e6;
const MAX_DATE_MS = 8.64e15; // largest date accepted by JavaScript

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Integer within the range; outside it, or not numeric, returns the fallback. */
export function integerBetween(value, min, max, fallback) {
  const n = typeof value === 'string' && /^-?\d{1,9}$/.test(value.trim()) ? Number(value) : value;
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}
const count = v => (typeof v === 'number' ? integerBetween(v, 0, MAX_COUNT, 0) : 0);
const dateMs = v => (Number.isFinite(v) && v >= 0 && v <= MAX_DATE_MS ? Math.floor(v) : 0);
/** Own [key, value] pairs of the object whose keys match the pattern (ignores __proto__ and the like). */
function validEntries(obj, pattern) {
  if (!isObject(obj)) return [];
  return Object.keys(obj)
    .filter(k => pattern.test(k))
    .slice(0, MAX_ITEMS)
    .map(k => [k, obj[k]]);
}

/** Accepts anything read from localStorage and returns a valid state. */
export function normalizeState(raw) {
  const base = initialState();
  if (!isObject(raw) || raw.v !== STATE_VERSION) return base;
  for (const [id, item] of validEntries(raw.questions, QUESTION_ID)) {
    if (!isObject(item)) continue;
    const r = count(item.answered);
    if (r > 0)
      base.questions[id] = { answered: r, correct: Math.min(r, count(item.correct)), lastAt: dateMs(item.lastAt) };
  }
  for (const [id, item] of validEntries(raw.missed, QUESTION_ID)) {
    if (!isObject(item)) continue;
    base.missed[id] = {
      streak: integerBetween(item.streak, 0, STREAK_TO_MASTER - 1, 0),
      dueAt: dateMs(item.dueAt),
      misses: Math.max(1, count(item.misses)),
    };
  }
  if (Array.isArray(raw.mockExams)) {
    for (const s of raw.mockExams.slice(-MAX_HISTORY)) {
      if (!isObject(s)) continue;
      const total = integerBetween(s.total, 1, 200, 0);
      if (!total) continue;
      const byModule = {};
      for (const [m, v] of validEntries(s.byModule, MODULE_ID).slice(0, 40)) {
        if (!isObject(v)) continue;
        const t = integerBetween(v.total, 0, 200, 0);
        byModule[m] = { correct: integerBetween(v.correct, 0, t, 0), total: t };
      }
      base.mockExams.push({
        at: dateMs(s.at),
        correct: integerBetween(s.correct, 0, total, 0),
        total,
        passed: s.passed === true,
        seconds: integerBetween(s.seconds, 0, 86400, 0),
        byModule,
      });
    }
  }
  if (isObject(raw.signs)) {
    const r = count(raw.signs.answered);
    base.signs = { answered: r, correct: Math.min(r, count(raw.signs.correct)) };
  }
  return base;
}

/** Stored order of the options, if it is a permutation of 0 to n - 1; otherwise, the order of the file. */
function storedOrder(order, n) {
  const isPermutation =
    Array.isArray(order) &&
    order.length === n &&
    order.every(x => Number.isInteger(x) && x >= 0 && x < n) &&
    new Set(order).size === n;
  return isPermutation ? order.slice() : Array.from({ length: n }, (_, i) => i);
}

const own = (obj, key) => (isObject(obj) && Object.hasOwn(obj, key) ? obj[key] : null);

/** List of ids without repetition, all from questions that exist in the bank? */
function validIds(ids, optionsById) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || new Set(ids).size !== ids.length) return false;
  return ids.every(id => typeof id === 'string' && QUESTION_ID.test(id) && optionsById.has(id));
}

/**
 * Mock exam in progress read from localStorage. `optionsById` is a Map id -> number of
 * options of the questions that exist in the bank. Returns null if anything does not check out.
 */
export function normalizeMockExam(raw, optionsById, now = Date.now()) {
  if (!isObject(raw) || !validIds(raw.ids, optionsById)) return null;
  const { ids } = raw;
  const limit = integerBetween(raw.limitSeconds, 60, 6 * 3600, 0);
  if (!limit || !Number.isFinite(raw.endsAt) || raw.endsAt <= now || raw.endsAt > now + limit * 1000) return null;
  const orders = {};
  const answers = {};
  for (const id of ids) {
    const n = optionsById.get(id);
    orders[id] = storedOrder(own(raw.orders, id), n);
    const chosen = integerBetween(own(raw.answers, id), 0, n - 1, null);
    if (chosen !== null) answers[id] = chosen;
  }
  const end = Math.floor(raw.endsAt);
  const beginning = end - limit * 1000;
  const startIsValid = Number.isFinite(raw.startedAt) && raw.startedAt <= now && raw.startedAt >= beginning - 1000;
  return {
    ids: ids.slice(),
    orders,
    answers,
    startedAt: startIsValid ? Math.floor(raw.startedAt) : beginning,
    endsAt: end,
    limitSeconds: limit,
    current: integerBetween(raw.current, 0, ids.length - 1, 0),
  };
}

/** Stored answer of the daily question: { date, id, chosen } or null. */
export function normalizeDailyQuestion(raw) {
  if (!isObject(raw) || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null;
  if (typeof raw.id !== 'string' || !QUESTION_ID.test(raw.id)) return null;
  const chosen = integerBetween(raw.chosen, 0, 9, null);
  return chosen === null ? null : { date: raw.date, id: raw.id, chosen };
}

/**
 * Privacy choice stored in the browser. It only counts if each category is exactly
 * true or false: anything else is treated as "has not chosen yet" (nothing is loaded).
 */
export function normalizeConsent(raw, now = Date.now()) {
  if (!isObject(raw) || raw.v !== CONSENT_VERSION || typeof raw.ads !== 'boolean' || typeof raw.ga !== 'boolean')
    return null;
  // The choice is valid for 12 months; after that (or with an impossible date) the site asks again.
  if (!Number.isFinite(raw.at) || raw.at > now + DAY_MS || now - raw.at > CONSENT_VALIDITY_DAYS * DAY_MS) return null;
  return { v: CONSENT_VERSION, ads: raw.ads, ga: raw.ga, at: Math.floor(raw.at) };
}

/** Google Consent Mode v2 signals for a choice (no choice: everything denied). */
export function consentSignals(choice) {
  const ads = choice?.ads === true ? 'granted' : 'denied';
  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: choice?.ga === true ? 'granted' : 'denied',
  };
}

/**
 * Internal address of the site: starts with the basePath, has no scheme, "//", backslash or
 * control character. It is the only kind of address the browser code puts in href and src.
 */
export function isSafeInternalUrl(value, base = '') {
  if (typeof value !== 'string' || value.length > 2000) return false;
  // eslint-disable-next-line no-control-regex -- refusing control characters is the goal
  if (/[\u0000-\u0020\u007f\\]/.test(value)) return false;
  if (!value.startsWith(`${base}/`) || value.startsWith('//')) return false;
  return !value.slice(base.length).startsWith('//');
}

const ALLOWED_ATTRIBUTES = new Set([
  'id',
  'type',
  'name',
  'value',
  'for',
  'role',
  'tabindex',
  'min',
  'max',
  'alt',
  'width',
  'height',
  'scope',
  'title',
  'lang',
  'hidden',
  'disabled',
  'checked',
  'open',
  'href',
  'src',
]);
/** Tells whether the browser code may set this attribute on an element it created. */
export function isSafeAttribute(name, value, base = '') {
  const n = String(name).toLowerCase();
  if (n === 'href' || n === 'src') return isSafeInternalUrl(value, base);
  if (ALLOWED_ATTRIBUTES.has(n)) return true;
  return /^aria-[a-z]+$/.test(n);
}
