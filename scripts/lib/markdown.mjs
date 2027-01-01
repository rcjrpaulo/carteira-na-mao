// Mini-Markdown of Carteira na Mão. Supports only what the guides use:
// front matter, ## and ###, paragraphs, lists (- and 1.), **bold**, [text](url),
// tables with | and notices with "> ".
// Internal links start with "/" and receive the basePath through the `link` function.

export function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Separates the front matter (key: value) from the body. */
export function splitFrontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(': ');
    if (i === -1) continue;
    data[line.slice(0, i).trim()] = line.slice(i + 2).trim();
  }
  return { data, body: m[2] };
}

export function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Inline formatting. */
export function inline(text, link = u => u) {
  let s = esc(text);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    // Only https links and internal links ("/path/" or "#anchor") get in. Any other
    // scheme (javascript:, data:, http: etc.) becomes plain text, without a link.
    const external = /^https:\/\/[^\s"'<>\\]+$/.test(url);
    const internal = /^(?:\/(?!\/)|#)[^\s"'<>\\]*$/.test(url);
    if (!external && !internal) return label;
    const href = external ? url : link(url);
    return `<a href="${href}"${external ? ' rel="noopener noreferrer external"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s;
}

/** Plain text of a line (without markup), for JSON-LD and descriptions. */
export function plainText(text) {
  return String(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
}

function lineType(line) {
  if (/^###\s+/.test(line)) return 'h3';
  if (/^##\s+/.test(line)) return 'h2';
  if (/^-\s+/.test(line)) return 'ul';
  if (/^\d+\.\s+/.test(line)) return 'ol';
  if (/^\|/.test(line)) return 'table';
  if (/^>\s?/.test(line)) return 'notice';
  if (line.trim() === '') return 'empty';
  return 'p';
}

function cells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(c => c.trim());
}

/** Assembles a block from consecutive lines of the same type (paragraph, list, table or notice). */
function group(type, rows) {
  if (type === 'ul') return { type, items: rows.map(l => l.replace(/^-\s+/, '').trim()) };
  if (type === 'ol') return { type, items: rows.map(l => l.replace(/^\d+\.\s+/, '').trim()) };
  if (type === 'notice') return { type, text: rows.map(l => l.replace(/^>\s?/, '').trim()).join(' ') };
  if (type === 'p') return { type, text: rows.map(l => l.trim()).join(' ') };
  const rawRows = rows.map(cells);
  const hasSeparator = rawRows.length > 1 && rawRows[1].every(c => /^:?-{2,}:?$/.test(c));
  return { type, header: hasSeparator ? rawRows[0] : null, rows: hasSeparator ? rawRows.slice(2) : rawRows };
}

/**
 * Converts the body into blocks: { type, ... }.
 * An h2 title followed by a number ("## 1. Fulano") is still a title.
 */
export function blocks(body) {
  const rows = body.replace(/\r\n/g, '\n').split('\n');
  const output = [];
  let i = 0;
  while (i < rows.length) {
    const start = i;
    const type = lineType(rows[i++]);
    if (type === 'empty') continue;
    if (type === 'h2' || type === 'h3') {
      output.push({ type, text: rows[start].replace(/^#+\s+/, '').trim() });
      continue;
    }
    while (i < rows.length && lineType(rows[i]) === type) i++;
    output.push(group(type, rows.slice(start, i)));
  }
  return output;
}

export function renderBlocks(list, link = u => u) {
  const used = new Map();
  const uniqueId = text => {
    const base = slugify(text) || 'secao';
    const n = used.get(base) || 0;
    used.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
  return list
    .map(b => {
      switch (b.type) {
        case 'h2':
          return `<h2 id="${uniqueId(b.text)}">${inline(b.text, link)}</h2>`;
        case 'h3':
          return `<h3 id="${uniqueId(b.text)}">${inline(b.text, link)}</h3>`;
        case 'ul':
          return `<ul>${b.items.map(t => `<li>${inline(t, link)}</li>`).join('')}</ul>`;
        case 'ol':
          return `<ol>${b.items.map(t => `<li>${inline(t, link)}</li>`).join('')}</ol>`;
        case 'table': {
          const header = b.header
            ? `<thead><tr>${b.header.map(c => `<th scope="col">${inline(c, link)}</th>`).join('')}</tr></thead>`
            : '';
          const body = b.rows.map(l => `<tr>${l.map(c => `<td>${inline(c, link)}</td>`).join('')}</tr>`).join('');
          return `<div class="table-scroll" tabindex="0" role="region" aria-label="Tabela"><table>${header}<tbody>${body}</tbody></table></div>`;
        }
        case 'notice':
          return `<p class="notice">${inline(b.text, link)}</p>`;
        default:
          return `<p>${inline(b.text, link)}</p>`;
      }
    })
    .join('\n');
}

/**
 * Reads a guide: returns data, html of the body (without FAQ or sources), the list of frequently asked
 * questions, the sources and the table of contents (h2 titles).
 */
export function readGuide(text, link = u => u) {
  const { data, body } = splitFrontMatter(text);
  const all = blocks(body);
  const iFaq = all.findIndex(b => b.type === 'h2' && /^perguntas frequentes$/i.test(b.text));
  const iSources = all.findIndex(b => b.type === 'h2' && /^fontes$/i.test(b.text));
  const bodyEnd = Math.min(...[iFaq, iSources, all.length].filter(x => x >= 0));
  const mainBlocks = all.slice(0, bodyEnd);
  const faq = [];
  if (iFaq >= 0) {
    const end = iSources > iFaq ? iSources : all.length;
    let current = null;
    for (const b of all.slice(iFaq + 1, end)) {
      if (b.type === 'h3') {
        current = { question: plainText(b.text), blocks: [] };
        faq.push(current);
      } else if (current) {
        current.blocks.push(b);
      }
    }
  }
  const sources = [];
  if (iSources >= 0) {
    const end = iFaq > iSources ? iFaq : all.length;
    for (const b of all.slice(iSources + 1, end)) {
      if (b.type !== 'ul') continue;
      for (const item of b.items) {
        const m = /^\[([^\]]+)\]\(([^)\s]+)\)(.*)$/.exec(item);
        sources.push(m ? { label: m[1], url: m[2], rest: m[3].trim() } : { label: item, url: null, rest: '' });
      }
    }
  }
  return {
    data,
    html: renderBlocks(mainBlocks, link),
    toc: mainBlocks
      .filter(b => b.type === 'h2')
      .map(b => ({ text: plainText(b.text), id: slugify(plainText(b.text)) })),
    faq: faq.map(f => ({
      question: f.question,
      html: renderBlocks(f.blocks, link),
      text: f.blocks
        .map(b => (b.type === 'p' ? plainText(b.text) : (b.items || []).map(plainText).join(' ')))
        .join(' '),
    })),
    sources,
    words: body.split(/\s+/).filter(Boolean).length,
  };
}
