// Navegador de mentira para os testes das telas: abre no jsdom a página REAL que o build gera e
// roda os módulos de src/js/ que essa página pede, na mesma ordem. Cada página aberta recebe uma
// cópia nova dos módulos, como em um carregamento de verdade. Nenhuma requisição sai da máquina.
import { registerHooks } from 'node:module';
import { JSDOM, VirtualConsole } from 'jsdom';
import { carregarConteudo } from '../../scripts/lib/conteudo.mjs';
import { criarSite } from '../../scripts/lib/layout.mjs';
import { gerarPaginas } from '../../scripts/lib/paginas.mjs';
import { dadosDoBanco } from '../../scripts/build.mjs';

// Repassa o "?pagina=N" de um módulo para os que ele importa. O núcleo é puro e pode ser o mesmo.
registerHooks({
  resolve(alvo, contexto, seguir) {
    const r = seguir(alvo, contexto);
    const pagina = /\?pagina=\d+$/.exec(contexto.parentURL || '');
    return pagina && !r.url.endsWith('/nucleo.mjs') ? { ...r, url: r.url + pagina[0] } : r;
  },
});

export const conteudo = carregarConteudo();
export const banco = dadosDoBanco(conteudo, 'teste');
export const ORIGEM = 'https://exemplo.github.io';
export const BASE = conteudo.config.basePath;
export const CONFIG_LIGADA = {
  ...conteudo.config,
  adsenseClient: 'ca-pub-0000000000000000',
  ga4Id: 'G-TESTE12345',
  emailContato: 'contato@exemplo.com.br',
  pixChave: 'chave-de-teste',
};

const geradas = new Map();
/** HTML da página real em `caminho`, gerado com a configuração pedida. */
export function htmlDe(caminho, config = conteudo.config) {
  const chave = JSON.stringify(config);
  if (!geradas.has(chave)) {
    const site = criarSite(config, 'teste', conteudo.prova.conferidoEm);
    geradas.set(chave, {
      site,
      paginas: new Map(gerarPaginas({ ...conteudo, config }, site).paginas.map(p => [p.caminho, p])),
    });
  }
  const { site, paginas } = geradas.get(chave);
  return site.pagina(paginas.get(caminho));
}

/** Deixa as promessas pendentes (carga do banco, cliques assíncronos) terminarem. */
export const respirar = () => new Promise(ok => setImmediate(ok));

const definir = (nome, valor) =>
  Object.defineProperty(globalThis, nome, { value: valor, configurable: true, writable: true });
let contador = 0;

/**
 * Abre uma página. opcoes:
 * - config: configuração do site (CONFIG_LIGADA para ter anúncios e estatísticas);
 * - html: troca o HTML da página; busca: "?m=..."; dados: banco servido no lugar do real;
 * - guardado: { chave: valor } já presente no localStorage (texto vai como está);
 * - semArmazenamento: localStorage e sessionStorage lançam erro, como com cookies bloqueados;
 * - fetch: substitui a carga do banco; antes(window): ajustes antes de os módulos rodarem.
 */
export async function abrir(caminho, opcoes = {}) {
  const erros = [];
  const consoleVirtual = new VirtualConsole();
  consoleVirtual.on('jsdomError', e => erros.push(e));
  const { window } = new JSDOM(opcoes.html ?? htmlDe(caminho, opcoes.config), {
    url: `${ORIGEM}${BASE}${caminho}${opcoes.busca || ''}`,
    virtualConsole: consoleVirtual,
    pretendToBeVisual: true,
  });
  for (const [chave, valor] of Object.entries(opcoes.guardado || {}))
    window.localStorage.setItem(chave, typeof valor === 'string' ? valor : JSON.stringify(valor));

  const chamadas = { fetch: [], recargas: 0, impressoes: 0, rolagens: 0, copiado: [] };
  window.Element.prototype.scrollIntoView = () => chamadas.rolagens++;
  window.print = () => chamadas.impressoes++;
  if (opcoes.semArmazenamento) {
    for (const area of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, area, {
        get() {
          throw new window.DOMException('bloqueado', 'SecurityError');
        },
      });
  }
  const { location } = window;
  definir('window', window);
  definir('document', window.document);
  definir('history', window.history);
  definir('Node', window.Node);
  definir('navigator', {
    clipboard: {
      writeText: async texto => {
        chamadas.copiado.push(texto);
      },
    },
  });
  definir('location', {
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
    reload: () => chamadas.recargas++,
  });
  for (const area of ['localStorage', 'sessionStorage'])
    Object.defineProperty(globalThis, area, { get: () => window[area], configurable: true });
  definir('fetch', async url => {
    chamadas.fetch.push(url);
    return opcoes.fetch
      ? opcoes.fetch(url)
      : { ok: true, status: 200, json: async () => structuredClone(opcoes.dados || banco) };
  });
  if (opcoes.antes) opcoes.antes(window);

  const pagina = `?pagina=${++contador}`;
  const importar = nome => import(`../../src/js/${nome}.mjs${pagina}`);
  for (const script of window.document.querySelectorAll('script[type="module"]'))
    await importar(/\/js\/([\w-]+)\.js/.exec(script.getAttribute('src'))[1]);
  await respirar();

  const $ = seletor => window.document.querySelector(seletor);
  const $$ = seletor => [...window.document.querySelectorAll(seletor)];
  return {
    window,
    document: window.document,
    chamadas,
    erros,
    importar,
    $,
    $$,
    texto: seletor => $(seletor).textContent.replace(/\s+/g, ' ').trim(),
    /** Botão ou link pelo texto exato. */
    botao: rotulo => $$('button, a').find(b => b.textContent.trim() === rotulo),
    guardado: chave => JSON.parse(window.localStorage.getItem(chave)),
    /** Scripts de outro domínio inseridos na página. */
    deTerceiros: () => $$('script[src^="http"]').map(s => s.src),
  };
}

/** Marca, na questão aberta, a alternativa certa ou uma errada. Devolve a questão. */
export function responder(tela, certo, questoes = banco.questoes) {
  const q = questoes.find(x => x.id === tela.$('.questao').dataset.id);
  const indice = certo ? q.correta : (q.correta + 1) % q.alternativas.length;
  tela.$(`.alt[data-original="${indice}"] input`).click();
  return q;
}
