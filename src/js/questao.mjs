// Página de uma questão: troca a lista estática por uma versão interativa, com as alternativas embaralhadas.
import { el } from './comum.mjs';
import { questaoPratica } from './pratica.mjs';

const bloco = document.getElementById('questao-interativa');
const dados = document.getElementById('dados-questao');
if (bloco && dados) {
  const { q, placa } = JSON.parse(dados.textContent);
  const cartao = questaoPratica(q, { slugPlaca: placa ? placa.slug : null, comLink: false });
  // O enunciado já é o título da página; no cartão ele fica só para leitores de tela.
  cartao.querySelector('.enunciado').classList.add('so-leitor');
  cartao.querySelector('.questao-meta').textContent = 'Responda antes de ver a explicação';
  bloco.replaceChildren(cartao, el('p', { class: 'suave', text: 'A ordem das alternativas muda a cada visita.' }));
}
