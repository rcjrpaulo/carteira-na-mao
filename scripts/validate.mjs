// npm run validate: checks the question bank and the guides. Exits with code 1 if there is an error.
import { loadContent } from './lib/content.mjs';
import { calledDirectly } from './lib/cli.mjs';
import { validateBank, validateGuides } from './lib/validation.mjs';

/** Writes the report of the bank and of the guides. Returns true if there is no error. */
export function validate(c) {
  const bank = validateBank({
    banks: c.banks,
    modules: c.modules,
    exam: c.exam,
    signCodes: new Set(c.signs.map(p => p.code)),
  });
  const guides = validateGuides(c.guides);
  const errors = [...bank.errors, ...guides.errors];
  const warnings = [...bank.warnings, ...guides.warnings];

  console.log(`Questions: ${bank.summary.total}`);
  for (const m of c.modules)
    console.log(
      `  ${m.id.padEnd(20)} ${String(bank.summary.byModule[m.id] || 0).padStart(4)}  (mock exam uses ${c.exam.distribution[m.id]})`
    );
  const t = bank.summary.positions.reduce((s, n) => s + n, 0) || 1;
  console.log(
    `Position of the correct option: ${bank.summary.positions.map((n, i) => `${i}: ${n} (${Math.round((n / t) * 100)}%)`).join('  ')}`
  );
  console.log(`Guides: ${c.guides.length}  Signs in the catalog: ${c.signs.length}`);
  for (const a of warnings) console.log(`WARNING  ${a}`);
  for (const e of errors) console.error(`ERROR   ${e}`);
  if (errors.length) {
    console.error(`\n${errors.length} error(s). Fix them before publishing.`);
    return false;
  }
  console.log(`\nAll good: 0 errors, ${warnings.length} warning(s).`);
  return true;
}

if (calledDirectly(import.meta.url) && !validate(loadContent())) process.exit(1);
