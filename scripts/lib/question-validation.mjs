// Rules for one question of the bank. Each function receives the question and an `error(message)`.
export const FIELDS = [
  'id',
  'module',
  'topic',
  'statement',
  'options',
  'correctOption',
  'explanation',
  'legalBasis',
  'sign',
  'difficulty',
];
export const MIN_EXPLANATION = 60;
export const MIN_STATEMENT = 15;

export function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Since the options are shuffled on screen, none can depend on the position of the others.
const FORBIDDEN_IN_OPTION = [
  /\btodas as (alternativas|anteriores|opcoes|respostas)\b/,
  /\bnenhuma das (alternativas|anteriores|opcoes|respostas)\b/,
  /\b(alternativas?|opcoes|opcao|respostas?) (acima|abaixo|anterior|anteriores)\b/,
  /\bn d a\b/,
  /\bas duas (primeiras|ultimas|anteriores)\b/,
];
// Mention of another option by its letter ("alternativas A e B"). Looks at the original text, with capitals.
const CITES_LETTER = /\b(alternativas?|opç(?:ão|ões)|ite(?:m|ns)|letras?)\s+["“(]?[A-E]\b/i;
const HAS_HTML = /<\s*[a-zA-Z/!?]|&#|javascript:/i;
// eslint-disable-next-line no-control-regex -- finding control characters is the goal
const HAS_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
const ACCEPTED_LEGAL_BASIS = /(CTB|Resolução|Portaria|Lei n|Decreto|Constituição)/;

/** Plain text: no HTML, control characters or gigantic fields. The site escapes everything it
 * shows, but the bank must already arrive clean. */
function checkTexts(q, error) {
  const fields = [
    ['statement', q.statement, 700],
    ['explanation', q.explanation, 1600],
    ['legalBasis', q.legalBasis, 240],
    ...(Array.isArray(q.options) ? q.options.map((t, j) => [`option ${j}`, t, 320]) : []),
  ];
  for (const [name, value, max] of fields) {
    if (typeof value !== 'string') continue;
    if (HAS_HTML.test(value))
      error(`${name}: do not use HTML or the signs < and > next to letters ("${value.slice(0, 40)}").`);
    if (HAS_CONTROL.test(value)) error(`${name}: has an invisible control character.`);
    if (value.length > max) error(`${name}: text with ${value.length} characters (maximum ${max}).`);
  }
}

function checkFields(q, error) {
  for (const field of FIELDS) if (!(field in q)) error(`missing field "${field}".`);
  for (const field of Object.keys(q)) if (!FIELDS.includes(field)) error(`unknown field "${field}".`);
}

function checkIdentification(q, error, { file, moduleId, module, topics, ids }) {
  if (typeof q.id !== 'string' || !new RegExp(`^${module.prefix}-\\d{3}$`).test(q.id)) {
    error(`id must have the format "${module.prefix}-000".`);
  } else if (ids.has(q.id)) {
    error(`repeated id (already used in ${ids.get(q.id)}).`);
  } else {
    ids.set(q.id, file);
  }
  if (q.module !== moduleId) error(`field "module" must be "${moduleId}".`);
  if (!topics.has(q.topic)) error(`topic "${q.topic}" does not exist in the module (see modules.json).`);
}

function checkStatement(q, error, { statements }) {
  if (typeof q.statement !== 'string' || q.statement.trim().length < MIN_STATEMENT)
    return error('statement missing or too short.');
  if (q.statement !== q.statement.trim()) error('statement with extra space at the start or at the end.');
  if (!/[?:.]$/.test(q.statement)) error('statement must end with "?", ":" or ".".');
  const key = normalize(q.statement) + '|' + (q.sign || '');
  if (statements.has(key)) error(`statement equal to that of ${statements.get(key)}.`);
  else statements.set(key, q.id);
}

/** Returns true if there is the right number of options and none is empty. */
function checkOptions(q, error, { exam }) {
  const alts = q.options;
  if (!Array.isArray(alts) || alts.length !== exam.optionCount) {
    error(`must have exactly ${exam.optionCount} options.`);
    return false;
  }
  let allFilled = true;
  const seen = new Map();
  alts.forEach((a, j) => {
    if (typeof a !== 'string' || !a.trim()) {
      error(`option ${j} is empty.`);
      allFilled = false;
      return;
    }
    if (a !== a.trim()) error(`option ${j} has extra space.`);
    const n = normalize(a);
    if (seen.has(n)) error(`options ${seen.get(n)} and ${j} are equal.`);
    else seen.set(n, j);
    for (const re of FORBIDDEN_IN_OPTION) {
      if (re.test(n) || CITES_LETTER.test(a))
        error(`option ${j} depends on the order of the others ("${a}"). The options are shuffled on screen.`);
    }
  });
  return allFilled;
}

function checkExplanationAndBasis(q, error) {
  if (typeof q.explanation !== 'string' || q.explanation.trim().length < MIN_EXPLANATION) {
    error(`explanation missing or with fewer than ${MIN_EXPLANATION} characters.`);
  }
  if (typeof q.legalBasis !== 'string' || !q.legalBasis.trim()) error('legal basis missing.');
  else if (!ACCEPTED_LEGAL_BASIS.test(q.legalBasis))
    error(`legal basis "${q.legalBasis}" must cite CTB, Resolução, Portaria or Lei.`);
}

function checkSign(q, error, notice, signCodes) {
  const statement = typeof q.statement === 'string' ? q.statement : null;
  if (q.sign !== null) {
    if (typeof q.sign !== 'string' || !signCodes.has(q.sign))
      error(`sign "${q.sign}" does not exist in the signs catalog.`);
    else if (statement !== null && !/placa/i.test(statement))
      notice('has a sign, but the statement does not mention "placa".');
  } else if (statement !== null && /placa (abaixo|acima|ao lado|a seguir)/i.test(statement)) {
    error('the statement mentions "placa abaixo", but the "sign" field is empty.');
  }
}

/**
 * Checks a question. context: { file, moduleId, module, topics, ids, statements, exam, signCodes },
 * where `ids` and `statements` accumulate what has already appeared in the whole bank.
 * Returns { isQuestion, validCorrectOption }: validCorrectOption tells whether the position of the answer can be counted.
 */
export function checkQuestion(q, { error, notice }, context) {
  if (q && typeof q === 'object') checkTexts(q, error);
  if (!q || typeof q !== 'object' || Array.isArray(q)) {
    error('the question must be an object.');
    return { isQuestion: false, validCorrectOption: false };
  }
  checkFields(q, error);
  checkIdentification(q, error, context);
  checkStatement(q, error, context);
  const optionsOk = checkOptions(q, error, context);
  const lastIndex = context.exam.optionCount - 1;
  const correctInRange = Number.isInteger(q.correctOption) && q.correctOption >= 0 && q.correctOption <= lastIndex;
  if (!correctInRange) error(`"correctOption" must be an integer index from 0 to ${lastIndex}.`);
  checkExplanationAndBasis(q, error);
  checkSign(q, error, notice, context.signCodes);
  if (![1, 2, 3].includes(q.difficulty)) error('"difficulty" must be 1, 2 or 3.');
  return { isQuestion: true, validCorrectOption: correctInRange && optionsOk };
}

/** Is the correct option, alone, the longest one? (it gives the answer away to whoever guesses) */
export function isCorrectTheLongest(q) {
  const lengths = q.options.map(a => a.length);
  const longest = Math.max(...lengths);
  return lengths[q.correctOption] === longest && lengths.filter(t => t === longest).length === 1;
}
