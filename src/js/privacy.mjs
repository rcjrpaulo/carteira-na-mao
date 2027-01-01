// Privacy: consent notice, third-party services and the button that erases the data.
// Rule: without an explicit choice from the person, no third-party service is loaded.
// The identifiers come from the build (data-ads and data-ga attributes on <html>), never from the URL.
import { shortDate } from './core.mjs';
import { normalizeConsent, consentSignals, CONSENT_VERSION } from './external-data.mjs';
import { writeJson, readJson, clearStorage } from './storage.mjs';

const CONSENT_KEY = 'cnm:consent';
const THIRD_PARTIES = {
  ads: /^ca-pub-\d{10,20}$/.test(document.documentElement.dataset.ads || '')
    ? document.documentElement.dataset.ads
    : '',
  ga: /^G-[A-Z0-9]{4,20}$/.test(document.documentElement.dataset.ga || '') ? document.documentElement.dataset.ga : '',
};
const loaded = { ads: false, ga: false };

function readConsent() {
  return normalizeConsent(readJson(CONSENT_KEY));
}

// Cookies that the Google services store on the site's domain when the person accepts.
const THIRD_PARTY_COOKIES = /^(_ga|_gid|_gat|_gcl|__gads|__gpi|__eoi|FCNEC|FCCDCF)/;
function eraseThirdPartyCookies() {
  try {
    const domains = ['', location.hostname, `.${location.hostname}`];
    for (const pair of document.cookie.split(';')) {
      const name = pair.split('=')[0].trim();
      if (!THIRD_PARTY_COOKIES.test(name)) continue;
      for (const domain of domains)
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ''}`;
    }
  } catch {
    /* no access to cookies: nothing to erase */
  }
}

/** Erases everything the site stored in this browser, including the cookies Google stored here. */
export function eraseAll() {
  clearStorage();
  eraseThirdPartyCookies();
}

function loadScript(src, attributes = {}) {
  const s = document.createElement('script');
  s.async = true;
  s.src = src;
  Object.entries(attributes).forEach(([k, v]) => s.setAttribute(k, v));
  document.head.append(s);
}

function gtag() {
  window.dataLayer.push(arguments);
}

/** Applies the choice: Consent Mode v2 (everything denied by default) and loads only what was accepted. */
function applyConsent(choice) {
  const ads = Boolean(THIRD_PARTIES.ads && choice?.ads);
  const ga = Boolean(THIRD_PARTIES.ga && choice?.ga);
  if (!ads && !ga) return;
  if (!window.dataLayer) {
    window.dataLayer = [];
    gtag('consent', 'default', consentSignals(null));
  }
  gtag('consent', 'update', consentSignals({ ads, ga }));
  if (ga && !loaded.ga) {
    loaded.ga = true;
    gtag('js', new Date());
    gtag('config', THIRD_PARTIES.ga);
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(THIRD_PARTIES.ga)}`);
  }
  if (ads && !loaded.ads) {
    const slots = document.querySelectorAll('.ad-slot');
    if (slots.length) {
      loaded.ads = true;
      loadScript(
        `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(THIRD_PARTIES.ads)}`,
        { crossorigin: 'anonymous' }
      );
      slots.forEach(slot => {
        slot.classList.add('active');
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      });
    }
  }
}

export function initConsent() {
  if (!THIRD_PARTIES.ads && !THIRD_PARTIES.ga) return;
  const box = document.getElementById('consent');
  if (!box) return;
  const details = box.querySelector('#consent-options');
  const mark = { ads: box.querySelector('#consent-ads'), ga: box.querySelector('#consent-ga') };
  const statusText = document.getElementById('preferences-status');

  function describe() {
    if (!statusText) return;
    const current = readConsent();
    const acceptedOrRefused = v => (v ? 'aceito' : 'recusado');
    statusText.textContent = current
      ? [
          THIRD_PARTIES.ads ? `Anúncios: ${acceptedOrRefused(current.ads)}.` : '',
          THIRD_PARTIES.ga ? `Estatísticas de visita: ${acceptedOrRefused(current.ga)}.` : '',
          `Escolha feita em ${shortDate(current.at)}.`,
        ]
          .filter(Boolean)
          .join(' ')
      : 'Você ainda não escolheu. Enquanto isso, nada de terceiros é carregado.';
  }

  function decide(ads, ga) {
    const previous = readConsent();
    const choice = {
      v: CONSENT_VERSION,
      ads: Boolean(ads && THIRD_PARTIES.ads),
      ga: Boolean(ga && THIRD_PARTIES.ga),
      at: Date.now(),
    };
    writeJson(CONSENT_KEY, choice);
    box.hidden = true;
    describe();
    const revoked =
      (loaded.ads && !choice.ads) ||
      (loaded.ga && !choice.ga) ||
      (previous && ((previous.ads && !choice.ads) || (previous.ga && !choice.ga)));
    if (revoked) {
      // Revocation: tells Google, erases the cookies and reloads the page without the scripts.
      if (window.dataLayer) gtag('consent', 'update', consentSignals(choice));
      eraseThirdPartyCookies();
      location.reload();
      return;
    }
    applyConsent(choice);
  }

  function open(withOptions) {
    const current = readConsent();
    // The first time the boxes come unchecked; afterwards, they show the choice the person made.
    if (mark.ads) mark.ads.checked = Boolean(current?.ads);
    if (mark.ga) mark.ga.checked = Boolean(current?.ga);
    if (details) details.hidden = !withOptions;
    box.hidden = false;
    // The first button in the HTML is "Salvar" (save), hidden with the options: focusing it does nothing.
    // The focus goes to "Recusar" (refuse), so that an accidental Enter never becomes an acceptance.
    (withOptions ? details?.querySelector('input') : box.querySelector('[data-consent="none"]'))?.focus();
  }

  box.querySelector('[data-consent="all"]')?.addEventListener('click', () => decide(true, true));
  box.querySelector('[data-consent="none"]')?.addEventListener('click', () => decide(false, false));
  box.querySelector('[data-consent="choose"]')?.addEventListener('click', () => open(true));
  box
    .querySelector('[data-consent="save"]')
    ?.addEventListener('click', () => decide(mark.ads?.checked, mark.ga?.checked));
  document
    .querySelectorAll('[data-open-preferences]')
    .forEach(button => button.addEventListener('click', () => open(true)));

  describe();
  const choice = readConsent();
  if (choice) applyConsent(choice);
  else open(false);
}

/** "Apagar meus dados deste aparelho" (erase my data from this device) buttons that already come in the HTML (privacy policy). */
export function initErase() {
  document.querySelectorAll('[data-erase-data]').forEach(button =>
    button.addEventListener('click', () => {
      const notice = document.getElementById(button.dataset.eraseData);
      if (button.dataset.confirmed !== 'yes') {
        button.dataset.confirmed = 'yes';
        button.textContent = 'Confirmar: apagar tudo deste aparelho';
        if (notice)
          notice.textContent =
            'Isso apaga seu progresso, suas erradas, o histórico de simulados e a sua escolha de privacidade. Não dá para desfazer.';
        return;
      }
      eraseAll();
      button.disabled = true;
      button.textContent = 'Dados apagados';
      if (notice) notice.textContent = 'Pronto. Tudo o que o site tinha guardado neste aparelho foi apagado.';
    })
  );
}
