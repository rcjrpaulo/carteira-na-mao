// Traffic signs: data and drawing.
// - Regulatory and informational examples: drawn by code in signs/drawings.mjs (original work).
// - Warning (A series) and some regulatory ones with a complex pictogram: public domain SVG files
//   from Wikimedia Commons, kept in content/signs/commons/ with the license of
//   each one recorded in content/signs/LICENSES.json.
// Names and codes follow Annex II of the CTB (Brazilian Traffic Code) and the Contran Road Signs Regulation.
import { WARNING, INFORMATIONAL, REGULATORY, TYPES } from './signs/catalog.mjs';
import { DRAWINGS, svg } from './signs/drawings.mjs';

export { roadMarkings } from './signs/road-markings.mjs';

/** Full list. commons = { 'A-1a': {localFile, ...} } coming from LICENSES.json. */
export function listSigns(commons = {}) {
  const list = [];
  for (const [code, name, meaning, tip] of REGULATORY) {
    const origin = DRAWINGS[code] ? 'code' : commons[code] ? 'commons' : null;
    if (!origin) continue;
    list.push({ code, name, type: 'regulatory', meaning, tip, origin });
  }
  for (const [code, name, ahead] of WARNING) {
    if (!commons[code]) continue;
    list.push({
      code,
      name,
      type: 'warning',
      meaning: `Adverte o condutor de que há, adiante, ${ahead}.`,
      tip: 'Placa de advertência não proíbe nem obriga: avisa. Reduza a velocidade e redobre a atenção até passar pelo trecho.',
      origin: 'commons',
    });
  }
  for (const [code, name, meaning, tip] of INFORMATIONAL) {
    list.push({ code, name, type: 'informational', meaning, tip, origin: 'code', example: true });
  }
  return list.map(p => ({ ...p, slug: p.code.toLowerCase() }));
}

export function signTypes() {
  return TYPES;
}

/** Full SVG of a sign drawn by code. */
export function drawSign(code, name) {
  const f = DRAWINGS[code];
  if (!f) return null;
  return svg(f(), `Placa ${code.startsWith('IND') ? '' : code + ' '}${name}`.replace(/"/g, ''));
}
