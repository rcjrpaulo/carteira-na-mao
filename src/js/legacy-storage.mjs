// Converts, once, the data saved by the Portuguese version of the site (until December 2026) to the
// current keys and field names. Progress, a mock exam in progress, today's answer and the privacy
// choice all live only in the visitor's browser, so nobody else could recover them.
//
// The old key is removed only after the new one is written; anything unreadable is left as it is.
// The converted data is not trusted: the reading code validates it like any other stored data.

const LEGACY_VERSION = 1;
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);

/** Applies `convert` to each object in a map; entries of another kind are dropped. */
function mapEntries(map, convert) {
  if (!isObject(map)) return {};
  return Object.fromEntries(
    Object.entries(map)
      .filter(([, value]) => isObject(value))
      .map(([key, value]) => [key, convert(value)])
  );
}

const score = x => ({ correct: x.acertos, total: x.total });

function convertState(old) {
  if (old.v !== LEGACY_VERSION) return null;
  const signs = isObject(old.placas) ? old.placas : {};
  return {
    v: 2,
    questions: mapEntries(old.q, x => ({ answered: x.r, correct: x.a, lastAt: x.u })),
    missed: mapEntries(old.erradas, x => ({ streak: x.s, dueAt: x.d, misses: x.e })),
    mockExams: (Array.isArray(old.simulados) ? old.simulados : []).filter(isObject).map(x => ({
      at: x.t,
      ...score(x),
      passed: x.aprovado,
      seconds: x.seg,
      byModule: mapEntries(x.porModulo, score),
    })),
    signs: { answered: signs.r, correct: signs.a },
  };
}

const convertMockExam = old => ({
  ids: old.ids,
  orders: old.ordens,
  answers: old.respostas,
  startedAt: old.inicio,
  endsAt: old.fim,
  limitSeconds: old.limite,
  current: old.atual,
});

const convertDailyQuestion = old => ({ date: old.data, id: old.id, chosen: old.marcada });

const convertConsent = old => (old.v === LEGACY_VERSION ? { v: 2, ads: old.ads, ga: old.ga, at: old.em } : null);

const LEGACY_KEYS = [
  ['cnm:v1', 'cnm:state', convertState],
  ['cnm:simulado', 'cnm:mock-exam', convertMockExam],
  ['cnm:qdd', 'cnm:daily-question', convertDailyQuestion],
  ['cnm:consentimento', 'cnm:consent', convertConsent, (converted, current) => converted.at > current?.at],
];

// When both keys exist, a tab still running the old version wrote after the migration. The new key wins,
// except for the privacy choice, where the most recent decision of the person has to be respected.
function migrateKey(oldKey, newKey, convert, replaces = () => false) {
  const text = localStorage.getItem(oldKey);
  if (text === null) return;
  const old = JSON.parse(text);
  const converted = isObject(old) ? convert(old) : null;
  if (!converted) return;
  const current = localStorage.getItem(newKey);
  if (current === null || replaces(converted, JSON.parse(current)))
    localStorage.setItem(newKey, JSON.stringify(converted));
  localStorage.removeItem(oldKey);
}

/** Safe to call on every page: without old keys it does nothing, and it never throws. */
export function migrateLegacyStorage() {
  for (const entry of LEGACY_KEYS) {
    try {
      migrateKey(...entry);
    } catch {
      // Broken JSON, or storage blocked or full: the old data stays and is tried again next time.
    }
  }
}
