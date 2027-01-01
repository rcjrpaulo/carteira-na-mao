// Creation of elements and addresses of the site. Used by every screen.
import { isSafeAttribute } from './external-data.mjs';

export const BASE = document.documentElement.dataset.base || '';
export const u = path => BASE + path;

/** One attribute of el(). Those not handled here go through the list in external-data.mjs. */
function applyAttribute(node, key, value) {
  if (key === 'class') node.className = value;
  else if (key === 'text') node.textContent = value;
  else if (key === 'dataset') for (const [k, v] of Object.entries(value)) node.dataset[k] = String(v);
  else if (key === 'css')
    // CSSOM: allowed by the CSP, unlike the style attribute
    for (const [prop, v] of Object.entries(value)) node.style.setProperty(prop, String(v));
  else if (key.startsWith('on') && typeof value === 'function')
    node.addEventListener(key.slice(2).toLowerCase(), value);
  else if (!isSafeAttribute(key, value, BASE))
    // eslint-disable-next-line no-console -- warning for developers: the attribute was not applied
    console.warn(`Refused attribute: ${key}`);
  else node.setAttribute(key, value === true ? '' : String(value));
}

const isEmpty = v => v === null || v === undefined || v === false;

/** Puts the children in the element and skips the empty ones, which the browser's append would write on screen as "null". */
function appendChildren(node, children) {
  for (const child of children.flat(Infinity))
    if (!isEmpty(child)) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}

/**
 * Creates an element. attrs: class, text, on<Event> (function), dataset, style and attributes of the list
 * allowed in external-data.mjs. Text always goes in as text (textContent), never as HTML;
 * href and src only accept internal addresses of the site.
 */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) if (!isEmpty(value)) applyAttribute(node, key, value);
  return appendChildren(node, children);
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

/** Replaces the content of the element. Accepts an empty child (null, undefined or false), which does not show. */
export const fill = (node, ...children) => appendChildren(clear(node), children);

export function loadError(root, error) {
  fill(
    root,
    el('p', {
      class: 'notice',
      text: 'Não foi possível carregar as questões. Verifique a conexão e recarregue a página.',
    })
  );
  // eslint-disable-next-line no-console -- the real error helps to find the cause; the person sees the notice above
  console.error(error);
}

/** Reads the URL parameters. */
export function urlParams() {
  return new URLSearchParams(location.search);
}
