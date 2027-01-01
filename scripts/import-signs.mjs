// Imports SVG signs from Wikimedia Commons into content/signs/commons/ and records the license
// of each file in content/signs/LICENSES.json.
//
// Usage: node scripts/import-signs.mjs <folder with the .svg files> <meta.json>
//
// meta.json: { "<file name on Commons>": { localFile, page, url, author, uploadedBy,
//   license, sha1, attributionRequired } } (data from the Commons API, prop=imageinfo).
// Only files under a "Public domain" license get in, if they match the Commons sha1 and
// pass the cleaning of scripts/lib/svg.mjs (no script, events or external references). The local
// name must be the code of the sign, for example "A-18.svg".
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { ROOT } from './lib/content.mjs';
import { cleanSvg } from './lib/svg.mjs';

const [folder, metaPath] = process.argv.slice(2);
if (!folder || !metaPath) {
  console.error('Usage: node scripts/import-signs.mjs <folder with the .svg files> <meta.json>');
  process.exit(1);
}
const target = join(ROOT, 'content', 'signs', 'commons');
mkdirSync(target, { recursive: true });
const licensesPath = join(ROOT, 'content', 'signs', 'LICENSES.json');
const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const record = existsSync(licensesPath) ? JSON.parse(readFileSync(licensesPath, 'utf8')) : { note: '', files: {} };
record.note =
  'Signs obtained from Wikimedia Commons, all marked as public domain on the file page. The other signs of the site are drawn by code in src/signs.mjs (original work).';

let imported = 0;
const rejected = [];
for (const [commonsName, m] of Object.entries(meta)) {
  const sourceFile = join(folder, m.localFile);
  if (!existsSync(sourceFile)) continue;
  const code = m.localFile.replace(/\.svg$/, '');
  if (m.license !== 'Public domain') {
    rejected.push(`${code}: license "${m.license}"`);
    continue;
  }
  const bytes = readFileSync(sourceFile);
  const sha1 = createHash('sha1').update(bytes).digest('hex');
  if (m.sha1 && m.sha1 !== sha1) {
    rejected.push(`${code}: the downloaded file does not match the sha1 given by Commons`);
    continue;
  }
  let svg;
  try {
    svg = cleanSvg(bytes.toString('utf8'));
  } catch (error) {
    rejected.push(`${code}: ${error.message}`);
    continue;
  }
  writeFileSync(join(target, m.localFile), svg + '\n');
  record.files[code] = {
    file: m.localFile,
    title: commonsName,
    page: m.page,
    original: m.url,
    author: m.author,
    uploadedBy: m.uploadedBy,
    license: 'Domínio público (Public domain)',
    attributionRequired: String(m.attributionRequired) === 'true',
    sha1Original: sha1,
    consultedOn: record.files[code]?.consultedOn || today,
    changes: 'Comments and editor metadata removed; inline styles converted into attributes; drawing unchanged.',
  };
  imported++;
}
const sorted = Object.fromEntries(
  Object.entries(record.files).sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { numeric: true }))
);
writeFileSync(licensesPath, JSON.stringify({ note: record.note, files: sorted }, null, 2) + '\n');
console.log(`Imported now: ${imported}. Total recorded: ${Object.keys(sorted).length}.`);
for (const r of rejected) console.log(`REJECTED ${r}`);
