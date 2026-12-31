// O que as famílias de páginas compartilham: índices do conteúdo e pedaços de HTML que se repetem.
import { esc, dataCurta } from '../layout.mjs';
import { lerGuia } from '../markdown.mjs';
import { tiposDePlaca } from '../../../src/placas.mjs';

/** Link da fonte legal citada nas tabelas e nas páginas dos Detrans. */
export const FONTE_CTB = `<a href="https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm" rel="noopener noreferrer external">Código de Trânsito Brasileiro (Lei nº 9.503/1997), texto compilado do Planalto</a>`;

/** Corta no último espaço antes do limite, para descrições e títulos. */
export function cortar(texto, max) {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

/** c: conteúdo de carregarConteudo(); site: resultado de criarSite(). */
export function criarContexto(c, site) {
  const { u } = site;
  const { prova, modulos, questoes, placas, config } = c;
  const imgPlaca = (p, tam, alt) =>
    `<img class="placa-img" src="${u(`/assets/placas/${p.slug}.svg`)}" alt="${esc(alt ?? `Placa ${p.exemplo ? '' : `${p.codigo} `}${p.nome}`)}" width="${tam}" height="${tam}" loading="lazy" decoding="async">`;
  const linkQuestao = q =>
    `<li><a href="${u(`/questoes/${q.id}/`)}">${esc(q.enunciado)}</a>${q.placa ? ' <span class="etiqueta">com placa</span>' : ''}</li>`;
  const avisoIndependente = `<p class="aviso">Aviso: o ${esc(config.nome)} é material de estudo independente, sem vínculo com Detran, Senatran ou Contran. As questões são originais, escritas sobre o conteúdo oficial, e não são cópia do Banco Nacional de Questões.</p>`;
  const app = (id, texto) =>
    `<div id="${id}" class="app" aria-live="polite"><p class="carregando">${texto}</p></div><noscript><p class="aviso">Esta parte do site precisa de JavaScript ligado no navegador. O conteúdo de estudo (questões comentadas, placas, tabelas e guias) pode ser lido sem ele.</p></noscript>`;

  return {
    ...c,
    ...site,
    site,
    moduloDe: new Map(modulos.map(m => [m.id, m])),
    placaDe: new Map(placas.map(p => [p.codigo, p])),
    porModulo: new Map(modulos.map(m => [m.id, questoes.filter(q => q.modulo === m.id)])),
    tipos: tiposDePlaca(),
    guias: c.guias
      .map(g => ({ slug: g.slug, ...lerGuia(g.texto, u) }))
      .sort((a, b) => Number(a.dados.ordem) - Number(b.dados.ordem)),
    conferido: dataCurta(prova.conferidoEm),
    imgPlaca,
    linkQuestao,
    avisoIndependente,
    app,
  };
}
