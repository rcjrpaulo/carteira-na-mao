// Loads all the content of the site from content/ and site.config.json.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSigns } from '../../src/signs.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'));

/** Reads site.config.json. The CNM_CONFIG variable points to another file (used in the end-to-end tests). */
export function loadConfig(root = ROOT) {
  return process.env.CNM_CONFIG ? readJson(process.env.CNM_CONFIG) : readJson(root, 'site.config.json');
}

/** Folder of the generated site. The CNM_DIST variable points to another one (used in the tests, together with CNM_CONFIG). */
export const siteFolder = (env = process.env) => env.CNM_DIST || join(ROOT, 'dist');

export function loadLicenses(root = ROOT) {
  const path = join(root, 'content', 'signs', 'LICENSES.json');
  if (!existsSync(path)) return {};
  const data = readJson(path);
  const output = {};
  for (const [code, item] of Object.entries(data.files || {})) {
    if (existsSync(join(root, 'content', 'signs', 'commons', item.file))) output[code] = item;
  }
  return output;
}

export function loadContent(root = ROOT) {
  const config = loadConfig(root);
  const exam = readJson(root, 'content', 'exam.json');
  const modules = readJson(root, 'content', 'modules.json');
  const states = readJson(root, 'content', 'states.json');
  const tables = readJson(root, 'content', 'tables.json');
  const licenses = loadLicenses(root);
  const signs = listSigns(licenses);
  const questionFiles = readdirSync(join(root, 'content', 'questions'))
    .filter(f => f.endsWith('.json'))
    .sort();
  const banks = questionFiles.map(file => ({
    file,
    questions: readJson(root, 'content', 'questions', file),
  }));
  const moduleOrder = new Map(modules.map((m, i) => [m.id, i]));
  const questions = banks
    .flatMap(b => b.questions)
    .sort((a, b) => (moduleOrder.get(a.module) ?? 99) - (moduleOrder.get(b.module) ?? 99) || (a.id < b.id ? -1 : 1));
  const guides = readdirSync(join(root, 'content', 'guides'))
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(file => ({
      slug: file.replace(/\.md$/, ''),
      text: readFileSync(join(root, 'content', 'guides', file), 'utf8'),
    }));
  return { config, exam, modules, states, tables, licenses, signs, banks, questions, guides };
}
