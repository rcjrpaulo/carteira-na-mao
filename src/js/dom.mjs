// Criação de elementos e endereços do site. Usado por todas as telas.
import { atributoSeguro } from './dados-externos.mjs';

export const BASE = document.documentElement.dataset.base || '';
export const u = caminho => BASE + caminho;

/** Um atributo de el(). Os que não são tratados aqui passam pela lista de dados-externos.mjs. */
function aplicarAtributo(no, chave, valor) {
  if (chave === 'class') no.className = valor;
  else if (chave === 'text') no.textContent = valor;
  else if (chave === 'dataset') for (const [k, v] of Object.entries(valor)) no.dataset[k] = String(v);
  else if (chave === 'estilo')
    // CSSOM: permitido pela CSP, ao contrário do atributo style
    for (const [prop, v] of Object.entries(valor)) no.style.setProperty(prop, String(v));
  else if (chave.startsWith('on') && typeof valor === 'function')
    no.addEventListener(chave.slice(2).toLowerCase(), valor);
  else if (!atributoSeguro(chave, valor, BASE))
    // eslint-disable-next-line no-console -- aviso para quem desenvolve: o atributo não foi aplicado
    console.warn(`Atributo recusado: ${chave}`);
  else no.setAttribute(chave, valor === true ? '' : String(valor));
}

const vazio = v => v === null || v === undefined || v === false;

/** Põe os filhos no elemento e pula os vazios, que o append do navegador escreveria na tela como "null". */
function acrescentar(no, filhos) {
  for (const filho of filhos.flat(Infinity))
    if (!vazio(filho)) no.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  return no;
}

/**
 * Cria um elemento. attrs: class, text, on<Evento> (função), dataset, estilo e atributos da lista
 * permitida em dados-externos.mjs. Texto entra sempre como texto (textContent), nunca como HTML;
 * href e src só aceitam endereços internos do site.
 */
export function el(tag, attrs = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(attrs || {})) if (!vazio(valor)) aplicarAtributo(no, chave, valor);
  return acrescentar(no, filhos);
}

export function limpar(no) {
  while (no.firstChild) no.removeChild(no.firstChild);
  return no;
}

/** Troca o conteúdo do elemento. Aceita filho vazio (null, undefined ou false), que não aparece. */
export const preencher = (no, ...filhos) => acrescentar(limpar(no), filhos);

export function erroDeCarga(raiz, erro) {
  preencher(
    raiz,
    el('p', {
      class: 'aviso',
      text: 'Não foi possível carregar as questões. Verifique a conexão e recarregue a página.',
    })
  );
  // eslint-disable-next-line no-console -- o erro real ajuda a achar a causa; a pessoa vê o aviso acima
  console.error(erro);
}

/** Lê os parâmetros da URL. */
export function parametros() {
  return new URLSearchParams(location.search);
}
