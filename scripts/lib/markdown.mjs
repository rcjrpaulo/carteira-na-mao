// Mini-Markdown do Carteira na Mão. Suporta só o que os guias usam:
// front matter, ## e ###, parágrafos, listas (- e 1.), **negrito**, [texto](url),
// tabelas com | e avisos com "> ".
// Links internos começam com "/" e recebem o basePath pela função `link`.

export function esc(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Separa o front matter (chave: valor) do corpo. */
export function separarFrontMatter(texto) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texto.replace(/\r\n/g, '\n'));
  if (!m) return { dados: {}, corpo: texto };
  const dados = {};
  for (const linha of m[1].split('\n')) {
    const i = linha.indexOf(': ');
    if (i === -1) continue;
    dados[linha.slice(0, i).trim()] = linha.slice(i + 2).trim();
  }
  return { dados, corpo: m[2] };
}

export function slugificar(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Formatação dentro da linha. */
export function inline(texto, link = u => u) {
  let s = esc(texto);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, rotulo, url) => {
    // Só entram links https e links internos ("/caminho/" ou "#ancora"). Qualquer outro
    // esquema (javascript:, data:, http: etc.) vira texto simples, sem link.
    const externo = /^https:\/\/[^\s"'<>\\]+$/.test(url);
    const interno = /^(?:\/(?!\/)|#)[^\s"'<>\\]*$/.test(url);
    if (!externo && !interno) return rotulo;
    const href = externo ? url : link(url);
    return `<a href="${href}"${externo ? ' rel="noopener noreferrer external"' : ''}>${rotulo}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s;
}

/** Texto puro de uma linha (sem marcação), para JSON-LD e descrições. */
export function textoPuro(texto) {
  return String(texto)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .trim();
}

function tipoDaLinha(linha) {
  if (/^###\s+/.test(linha)) return 'h3';
  if (/^##\s+/.test(linha)) return 'h2';
  if (/^-\s+/.test(linha)) return 'ul';
  if (/^\d+\.\s+/.test(linha)) return 'ol';
  if (/^\|/.test(linha)) return 'tabela';
  if (/^>\s?/.test(linha)) return 'aviso';
  if (linha.trim() === '') return 'vazio';
  return 'p';
}

function celulas(linha) {
  return linha
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(c => c.trim());
}

/**
 * Converte o corpo em blocos: { tipo, ... }.
 * Um título h2 seguido de número ("## 1. Fulano") continua sendo título.
 */
export function blocos(corpo) {
  const linhas = corpo.replace(/\r\n/g, '\n').split('\n');
  const saida = [];
  let i = 0;
  while (i < linhas.length) {
    const linha = linhas[i];
    const tipo = tipoDaLinha(linha);
    if (tipo === 'vazio') {
      i++;
    } else if (tipo === 'h2' || tipo === 'h3') {
      saida.push({ tipo, texto: linha.replace(/^#+\s+/, '').trim() });
      i++;
    } else if (tipo === 'ul' || tipo === 'ol') {
      const itens = [];
      while (i < linhas.length && tipoDaLinha(linhas[i]) === tipo) {
        itens.push(linhas[i].replace(tipo === 'ul' ? /^-\s+/ : /^\d+\.\s+/, '').trim());
        i++;
      }
      saida.push({ tipo, itens });
    } else if (tipo === 'tabela') {
      const brutas = [];
      while (i < linhas.length && tipoDaLinha(linhas[i]) === 'tabela') {
        brutas.push(celulas(linhas[i]));
        i++;
      }
      const temSeparador = brutas.length > 1 && brutas[1].every(c => /^:?-{2,}:?$/.test(c));
      saida.push({ tipo, cabecalho: temSeparador ? brutas[0] : null, linhas: temSeparador ? brutas.slice(2) : brutas });
    } else if (tipo === 'aviso') {
      const partes = [];
      while (i < linhas.length && tipoDaLinha(linhas[i]) === 'aviso') {
        partes.push(linhas[i].replace(/^>\s?/, '').trim());
        i++;
      }
      saida.push({ tipo, texto: partes.join(' ') });
    } else {
      const partes = [];
      while (i < linhas.length && tipoDaLinha(linhas[i]) === 'p') {
        partes.push(linhas[i].trim());
        i++;
      }
      saida.push({ tipo: 'p', texto: partes.join(' ') });
    }
  }
  return saida;
}

export function renderizarBlocos(lista, link = u => u) {
  const usados = new Map();
  const idUnico = texto => {
    const base = slugificar(texto) || 'secao';
    const n = usados.get(base) || 0;
    usados.set(base, n + 1);
    return n ? `${base}-${n + 1}` : base;
  };
  return lista
    .map(b => {
      switch (b.tipo) {
        case 'h2':
          return `<h2 id="${idUnico(b.texto)}">${inline(b.texto, link)}</h2>`;
        case 'h3':
          return `<h3 id="${idUnico(b.texto)}">${inline(b.texto, link)}</h3>`;
        case 'ul':
          return `<ul>${b.itens.map(t => `<li>${inline(t, link)}</li>`).join('')}</ul>`;
        case 'ol':
          return `<ol>${b.itens.map(t => `<li>${inline(t, link)}</li>`).join('')}</ol>`;
        case 'tabela': {
          const cab = b.cabecalho
            ? `<thead><tr>${b.cabecalho.map(c => `<th scope="col">${inline(c, link)}</th>`).join('')}</tr></thead>`
            : '';
          const corpo = b.linhas.map(l => `<tr>${l.map(c => `<td>${inline(c, link)}</td>`).join('')}</tr>`).join('');
          return `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Tabela"><table>${cab}<tbody>${corpo}</tbody></table></div>`;
        }
        case 'aviso':
          return `<p class="aviso">${inline(b.texto, link)}</p>`;
        default:
          return `<p>${inline(b.texto, link)}</p>`;
      }
    })
    .join('\n');
}

