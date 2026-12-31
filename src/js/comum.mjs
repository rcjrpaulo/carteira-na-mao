// Entrada comum: toda página carrega este módulo. Liga o aviso de privacidade e os botões que já
// vêm no HTML, e carrega o banco de questões para as telas que precisam dele.
import { iniciarApagar, iniciarConsentimento } from './privacidade.mjs';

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
