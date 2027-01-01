// What the page families share: indexes of the content and pieces of HTML that repeat.
import { esc, shortDate } from '../layout.mjs';
import { readGuide } from '../markdown.mjs';
import { signTypes } from '../../../src/signs.mjs';

/** Link to the legal source cited in the tables and on the Detran pages. */
export const CTB_SOURCE = `<a href="https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm" rel="noopener noreferrer external">Código de Trânsito Brasileiro (Lei nº 9.503/1997), texto compilado do Planalto</a>`;

/** Cuts at the last space before the limit, for descriptions and titles. */
export function truncate(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** c: content from loadContent(); site: result of createSite(). */
export function createContext(c, site) {
  const { u } = site;
  const { exam, modules, questions, signs, config } = c;
  const signImg = (p, size, alt) =>
    `<img class="sign-img" src="${u(`/assets/placas/${p.slug}.svg`)}" alt="${esc(alt ?? `Placa ${p.example ? '' : `${p.code} `}${p.name}`)}" width="${size}" height="${size}" loading="lazy" decoding="async">`;
  const questionLink = q =>
    `<li><a href="${u(`/questoes/${q.id}/`)}">${esc(q.statement)}</a>${q.sign ? ' <span class="tag">com placa</span>' : ''}</li>`;
  const independenceNotice = `<p class="notice">Aviso: o ${esc(config.name)} é material de estudo independente, sem vínculo com Detran, Senatran ou Contran. As questões são originais, escritas sobre o conteúdo oficial, e não são cópia do Banco Nacional de Questões.</p>`;
  const app = (id, text) =>
    `<div id="${id}" class="app" aria-live="polite"><p class="loading">${text}</p></div><noscript><p class="notice">Esta parte do site precisa de JavaScript ligado no navegador. O conteúdo de estudo (questões comentadas, placas, tabelas e guias) pode ser lido sem ele.</p></noscript>`;

  return {
    ...c,
    ...site,
    site,
    moduleOf: new Map(modules.map(m => [m.id, m])),
    signOf: new Map(signs.map(p => [p.code, p])),
    byModule: new Map(modules.map(m => [m.id, questions.filter(q => q.module === m.id)])),
    types: signTypes(),
    guides: c.guides
      .map(g => ({ slug: g.slug, ...readGuide(g.text, u) }))
      .sort((a, b) => Number(a.data.order) - Number(b.data.order)),
    checkedDate: shortDate(exam.checkedOn),
    signImg,
    questionLink,
    independenceNotice,
    app,
  };
}
