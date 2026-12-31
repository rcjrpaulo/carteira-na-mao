// Código comum do navegador: armazenamento local, carga do banco, cartão de questão
// e os blocos opcionais (consentimento, anúncios, botão de copiar).
import {
  normalizarEstado,
  estadoInicial,
  embaralhar,
  atributoSeguro,
  normalizarConsentimento,
  sinaisDeConsentimento,
} from './nucleo.mjs';

export const BASE = document.documentElement.dataset.base || '';
export const u = caminho => BASE + caminho;
export const LETRAS = ['A', 'B', 'C', 'D', 'E'];
export const DIFICULDADE = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };

const CHAVE_ESTADO = 'cnm:v1';
const CHAVE_CONSENTIMENTO = 'cnm:consentimento';
const PREFIXO = 'cnm:';
const TAMANHO_MAXIMO = 2_000_000; // nada que o site grava chega perto disso

export function lerJson(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto && bruto.length <= TAMANHO_MAXIMO ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}
export function gravarJson(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}
export function removerChave(chave) {
  try {
    localStorage.removeItem(chave);
  } catch {
    /* navegador sem armazenamento: segue sem guardar */
  }
}
export function lerEstado() {
  const bruto = lerJson(CHAVE_ESTADO);
  return bruto ? normalizarEstado(bruto) : estadoInicial();
}
export function gravarEstado(estado) {
  return gravarJson(CHAVE_ESTADO, estado);
}
// Cookies que os serviços do Google gravam no domínio do site quando a pessoa aceita.
const COOKIES_DE_TERCEIROS = /^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC|FCCDCF)/;
function apagarCookiesDeTerceiros() {
  try {
    const dominios = ['', location.hostname, `.${location.hostname}`];
    for (const par of document.cookie.split(';')) {
      const nome = par.split('=')[0].trim();
      if (!COOKIES_DE_TERCEIROS.test(nome)) continue;
      for (const dominio of dominios)
        document.cookie = `${nome}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${dominio ? `; domain=${dominio}` : ''}`;
    }
  } catch {
    /* sem acesso a cookies: nada a apagar */
  }
}
/**
 * Apaga tudo o que o site guardou neste navegador: progresso, simulado em andamento,
 * questão do dia e a escolha de privacidade. Só mexe nas chaves do próprio site (prefixo
 * "cnm:"), porque outros sites publicados no mesmo domínio dividem o mesmo armazenamento.
 */
export function apagarTudo() {
  for (const area of ['localStorage', 'sessionStorage']) {
    try {
      const armazenamento = window[area];
      Object.keys(armazenamento)
        .filter(k => k.startsWith(PREFIXO))
        .forEach(k => armazenamento.removeItem(k));
    } catch {
      /* nada a apagar */
    }
  }
  apagarCookiesDeTerceiros();
}

let promessaBanco;
/** Carrega o banco de questões (uma vez por página). */
export function carregarBanco() {
  if (!promessaBanco) {
    promessaBanco = fetch(document.documentElement.dataset.banco).then(r => {
      if (!r.ok) throw new Error(`Falha ao carregar o banco (${r.status})`);
      return r.json();
    });
  }
  return promessaBanco;
}

/**
 * Cria um elemento. attrs: class, text, on<Evento> (função), dataset e atributos da lista
 * permitida em nucleo.mjs. Texto entra sempre como texto (textContent), nunca como HTML;
 * href e src só aceitam endereços internos do site.
 */
export function el(tag, attrs = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(attrs || {})) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave === 'class') no.className = valor;
    else if (chave === 'text') no.textContent = valor;
    else if (chave === 'dataset') for (const [k, v] of Object.entries(valor)) no.dataset[k] = String(v);
    else if (chave === 'estilo')
      for (const [prop, v] of Object.entries(valor)) no.style.setProperty(prop, String(v)); // CSSOM: permitido pela CSP, ao contrário do atributo style
    else if (chave.startsWith('on') && typeof valor === 'function')
      no.addEventListener(chave.slice(2).toLowerCase(), valor);
    else if (!atributoSeguro(chave, valor, BASE)) console.warn(`Atributo recusado: ${chave}`);
    else if (valor === true) no.setAttribute(chave, '');
    else no.setAttribute(chave, String(valor));
  }
  for (const filho of filhos.flat(Infinity)) {
    if (filho === null || filho === undefined || filho === false) continue;
    no.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return no;
}

