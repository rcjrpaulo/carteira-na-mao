// Cleaning of third-party SVG (signs from Wikimedia Commons) before it gets into the site.
// The file is served as an image (<img>), where the browser already runs no script, but the
// cleaning guarantees that nothing active gets into the repository and that the image works under the
// Content-Security-Policy of the site (no inline style).

/** Patterns that make the file be refused. */
export const SVG_DANGERS = [
  [/<script/i, 'script'],
  [/\son[a-z]+\s*=/i, 'event attribute (on...)'],
  [/<foreignObject/i, 'foreignObject'],
  [/<(?:image|iframe|embed|object|audio|video|animate|set|handler|listener)\b/i, 'forbidden element'],
  [/(?:xlink:)?href\s*=\s*["']\s*(?!#)/i, 'external reference (href)'],
  [/javascript:/i, 'javascript:'],
  [/data:/i, 'data:'],
  [/<!ENTITY/i, 'XML entity'],
  [/<\?xml-stylesheet/i, 'external style sheet'],
  [/<style/i, '<style> block'],
  [/@import/i, '@import'],
  [/url\(\s*["']?(?!#)/i, 'external url()'],
  [/expression\s*\(/i, 'expression()'],
];

// Style properties that have an equivalent presentation attribute in SVG.
const PRESENTATION_ATTRIBUTES = new Set([
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-opacity',
  'opacity',
  'display',
  'visibility',
  'overflow',
  'clip-rule',
  'color',
  'stop-color',
  'stop-opacity',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-anchor',
]);

/** Replaces style="a:b;c:d" with attributes a="b" c="d" (the style takes precedence over the old attribute). */
function stylesToAttributes(svg) {
  return svg.replace(
    /<([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))+)\s*(\/?)>/g,
    (tag, name, attrs, closing) => {
      if (!/\sstyle\s*=/.test(attrs)) return tag;
      const pairs = [...attrs.matchAll(/\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1], m[2] ?? m[3]]);
      const style = pairs
        .filter(([k]) => k === 'style')
        .map(([, v]) => v)
        .join(';');
      const map = new Map(pairs.filter(([k]) => k !== 'style'));
      for (const declaration of style.split(';')) {
        const i = declaration.indexOf(':');
        if (i < 0) continue;
        const prop = declaration.slice(0, i).trim().toLowerCase();
        const value = declaration.slice(i + 1).trim();
        if (PRESENTATION_ATTRIBUTES.has(prop) && value && !/["<>]/.test(value)) map.set(prop, value);
      }
      return `<${name}${[...map].map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`).join('')}${closing ? '/' : ''}>`;
    }
  );
}

/**
 * Checks the XML structure: every open tag is closed in the right order, no loose "<" is left and
 * every prefix used (xlink:, for example) has its namespace declared. A malformed file
 * does not show in the browser. Returns the description of the error, or '' if everything is right.
 */
export function structureError(svg) {
  const body = svg.replace(/^\s*<\?xml[^>]*\?>/, '');
  const TAG = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  if (/</.test(body.replace(TAG, ''))) return 'stray "<" outside a tag';
  const declared = new Set([...body.matchAll(/\sxmlns:([\w.-]+)\s*=/g)].map(m => m[1]));
  declared.add('xml').add('xmlns');
  const stack = [];
  for (const m of body.matchAll(TAG)) {
    const [, closing, name, attrs, selfClosing] = m;
    const prefixes = [name, ...[...attrs.matchAll(/\s([\w.-]+):[\w.-]+\s*=/g)].map(a => `${a[1]}:x`)]
      .filter(x => x.includes(':'))
      .map(x => x.split(':')[0]);
    const undeclared = prefixes.find(x => !declared.has(x));
    if (undeclared) return `prefix "${undeclared}:" without a declared namespace`;
    if (closing) {
      if (stack.pop() !== name) return `unexpected closing of </${name}>`;
    } else if (!selfClosing) stack.push(name);
  }
  return stack.length ? `<${stack.pop()}> was not closed` : '';
}

/** Returns the list of problems of an SVG (empty if it is clean). */
export function svgProblems(svg) {
  const problems = SVG_DANGERS.filter(([re]) => re.test(svg)).map(([, name]) => name);
  if (!/^\s*(?:<\?xml[^>]*\?>\s*)?<svg[\s>]/.test(svg)) problems.push('does not start with <svg>');
  if (/\sstyle\s*=/.test(svg)) problems.push('style attribute');
  const malformed = structureError(svg);
  if (malformed) problems.push(`malformed XML (${malformed})`);
  return problems;
}

/**
 * Cleans a third-party SVG. Removes comments, DOCTYPE, metadata and editor data, converts
 * inline styles into attributes and refuses (throws an error) any active or external content.
 */
export function cleanSvg(text) {
  if (typeof text !== 'string' || text.length > 400_000) throw new Error('SVG missing or too large');
  let svg = text
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?>/gi, doctype => (/<!ENTITY/i.test(doctype) ? doctype : ''))
    .replace(/<metadata\b[^>]*\/>/gi, '')
    .replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '')
    // Editor elements (Inkscape/Sodipodi): first the self-closing ones, then those with content.
    .replace(/<(?:inkscape|sodipodi):[\w.-]+\b[^>]*\/>/gi, '')
    .replace(/<((?:inkscape|sodipodi):[\w.-]+)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\s(?:inkscape|sodipodi):[\w.-]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  // Namespace declarations left unused.
  for (const prefix of ['inkscape', 'sodipodi', 'dc', 'cc', 'rdf', 'svg', 'xlink']) {
    const withoutDeclaration = svg.replace(new RegExp(`\\sxmlns:${prefix}\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'gi'), '');
    if (!new RegExp(`[<\\s/]${prefix}:`).test(withoutDeclaration)) svg = withoutDeclaration;
  }
  svg = svg.replace(/\n\s*\n/g, '\n').trim();
  svg = stylesToAttributes(svg);
  const problems = svgProblems(svg);
  if (problems.length) throw new Error(`forbidden content: ${problems.join(', ')}`);
  return svg;
}
