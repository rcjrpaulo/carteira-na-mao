// Who imports whom in src/js/, so that the page can tell the browser about every module at once.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './content.mjs';

const imported = name =>
  [...readFileSync(join(ROOT, 'src', 'js', `${name}.mjs`), 'utf8').matchAll(/from\s+['"]\.\/([\w-]+)\.mjs['"]/g)].map(
    m => m[1]
  );

/** Modules the entries pull in, directly or indirectly, without the entries themselves. */
export function dependenciesOf(entries) {
  const seen = new Set(entries);
  for (const name of seen) for (const dependency of imported(name)) seen.add(dependency);
  return [...seen].filter(name => !entries.includes(name));
}
