// Questão com correção na hora (treino, minhas erradas, questão do dia, página da questão).
import { registrarResposta } from './nucleo.mjs';
import { lerEstado, gravarEstado } from './armazenamento.mjs';
import { el } from './dom.mjs';
import { cartaoQuestao } from './cartao-questao.mjs';

/**
 * opcoes: { banco, numero, total, slugPlaca, comLink, respostaSalva, aoResponder(acertou, estado, marcada), proximo: { rotulo, acao } }
 * Se respostaSalva (índice original) vier preenchida, a questão já aparece corrigida e nada é registrado de novo.
 */
export function questaoPratica(q, opcoes = {}) {
  const cartao = cartaoQuestao(q, {
    banco: opcoes.banco,
    numero: opcoes.numero,
    total: opcoes.total,
    slugPlaca: opcoes.slugPlaca,
    comLink: opcoes.comLink,
    marcada: opcoes.respostaSalva ?? null,
  });
  const acoes = el('div', { class: 'questao-acoes' });
  const confirmar = el('button', {
    class: 'botao',
    type: 'button',
    text: 'Confirmar resposta',
    disabled: true,
    dataset: { acao: 'confirmar' },
  });
  cartao.raiz.append(acoes);

  function mostrarProximo() {
    acoes.replaceChildren();
    if (opcoes.proximo) {
      const botao = el('button', {
        class: 'botao',
        type: 'button',
        text: opcoes.proximo.rotulo,
        dataset: { acao: 'proxima' },
        onClick: opcoes.proximo.acao,
      });
      acoes.append(botao);
    }
  }

  if (Number.isInteger(opcoes.respostaSalva)) {
    cartao.revelar(opcoes.respostaSalva);
    mostrarProximo();
    return cartao.raiz;
  }

  cartao.raiz.addEventListener('change', () => {
    confirmar.disabled = cartao.marcada() === null;
  });
  confirmar.addEventListener('click', () => {
    const marcada = cartao.marcada();
    if (marcada === null) return;
    const acertou = cartao.revelar(marcada);
    const estado = registrarResposta(lerEstado(), q.id, acertou);
    gravarEstado(estado);
    if (opcoes.aoResponder) opcoes.aoResponder(acertou, estado, marcada);
    mostrarProximo();
    const veredito = cartao.raiz.querySelector('.veredito');
    veredito.setAttribute('tabindex', '-1');
    veredito.focus();
  });
  acoes.append(confirmar, el('span', { class: 'suave', text: 'Escolha uma alternativa e confirme.' }));
  return cartao.raiz;
}