export function limpar(no) {
  while (no.firstChild) no.removeChild(no.firstChild);
  return no;
}

export function erroDeCarga(raiz, erro) {
  limpar(raiz).append(
    el('p', {
      class: 'aviso',
      text: 'Não foi possível carregar as questões. Verifique a conexão e recarregue a página.',
    })
  );
  console.error(erro);
}

let contadorNomes = 0;

/**
 * Cartão de questão.
 * opcoes: { banco, ordem?, marcada?, numero?, total?, aoMarcar?, comLink? }
 * Devolve { raiz, marcada(), revelar(), ordem }.
 * As alternativas aparecem na ordem `ordem` (posição na tela -> índice original); o valor
 * de cada opção é sempre o índice ORIGINAL, que é o que a correção usa.
 */
export function cartaoQuestao(q, opcoes = {}) {
  const { banco, numero, total, aoMarcar, comLink = true } = opcoes;
  const ordem = opcoes.ordem || embaralhar(q.alternativas.map((_, i) => i));
  const nome = `alt-${q.id}-${++contadorNomes}`;
  const modulo = banco?.modulos.find(m => m.id === q.modulo);
  const tema = modulo?.temas.find(t => t.id === q.tema);
  const placa = q.placa ? banco?.placas.find(p => p.codigo === q.placa) : null;
  const slugPlaca = placa ? placa.slug : opcoes.slugPlaca;

  const rotulos = ordem.map((original, posicao) => {
    const entrada = el('input', { type: 'radio', name: nome, value: String(original) });
    if (opcoes.marcada === original) entrada.checked = true;
    entrada.addEventListener('change', () => aoMarcar && aoMarcar(original));
    return el(
      'label',
      { class: 'alt', dataset: { original: String(original) } },
      entrada,
      el('span', { class: 'alt-letra', 'aria-hidden': 'true', text: LETRAS[posicao] }),
      el(
        'span',
        { class: 'alt-texto' },
        el('span', { class: 'so-leitor', text: `Alternativa ${LETRAS[posicao]}: ` }),
        q.alternativas[original]
      )
    );
  });
  const gabarito = el('div', { class: 'gabarito', hidden: true });
  const meta = [
    numero ? `Questão ${numero}${total ? ` de ${total}` : ''}` : null,
    modulo?.nome,
    tema?.nome,
    DIFICULDADE[q.dificuldade],
  ]
    .filter(Boolean)
    .join(' · ');
  const raiz = el(
    'article',
    { class: 'questao', dataset: { id: q.id } },
    el('p', { class: 'questao-meta', text: meta }),
    el('h2', { class: 'enunciado', tabindex: '-1', text: q.enunciado }),
    slugPlaca
      ? el(
          'p',
          { class: 'questao-placa' },
          el('img', {
            src: u(`/assets/placas/${slugPlaca}.svg`),
            alt: 'Imagem da placa citada na questão',
            width: '152',
            height: '152',
          })
        )
      : null,
    el(
      'fieldset',
      { class: 'alternativas' },
      el('legend', { class: 'so-leitor', text: 'Escolha uma alternativa' }),
      rotulos
    ),
    gabarito
  );

  function marcada() {
    const escolhido = raiz.querySelector('input:checked');
    return escolhido ? Number(escolhido.value) : null;
  }

  function revelar(resposta = marcada()) {
    const acertou = resposta === q.correta;
    raiz.dataset.revelada = 'sim';
    raiz.dataset.acertou = acertou ? 'sim' : 'nao';
    for (const rotulo of rotulos) {
      const original = Number(rotulo.dataset.original);
      rotulo.querySelector('input').disabled = true;
      const texto = rotulo.querySelector('.alt-texto');
      if (original === q.correta) {
        rotulo.classList.add('alt-certa');
        texto.append(
          el('span', { class: 'alt-marca', text: resposta === original ? 'Correta · sua resposta' : 'Correta' })
        );
      } else if (original === resposta) {
        rotulo.classList.add('alt-errada');
        texto.append(el('span', { class: 'alt-marca', text: 'Sua resposta' }));
      }
    }
    const posicaoCorreta = ordem.indexOf(q.correta);
    limpar(gabarito).append(
      el('p', {
        class: `veredito ${acertou ? 'certo' : 'errado'}`,
        text: resposta === null ? 'Você deixou em branco.' : acertou ? 'Você acertou.' : 'Você errou.',
      }),
      el(
        'p',
        {},
        el('strong', { text: 'Resposta correta: ' }),
        `${LETRAS[posicaoCorreta]}) ${q.alternativas[q.correta]}`
      ),
      el('p', { text: q.explicacao }),
      el('p', { class: 'base-legal' }, el('strong', { text: 'Base legal: ' }), q.base),
      comLink
        ? el('p', { class: 'suave' }, el('a', { href: u(`/questoes/${q.id}/`), text: `Página da questão ${q.id}` }))
        : null
    );
    gabarito.hidden = false;
    return acertou;
  }

  return { raiz, marcada, revelar, ordem };
}