/**
 * Lê um guia: devolve dados, html do corpo (sem FAQ nem fontes), a lista de perguntas
 * frequentes, as fontes e o sumário (títulos h2).
 */
export function lerGuia(texto, link = u => u) {
  const { dados, corpo } = separarFrontMatter(texto);
  const todos = blocos(corpo);
  const iFaq = todos.findIndex(b => b.tipo === 'h2' && /^perguntas frequentes$/i.test(b.texto));
  const iFontes = todos.findIndex(b => b.tipo === 'h2' && /^fontes$/i.test(b.texto));
  const fimCorpo = Math.min(...[iFaq, iFontes, todos.length].filter(x => x >= 0));
  const principais = todos.slice(0, fimCorpo);
  const faq = [];
  if (iFaq >= 0) {
    const fim = iFontes > iFaq ? iFontes : todos.length;
    let atual = null;
    for (const b of todos.slice(iFaq + 1, fim)) {
      if (b.tipo === 'h3') {
        atual = { pergunta: textoPuro(b.texto), blocos: [] };
        faq.push(atual);
      } else if (atual) {
        atual.blocos.push(b);
      }
    }
  }
  const fontes = [];
  if (iFontes >= 0) {
    const fim = iFaq > iFontes ? iFaq : todos.length;
    for (const b of todos.slice(iFontes + 1, fim)) {
      if (b.tipo !== 'ul') continue;
      for (const item of b.itens) {
        const m = /^\[([^\]]+)\]\(([^)\s]+)\)(.*)$/.exec(item);
        fontes.push(m ? { rotulo: m[1], url: m[2], resto: m[3].trim() } : { rotulo: item, url: null, resto: '' });
      }
    }
  }
  return {
    dados,
    html: renderizarBlocos(principais, link),
    sumario: principais
      .filter(b => b.tipo === 'h2')
      .map(b => ({ texto: textoPuro(b.texto), id: slugificar(textoPuro(b.texto)) })),
    faq: faq.map(f => ({
      pergunta: f.pergunta,
      html: renderizarBlocos(f.blocos, link),
      texto: f.blocos
        .map(b => (b.tipo === 'p' ? textoPuro(b.texto) : (b.itens || []).map(textoPuro).join(' ')))
        .join(' '),
    })),
    fontes,
    palavras: corpo.split(/\s+/).filter(Boolean).length,
  };
}
