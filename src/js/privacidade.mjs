// Privacidade: aviso de consentimento, serviços de terceiros e o botão de apagar os dados.
// Regra: sem escolha explícita da pessoa, nenhum serviço de terceiros é carregado.
// Os identificadores vêm do build (atributos data-ads e data-ga em <html>), nunca da URL.
import { dataCurta } from './nucleo.mjs';
import { normalizarConsentimento, sinaisDeConsentimento } from './dados-externos.mjs';
import { gravarJson, lerJson, limparArmazenamento } from './armazenamento.mjs';

const CHAVE_CONSENTIMENTO = 'cnm:consentimento';
const TERCEIROS = {
  ads: /^ca-pub-\d{10,20}$/.test(document.documentElement.dataset.ads || '')
    ? document.documentElement.dataset.ads
    : '',
  ga: /^G-[A-Z0-9]{4,20}$/.test(document.documentElement.dataset.ga || '') ? document.documentElement.dataset.ga : '',
};
const carregados = { ads: false, ga: false };

function lerConsentimento() {
  return normalizarConsentimento(lerJson(CHAVE_CONSENTIMENTO));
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

/** Apaga tudo o que o site guardou neste navegador, incluindo os cookies que o Google gravou aqui. */
export function apagarTudo() {
  limparArmazenamento();
  apagarCookiesDeTerceiros();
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

export function iniciarConsentimento() {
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
export function iniciarApagar() {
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
