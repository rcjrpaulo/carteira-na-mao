// Common entry: every page loads this module. It wires the privacy notice and the buttons that already
// come in the HTML, and loads the question bank for the screens that need it.
import { initErase, initConsent } from './privacy.mjs';

let bankPromise;
/** Loads the question bank (once per page). */
export function loadBank() {
  if (!bankPromise) {
    bankPromise = fetch(document.documentElement.dataset.bank).then(r => {
      if (!r.ok) throw new Error(`Failed to load the bank (${r.status})`);
      return r.json();
    });
  }
  return bankPromise;
}

function initCopy() {
  document.querySelectorAll('[data-copy]').forEach(button =>
    button.addEventListener('click', async () => {
      const target = document.querySelector(button.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        button.textContent = 'Chave copiada';
      } catch {
        button.textContent = 'Selecione e copie a chave';
      }
    })
  );
}

initConsent();
initErase();
initCopy();
