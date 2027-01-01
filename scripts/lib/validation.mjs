// Validation of the question bank and of the guides. Pure functions: they receive data and return
// { errors: [...], warnings: [...], summary: {...} }. Used by `npm run validate`, by the build and by the tests.
import { splitFrontMatter, blocks } from './markdown.mjs';
import { checkQuestion, isCorrectTheLongest } from './question-validation.mjs';

/** Accepted range for the share of each position of the correct answer, in files with 12+ questions. */
export const POSITION_RANGE = [0.15, 0.35];
export const MIN_FOR_DISTRIBUTION = 12;

/** Well-formed modules and mock exam distribution matching the exam. */
function moduleErrors(modules, exam) {
  const errors = [];
  for (const m of modules) {
    if (!/^[a-z]{3}$/.test(m.prefix || ''))
      errors.push(`modules.json: module "${m.id}" needs a prefix with 3 letters.`);
    if (!Array.isArray(m.topics) || !m.topics.length) errors.push(`modules.json: module "${m.id}" without topics.`);
    if (!(m.id in exam.distribution)) errors.push(`exam.json: module "${m.id}" missing from the distribution.`);
  }
  const sum = Object.values(exam.distribution).reduce((s, n) => s + n, 0);
  if (sum !== exam.questionCount)
    errors.push(`exam.json: the distribution adds up to ${sum}, but the exam has ${exam.questionCount} questions.`);
  for (const id of Object.keys(exam.distribution)) {
    if (!modules.some(m => m.id === id)) errors.push(`exam.json: unknown module in the distribution: "${id}".`);
  }
  return errors;
}

/** The right answer cannot almost always fall in the same position nor always be the longest. */
function checkBias(file, total, positions, longestIsCorrect, { errors, warnings }) {
  if (total < MIN_FOR_DISTRIBUTION) return;
  const [min, max] = POSITION_RANGE;
  positions.forEach((n, position) => {
    const share = n / total;
    if (share < min || share > max) {
      errors.push(
        `${file}: the correct answer falls at position ${position} in ${Math.round(share * 100)}% of the questions (accepted: ${min * 100}% to ${max * 100}%). Redistribute them.`
      );
    }
  });
  if (longestIsCorrect / total > 0.5) {
    warnings.push(
      `${file}: in ${longestIsCorrect} of ${total} questions the correct option is the longest. That gives the answer away.`
    );
  }
}

/** Are there enough questions in each module to assemble the mock exams? */
function checkQuantities(modules, exam, { total, byModule }, { errors, warnings }) {
  for (const m of modules) {
    const has = byModule[m.id] || 0;
    const needed = exam.distribution[m.id] || 0;
    if (has < needed) errors.push(`Module "${m.id}" has ${has} questions, but the mock exam needs ${needed}.`);
    else if (has < needed * 2)
      warnings.push(
        `Module "${m.id}" has only ${has} questions for ${needed} per mock exam: the mock exams will repeat a lot.`
      );
  }
  if (total < exam.questionCount)
    errors.push(`The bank has ${total} questions; the mock exam needs ${exam.questionCount}.`);
}

/**
 * banks: [{ file: 'sinalizacao.json', questions: [...] }]
 * modules: content/modules.json; exam: content/exam.json; signCodes: Set of valid codes.
 */
export function validateBank({ banks, modules, exam, signCodes }) {
  const errors = moduleErrors(modules, exam);
  const warnings = [];
  const ids = new Map();
  const statements = new Map();
  const summary = { total: 0, byModule: {}, positions: new Array(exam.optionCount).fill(0) };

  for (const { file, questions } of banks) {
    const moduleId = file.replace(/\.json$/, '');
    const module = modules.find(m => m.id === moduleId);
    if (!module) {
      errors.push(`${file}: there is no module "${moduleId}" in modules.json.`);
      continue;
    }
    if (!Array.isArray(questions)) {
      errors.push(`${file}: the file must be a list of questions.`);
      continue;
    }
    const topics = new Set((module.topics || []).map(t => t.id));
    const context = { file, moduleId, module, topics, ids, statements, exam, signCodes };
    const positions = new Array(exam.optionCount).fill(0);
    let longestIsCorrect = 0;
    summary.byModule[moduleId] = questions.length;

    questions.forEach((q, i) => {
      const where = `${file} [${q && q.id ? q.id : `position ${i}`}]`;
      const report = {
        error: msg => errors.push(`${where}: ${msg}`),
        notice: msg => warnings.push(`${where}: ${msg}`),
      };
      const { isQuestion, validCorrectOption } = checkQuestion(q, report, context);
      if (isQuestion) summary.total++;
      if (!validCorrectOption) return;
      positions[q.correctOption]++;
      summary.positions[q.correctOption]++;
      if (isCorrectTheLongest(q)) longestIsCorrect++;
    });
    checkBias(file, questions.length, positions, longestIsCorrect, { errors, warnings });
  }

  checkQuantities(modules, exam, summary, { errors, warnings });
  return { errors, warnings, summary };
}

const GUIDE_KEYS = ['title', 'description', 'summary', 'updated', 'order'];

function checkFrontMatter(data, error, notice) {
  for (const key of GUIDE_KEYS) if (!data[key]) error(`missing "${key}" in the front matter.`);
  if (data.updated && !/^\d{4}-\d{2}-\d{2}$/.test(data.updated)) error('"updated" must be YYYY-MM-DD.');
  if (data.order && !/^\d+$/.test(data.order)) error('"order" must be a number.');
  if (data.description && (data.description.length < 80 || data.description.length > 170))
    notice(`description with ${data.description.length} characters (ideal: 120 to 160).`);
}

function checkLinks(body, internalRoutes, error) {
  for (const m of body.matchAll(/\]\(([^)\s]*)\)/g)) {
    if (!/^https:\/\/[^\s"'<>\\]+$/.test(m[1]) && !/^(?:\/(?!\/)|#)[^\s"'<>\\]*$/.test(m[1]))
      error(`forbidden link: "${m[1]}". Use https:// or an internal path starting with "/".`);
  }
  if (internalRoutes) {
    for (const m of body.matchAll(/\]\((\/[^)\s]*)\)/g)) {
      const path = m[1].split('#')[0].split('?')[0];
      if (!internalRoutes.has(path)) error(`internal link to a page that does not exist: ${m[1]}`);
    }
  }
}

/** guides: [{ slug, text }]. internalRoutes: Set of valid paths (e.g. "/simulado/"), optional. */
export function validateGuides(guides, internalRoutes = null) {
  const errors = [];
  const warnings = [];
  for (const { slug, text } of guides) {
    const error = msg => errors.push(`guides/${slug}.md: ${msg}`);
    if (!/^[a-z0-9-]+$/.test(slug)) error('the file name must have only lowercase letters, numbers and hyphens.');
    const { data, body } = splitFrontMatter(text);
    checkFrontMatter(data, error, msg => warnings.push(`guides/${slug}.md: ${msg}`));
    const list = blocks(body);
    const h2 = list.filter(b => b.type === 'h2').map(b => b.text.toLowerCase());
    if (!h2.includes('perguntas frequentes')) error('missing the section "## Perguntas frequentes".');
    if (!h2.includes('fontes')) error('missing the section "## Fontes".');
    if (/<[a-z][^>]*>/i.test(body)) error('do not use HTML in the guide.');
    checkLinks(body, internalRoutes, error);
  }
  return { errors, warnings };
}
