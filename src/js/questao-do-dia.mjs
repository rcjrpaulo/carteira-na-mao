// Questão do dia: a mesma para todo mundo, escolhida pela data (fuso de Brasília).
import { questaoDoDia, dataBrasilISO } from './nucleo.mjs';
import { normalizarQuestaoDoDia } from './dados-externos.mjs';
import { carregarBanco } from './comum.mjs';
import { lerJson, gravarJson } from './armazenamento.mjs';
import { el, erroDeCarga, u, preencher } from './dom.mjs';
import { questaoPratica } from './pratica.mjs';

const CHAVE = 'cnm:qdd';
const raiz = document.getElementById('app-qdd');

carregarBanco()
  .then(banco => {
    const hoje = dataBrasilISO();
    const q = questaoDoDia(banco.questoes, hoje);
    const salvo = normalizarQuestaoDoDia(lerJson(CHAVE));
    const jaRespondeu =
      Boolean(salvo) && salvo.data === hoje && salvo.id === q.id && salvo.marcada < q.alternativas.length;
    const [ano, mes, dia] = hoje.split('-');
    const cartao = questaoPratica(q, {
      banco,
      respostaSalva: jaRespondeu ? salvo.marcada : null,
      aoResponder: (acertou, estado, marcada) => gravarJson(CHAVE, { data: hoje, id: q.id, marcada }),
    });
    preencher(
      raiz,
      el('p', { class: 'sobretitulo', id: 'qdd-data', dataset: { id: q.id }, text: `Questão de ${dia}/${mes}/${ano}` }),
      cartao,
      jaRespondeu ? el('p', { class: 'aviso', text: 'Você já respondeu a questão de hoje. Amanhã tem outra.' }) : null,
      el(
        'p',
        { class: 'acoes' },
        el('a', { class: 'botao botao-leve', href: u(`/treino/?m=${q.modulo}`), text: 'Treinar mais deste assunto' })
      )
    );
  })
  .catch(erro => erroDeCarga(raiz, erro));
