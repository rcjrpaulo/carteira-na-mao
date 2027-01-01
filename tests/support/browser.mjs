// Fake browser for the screen tests: opens in jsdom the REAL page the build generates and
// runs the src/js/ modules that page asks for, in the same order. Each opened page receives a
// new copy of the modules, as in a real load. No request leaves the machine.
import { registerHooks } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';
import { loadContent } from '../../scripts/lib/content.mjs';
import { createSite } from '../../scripts/lib/layout.mjs';
import { generatePages } from '../../scripts/lib/pages.mjs';
import { bankData } from '../../scripts/build.mjs';

// Passes the "?page=N" of a module on to the ones it imports. The core is pure and can be the same one.
registerHooks({
  resolve(specifier, context, nextResolve) {
    const r = nextResolve(specifier, context);
    const page = /\?page=\d+$/.exec(context.parentURL || '');
    return page && !r.url.endsWith('/core.mjs') ? { ...r, url: r.url + page[0] } : r;
  },
});

export const content = loadContent();
export const bank = bankData(content, 'test');
export const ORIGIN = 'https://exemplo.github.io';
export const BASE = content.config.basePath;
export const CONFIG_ENABLED = {
  ...content.config,
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
  contactEmail: 'contato@exemplo.com.br',
  pixKey: 'chave-de-teste',
};

const generated = new Map();
/** HTML of the real page at `path`, generated with the requested configuration. */
export function htmlOf(path, config = content.config) {
  const key = JSON.stringify(config);
  if (!generated.has(key)) {
    const site = createSite(config, 'test', content.exam.checkedOn);
    generated.set(key, {
      site,
      pages: new Map(generatePages({ ...content, config }, site).pages.map(p => [p.path, p])),
    });
  }
  const { site, pages } = generated.get(key);
  return site.page(pages.get(path));
}

/** Lets the pending promises (loading the bank, asynchronous clicks) finish. */
export const settle = () => new Promise(ok => setImmediate(ok));

const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
let counter = 0;

/**
 * Opens a page. options:
 * - config: site configuration (CONFIG_ENABLED to have ads and analytics);
 * - html: replaces the HTML of the page; search: "?m=..."; data: bank served in place of the real one;
 * - stored: { key: value } already present in localStorage (text goes as it is);
 * - noStorage: localStorage and sessionStorage throw, as with blocked cookies;
 * - fetch: replaces the loading of the bank; before(window): adjustments before the modules run.
 */
export async function open(path, options = {}) {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', e => errors.push(e));
  const { window } = new JSDOM(options.html ?? htmlOf(path, options.config), {
    url: `${ORIGIN}${BASE}${path}${options.search || ''}`,
    virtualConsole,
    pretendToBeVisual: true,
  });
  for (const [key, value] of Object.entries(options.stored || {}))
    window.localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));

  const calls = { fetch: [], reloads: 0, printCalls: 0, scrolls: 0, copied: [] };
  window.Element.prototype.scrollIntoView = () => calls.scrolls++;
  window.print = () => calls.printCalls++;
  if (options.noStorage) {
    for (const area of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, area, {
        get() {
          throw new window.DOMException('blocked', 'SecurityError');
        },
      });
  }
  const { location } = window;
  define('window', window);
  define('document', window.document);
  define('history', window.history);
  define('Node', window.Node);
  define('navigator', {
    clipboard: {
      writeText: async text => {
        calls.copied.push(text);
      },
    },
  });
  define('location', {
    get host() {
      return location.host;
    },
    get hostname() {
      return location.hostname;
    },
    get pathname() {
      return location.pathname;
    },
    get search() {
      return location.search;
    },
    reload: () => calls.reloads++,
  });
  for (const area of ['localStorage', 'sessionStorage'])
    Object.defineProperty(globalThis, area, { get: () => window[area], configurable: true });
  define('fetch', async url => {
    calls.fetch.push(url);
    return options.fetch
      ? options.fetch(url)
      : { ok: true, status: 200, json: async () => structuredClone(options.data || bank) };
  });
  if (options.before) options.before(window);

  const page = `?page=${++counter}`;
  const importModule = name => import(`../../src/js/${name}.mjs${page}`);
  for (const script of window.document.querySelectorAll('script[type="module"]'))
    await importModule(/\/js\/([\w-]+)\.js/.exec(script.getAttribute('src'))[1]);
  await settle();

  const $ = selector => window.document.querySelector(selector);
  const $$ = selector => [...window.document.querySelectorAll(selector)];
  return {
    window,
    document: window.document,
    calls,
    errors,
    importModule,
    $,
    $$,
    text: selector => $(selector).textContent.replace(/\s+/g, ' ').trim(),
    /** Button or link by its exact text. */
    button: label => $$('button, a').find(b => b.textContent.trim() === label),
    stored: key => JSON.parse(window.localStorage.getItem(key)),
    /** Scripts from another domain inserted in the page. */
    thirdPartyScripts: () => $$('script[src^="http"]').map(s => s.src),
  };
}

/** Marks, on the open question, the right option or a wrong one. Returns the question. */
export function answerWith(screen, isCorrect, questions = bank.questions) {
  const q = questions.find(x => x.id === screen.$('.question').dataset.id);
  const index = isCorrect ? q.correctOption : (q.correctOption + 1) % q.options.length;
  screen.$(`.option[data-original="${index}"] input`).click();
  return q;
}
