// Minhas erradas: repetição espaçada simples do que a pessoa errou.
import { erradasDevidas, proximaRevisao, ACERTOS_PARA_DOMINAR, dataCurta } from './nucleo.mjs';
import { carregarBanco } from './comum.mjs';
import { lerEstado } from './armazenamento.mjs';
import { el, limpar, erroDeCarga, u, preencher } from './dom.mjs';
import { questaoPratica } from './pratica.mjs';

const raiz = document.getElementById('app-erradas');
let banco;

function quando(ms) {
  const dias = Math.ceil((ms - Date.now()) / 86400000);
  if (dias <= 0) return 'hoje';
  if (dias === 1) return 'amanhã';
  return `em ${dias} dias (${dataCurta(ms)})`;
}

function listaVazia() {
  return el(
    'div',
    { class: 'painel', id: 'erradas-vazia' },
    el('h2', { text: 'Sua lista está vazia' }),
    el('p', {
      text: 'Quando você errar uma questão em um simulado, no treino ou na questão do dia, ela aparece aqui para revisão.',
    }),
    el(
      'p',
      { class: 'acoes' },
      el('a', { class: 'botao', href: u('/simulado/'), text: 'Fazer um simulado' }),
      el('a', { class: 'botao botao-leve', href: u('/treino/'), text: 'Treinar por assunto' })
    )
  );
}

function resumoDaLista(existentes, devidas, proxima) {
  return el(
    'div',
    { class: 'painel', id: 'erradas-resumo' },
    el(
      'dl',
      { class: 'numeros' },
      el('div', {}, el('dt', { text: 'Na lista' }), el('dd', { id: 'erradas-total', text: String(existentes.length) })),
      el(
        'div',
        {},
        el('dt', { text: 'Para revisar agora' }),
        el('dd', { id: 'erradas-devidas', text: String(devidas.length) })
      )
    ),
    devidas.length
      ? el(
          'p',
          { class: 'acoes' },
          el('button', {
            class: 'botao botao-grande',
            type: 'button',
            id: 'revisar-erradas',
            text: `Revisar ${devidas.length} ${devidas.length === 1 ? 'questão' : 'questões'}`,
            onClick: () => sessao(devidas),
          })
        )
      : el(
          'div',
          {},
          el('p', {
            text: `Nada para revisar agora. A próxima revisão fica disponível ${quando(proxima)}. O intervalo ajuda a fixar o conteúdo.`,
          }),
          el(
            'p',
            { class: 'acoes' },
            el('button', {
              class: 'botao botao-leve',
              type: 'button',
              id: 'revisar-mesmo-assim',
              text: 'Revisar mesmo assim',
              onClick: () => sessao(existentes),
            })
          )
        )
  );
}

function painel() {
  const estado = lerEstado();
  const existentes = Object.keys(estado.erradas).filter(id => banco.questoes.some(q => q.id === id));
  const devidas = erradasDevidas(estado).filter(id => existentes.includes(id));
  limpar(raiz);
  if (!existentes.length) {
    raiz.append(listaVazia());
    return;
  }
  raiz.append(
    resumoDaLista(existentes, devidas, proximaRevisao(estado)),
    el('h2', { text: 'Questões na lista' }),
    el(
      'ul',
      { class: 'lista-questoes' },
      existentes.map(id => {
        const q = banco.questoes.find(x => x.id === id);
        const item = estado.erradas[id];
        return el(
          'li',
          {},
          el('a', { href: u(`/questoes/${id}/`), text: q.enunciado }),
          el('span', {
            class: 'suave',
            text: ` · ${item.s} de ${ACERTOS_PARA_DOMINAR} acertos seguidos · próxima revisão ${quando(item.d)}`,
          })
        );
      })
    )
  );
}

function sessao(ids) {
  let indice = 0;
  const placar = { certas: 0, sairam: 0 };
  function mostrar() {
    const q = banco.questoes.find(x => x.id === ids[indice]);
    const ultima = indice === ids.length - 1;
    const antes = lerEstado().erradas[q.id];
    const nota = el('p', {
      class: 'suave',
      text: antes ? `Acertos seguidos nesta questão: ${antes.s} de ${ACERTOS_PARA_DOMINAR}.` : '',
    });
    const cartao = questaoPratica(q, {
      banco,
      numero: indice + 1,
      total: ids.length,
      aoResponder: (acertou, estado) => {
        const depois = estado.erradas[q.id];
        if (acertou) placar.certas++;
        if (!depois) {
          placar.sairam++;
          nota.textContent = `${ACERTOS_PARA_DOMINAR} acertos seguidos: esta questão saiu da sua lista.`;
        } else if (acertou) {
          nota.textContent = `Acertos seguidos: ${depois.s} de ${ACERTOS_PARA_DOMINAR}. Ela volta ${quando(depois.d)}.`;
        } else {
          nota.textContent = 'A contagem de acertos seguidos desta questão voltou para zero.';
        }
      },
      proximo: {
        rotulo: ultima ? 'Concluir revisão' : 'Próxima questão',
        acao: () => {
          indice++;
          ultima ? fim() : mostrar();
        },
      },
    });
    preencher(raiz, el('p', { class: 'sobretitulo', text: 'Revisão das erradas' }), cartao, nota);
    cartao.querySelector('.enunciado').focus();
  }
  function fim() {
    preencher(
      raiz,
      el(
        'div',
        { class: 'painel', id: 'erradas-fim' },
        el('h2', { tabindex: '-1', text: 'Revisão concluída' }),
        el('p', {
          text: `Você acertou ${placar.certas} de ${ids.length}. ${placar.sairam} ${placar.sairam === 1 ? 'questão saiu' : 'questões saíram'} da lista.`,
        }),
        el(
          'p',
          { class: 'acoes' },
          el('button', { class: 'botao', type: 'button', text: 'Ver minha lista', onClick: painel }),
          el('a', { class: 'botao botao-leve', href: u('/simulado/'), text: 'Fazer um simulado' })
        )
      )
    );
    raiz.querySelector('h2').focus();
  }
  mostrar();
}

carregarBanco()
  .then(dados => {
    banco = dados;
    painel();
  })
  .catch(erro => erroDeCarga(raiz, erro));