/** Lê os parâmetros da URL. */
export function parametros() {
  return new URLSearchParams(location.search);
}

export function dataCurta(ms) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms));
}

// ---------------------------------------------------------------- privacidade e terceiros
// Regra: sem escolha explícita da pessoa, nenhum serviço de terceiros é carregado.
// Os identificadores vêm do build (atributos data-ads e data-ga em <html>), nunca da URL.
const TERCEIROS = {
  ads: /^ca-pub-\d{10,20}$/.test(document.documentElement.dataset.ads || '')
    ? document.documentElement.dataset.ads
    : '',
  ga: /^G-[A-Z0-9]{4,20}$/.test(document.documentElement.dataset.ga || '') ? document.documentElement.dataset.ga : '',
};
const carregados = { ads: false, ga: false };

export function lerConsentimento() {
  return normalizarConsentimento(lerJson(CHAVE_CONSENTIMENTO));
}

function carregarScript(src, atributos = {}) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  Object.entries(atributos).forEach(([k, v]) => s.setAttribute(k, v));
  document.head.append(s);
}

function gtag() {
  window.dataLayer.push(arguments);
}

/** Aplica a escolha: Consent Mode v2 (padrão tudo negado) e carga só do que foi aceito. */
function aplicarConsentimento(escolha) {
  const ads = Boolean(TERCEIROS.ads && escolha?.ads);
  const ga = Boolean(TERCEIROS.ga && escolha?.ga);
  if (!ads && !ga) return;
  if (!window.dataLayer) {
    window.dataLayer = [];
    gtag('consent', 'default', sinaisDeConsentimento(null));
  }
  gtag('consent', 'update', sinaisDeConsentimento({ ads, ga }));
  if (ga && !carregados.ga) {
    carregados.ga = true;
    gtag('js', new Date());
    gtag('config', TERCEIROS.ga);
    carregarScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(TERCEIROS.ga)}`);
  }
  if (ads && !carregados.ads) {
    const vagas = document.querySelectorAll('.ad-slot');
    if (vagas.length) {
      carregados.ads = true;
      carregarScript(
        `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(TERCEIROS.ads)}`,
        { crossorigin: 'anonymous' }
      );
      vagas.forEach(vaga => {
        vaga.classList.add('ativo');
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      });
    }
  }
}

function iniciarConsentimento() {
  if (!TERCEIROS.ads && !TERCEIROS.ga) return;
  const caixa = document.getElementById('consentimento');
  if (!caixa) return;
  const detalhes = caixa.querySelector('#consentimento-opcoes');
  const marca = { ads: caixa.querySelector('#consentir-ads'), ga: caixa.querySelector('#consentir-ga') };
  const estadoTexto = document.getElementById('preferencias-estado');

  function descrever() {
    if (!estadoTexto) return;
    const atual = lerConsentimento();
    const sn = v => (v ? 'aceito' : 'recusado');
    estadoTexto.textContent = atual
      ? [
          TERCEIROS.ads ? `Anúncios: ${sn(atual.ads)}.` : '',
          TERCEIROS.ga ? `Estatísticas de visita: ${sn(atual.ga)}.` : '',
          `Escolha feita em ${dataCurta(atual.em)}.`,
        ]
          .filter(Boolean)
          .join(' ')
      : 'Você ainda não escolheu. Enquanto isso, nada de terceiros é carregado.';
  }

  function decidir(ads, ga) {
    const anterior = lerConsentimento();
    const escolha = { v: 1, ads: Boolean(ads && TERCEIROS.ads), ga: Boolean(ga && TERCEIROS.ga), em: Date.now() };
    gravarJson(CHAVE_CONSENTIMENTO, escolha);
    caixa.hidden = true;
    descrever();
    const revogou =
      (carregados.ads && !escolha.ads) ||
      (carregados.ga && !escolha.ga) ||
      (anterior && ((anterior.ads && !escolha.ads) || (anterior.ga && !escolha.ga)));
    if (revogou) {
      // Revogação: avisa o Google, apaga os cookies e recarrega a página sem os scripts.
      if (window.dataLayer) gtag('consent', 'update', sinaisDeConsentimento(escolha));
      apagarCookiesDeTerceiros();
      location.reload();
      return;
    }
    aplicarConsentimento(escolha);
  }

  function abrir(comOpcoes) {
    const atual = lerConsentimento();
    // Na primeira vez as caixas vêm desmarcadas; depois, mostram a escolha que a própria pessoa fez.
    if (marca.ads) marca.ads.checked = Boolean(atual?.ads);
    if (marca.ga) marca.ga.checked = Boolean(atual?.ga);
    if (detalhes) detalhes.hidden = !comOpcoes;
    caixa.hidden = false;
    // O primeiro botão do HTML é o "Salvar", escondido com as opções: focar nele não faz nada.
    // O foco vai para "Recusar", para um Enter sem querer nunca virar aceite.
    (comOpcoes ? detalhes?.querySelector('input') : caixa.querySelector('[data-consentir="nada"]'))?.focus();
  }

  caixa.querySelector('[data-consentir="tudo"]')?.addEventListener('click', () => decidir(true, true));
  caixa.querySelector('[data-consentir="nada"]')?.addEventListener('click', () => decidir(false, false));
  caixa.querySelector('[data-consentir="escolher"]')?.addEventListener('click', () => abrir(true));
  caixa
    .querySelector('[data-consentir="salvar"]')
    ?.addEventListener('click', () => decidir(marca.ads?.checked, marca.ga?.checked));
  document
    .querySelectorAll('[data-abrir-preferencias]')
    .forEach(botao => botao.addEventListener('click', () => abrir(true)));

  descrever();
  const escolha = lerConsentimento();
  if (escolha) aplicarConsentimento(escolha);
  else abrir(false);
}

/** Botões "Apagar meus dados deste aparelho" que já vêm no HTML (política de privacidade). */
function iniciarApagar() {
  document.querySelectorAll('[data-apagar-dados]').forEach(botao =>
    botao.addEventListener('click', () => {
      const aviso = document.getElementById(botao.dataset.apagarDados);
      if (botao.dataset.confirmado !== 'sim') {
        botao.dataset.confirmado = 'sim';
        botao.textContent = 'Confirmar: apagar tudo deste aparelho';
        if (aviso)
          aviso.textContent =
            'Isso apaga seu progresso, suas erradas, o histórico de simulados e a sua escolha de privacidade. Não dá para desfazer.';
        return;
      }
      apagarTudo();
      botao.disabled = true;
      botao.textContent = 'Dados apagados';
      if (aviso) aviso.textContent = 'Pronto. Tudo o que o site tinha guardado neste aparelho foi apagado.';
    })
  );
}

function iniciarCopiar() {
  document.querySelectorAll('[data-copiar]').forEach(botao =>
    botao.addEventListener('click', async () => {
      const alvo = document.querySelector(botao.dataset.copiar);
      if (!alvo) return;
      try {
        await navigator.clipboard.writeText(alvo.textContent.trim());
        botao.textContent = 'Chave copiada';
      } catch {
        botao.textContent = 'Selecione e copie a chave';
      }
    })
  );
}

iniciarConsentimento();
iniciarApagar();
iniciarCopiar();
