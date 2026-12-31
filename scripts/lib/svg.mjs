// Limpeza de SVG de terceiros (placas do Wikimedia Commons) antes de entrar no site.
// O arquivo é servido como imagem (<img>), onde o navegador já não executa script, mas a
// limpeza garante que nada ativo entre no repositório e que a imagem funcione sob a
// Content-Security-Policy do site (sem estilo embutido).

/** Padrões que fazem o arquivo ser recusado. */
export const PERIGOS_SVG = [
  [/<script/i, 'script'],
  [/\son[a-z]+\s*=/i, 'atributo de evento (on...)'],
  [/<foreignObject/i, 'foreignObject'],
  [/<(?:image|iframe|embed|object|audio|video|animate|set|handler|listener)\b/i, 'elemento não permitido'],
  [/(?:xlink:)?href\s*=\s*["']\s*(?!#)/i, 'referência externa (href)'],
  [/javascript:/i, 'javascript:'],
  [/data:/i, 'data:'],
  [/<!ENTITY/i, 'entidade XML'],
  [/<\?xml-stylesheet/i, 'folha de estilo externa'],
  [/<style/i, 'bloco <style>'],
  [/@import/i, '@import'],
  [/url\(\s*["']?(?!#)/i, 'url() externa'],
  [/expression\s*\(/i, 'expression()'],
];

// Propriedades de estilo que têm atributo de apresentação equivalente em SVG.
const APRESENTACAO = new Set([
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

/** Troca style="a:b;c:d" por atributos a="b" c="d" (o estilo tem precedência sobre o atributo antigo). */
function estilosParaAtributos(svg) {
  return svg.replace(
    /<([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))+)\s*(\/?)>/g,
    (tag, nome, attrs, fecha) => {
      if (!/\sstyle\s*=/.test(attrs)) return tag;
      const pares = [...attrs.matchAll(/\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m => [m[1], m[2] ?? m[3]]);
      const estilo = pares
        .filter(([k]) => k === 'style')
        .map(([, v]) => v)
        .join(';');
      const mapa = new Map(pares.filter(([k]) => k !== 'style'));
      for (const declaracao of estilo.split(';')) {
        const i = declaracao.indexOf(':');
        if (i < 0) continue;
        const prop = declaracao.slice(0, i).trim().toLowerCase();
        const valor = declaracao.slice(i + 1).trim();
        if (APRESENTACAO.has(prop) && valor && !/["<>]/.test(valor)) mapa.set(prop, valor);
      }
      return `<${nome}${[...mapa].map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`).join('')}${fecha ? '/' : ''}>`;
    }
  );
}

/**
 * Confere a estrutura do XML: toda tag aberta é fechada na ordem certa, não sobra "<" solto e
 * todo prefixo usado (xlink:, por exemplo) tem o namespace declarado. Um arquivo mal formado
 * não aparece no navegador. Devolve a descrição do erro, ou '' se está tudo certo.
 */
export function erroDeEstrutura(svg) {
  const corpo = svg.replace(/^\s*<\?xml[^>]*\?>/, '');
  const TAG = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  if (/</.test(corpo.replace(TAG, ''))) return 'sobra "<" fora de uma tag';
  const declarados = new Set([...corpo.matchAll(/\sxmlns:([\w.-]+)\s*=/g)].map(m => m[1]));
  declarados.add('xml').add('xmlns');
  const pilha = [];
  for (const m of corpo.matchAll(TAG)) {
    const [, fecha, nome, attrs, sozinha] = m;
    const prefixos = [nome, ...[...attrs.matchAll(/\s([\w.-]+):[\w.-]+\s*=/g)].map(a => `${a[1]}:x`)]
      .filter(x => x.includes(':'))
      .map(x => x.split(':')[0]);
    const semNamespace = prefixos.find(x => !declarados.has(x));
    if (semNamespace) return `prefixo "${semNamespace}:" sem namespace declarado`;
    if (fecha) {
      if (pilha.pop() !== nome) return `fechamento inesperado de </${nome}>`;
    } else if (!sozinha) pilha.push(nome);
  }
  return pilha.length ? `<${pilha.pop()}> não foi fechada` : '';
}

/** Devolve a lista de problemas de um SVG (vazia se está limpo). */
export function problemasDoSvg(svg) {
  const problemas = PERIGOS_SVG.filter(([re]) => re.test(svg)).map(([, nome]) => nome);
  if (!/^\s*(?:<\?xml[^>]*\?>\s*)?<svg[\s>]/.test(svg)) problemas.push('não começa com <svg>');
  if (/\sstyle\s*=/.test(svg)) problemas.push('atributo style');
  const malFormado = erroDeEstrutura(svg);
  if (malFormado) problemas.push(`XML mal formado (${malFormado})`);
  return problemas;
}

/**
 * Limpa um SVG de terceiros. Tira comentários, DOCTYPE, metadados e dados de editor, converte
 * estilos embutidos em atributos e recusa (lança erro) qualquer conteúdo ativo ou externo.
 */
export function limparSvg(texto) {
  if (typeof texto !== 'string' || texto.length > 400_000) throw new Error('SVG ausente ou grande demais');
  let svg = texto
    .replace(/^\uFEFF/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?>/gi, doctype => (/<!ENTITY/i.test(doctype) ? doctype : ''))
    .replace(/<metadata\b[^>]*\/>/gi, '')
    .replace(/<metadata\b[\s\S]*?<\/metadata>/gi, '')
    // Elementos de editor (Inkscape/Sodipodi): primeiro os que se fecham sozinhos, depois os com conteúdo.
    .replace(/<(?:inkscape|sodipodi):[\w.-]+\b[^>]*\/>/gi, '')
    .replace(/<((?:inkscape|sodipodi):[\w.-]+)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/\s(?:inkscape|sodipodi):[\w.-]+\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  // Declarações de namespace que ficaram sem uso.
  for (const prefixo of ['inkscape', 'sodipodi', 'dc', 'cc', 'rdf', 'svg', 'xlink']) {
    const semDeclaracao = svg.replace(new RegExp(`\\sxmlns:${prefixo}\\s*=\\s*(?:"[^"]*"|'[^']*')`, 'gi'), '');
    if (!new RegExp(`[<\\s/]${prefixo}:`).test(semDeclaracao)) svg = semDeclaracao;
  }
  svg = svg.replace(/\n\s*\n/g, '\n').trim();
  svg = estilosParaAtributos(svg);
  const problemas = problemasDoSvg(svg);
  if (problemas.length) throw new Error(`conteúdo não permitido: ${problemas.join(', ')}`);
  return svg;
}
