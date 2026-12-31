// Quiz de placas: mostra o desenho, a pessoa escolhe o nome.
import { opcoesQuizPlaca, sortearPlacasQuiz, percentual } from './nucleo.mjs';
import { carregarBanco } from './comum.mjs';
import { lerEstado, gravarEstado } from './armazenamento.mjs';
import { el, erroDeCarga, u, preencher } from './dom.mjs';

const RODADA = 10;
const raiz = document.getElementById('app-placas');
let banco;

function inicio() {
  const estado = lerEstado();
  preencher(
    raiz,
    el(
      'div',
      { class: 'painel' },
      el('h2', { text: 'Reconheça a placa' }),
      el('p', {
        text: `${RODADA} placas sorteadas entre as ${banco.placas.filter(p => !p.exemplo).length} do catálogo.`,
      }),
      estado.placas.r
        ? el('p', {
            class: 'suave',
            id: 'placas-historico',
            text: `Seu histórico no quiz: ${estado.placas.a} acertos em ${estado.placas.r} placas (${percentual(estado.placas.a, estado.placas.r)}%).`,
          })
        : null,
      el(
        'p',
        { class: 'acoes' },
        el('button', {
          class: 'botao botao-grande',
          type: 'button',
          id: 'comecar-quiz',
          text: 'Começar',
          onClick: rodada,
        })
      )
    )
  );
}

function registrarNoHistorico(acertou) {
  const estado = lerEstado();
  estado.placas = { r: estado.placas.r + 1, a: estado.placas.a + (acertou ? 1 : 0) };
  gravarEstado(estado);
}

/** Trava os botões e destaca a placa certa e a escolhida por engano. */
function corrigirBotoes(botoes, placa, escolhida) {
  botoes.forEach(b => {
    b.disabled = true;
    if (b.dataset.codigo === placa.codigo) b.classList.add('certa');
    else if (b.dataset.codigo === escolhida.codigo) b.classList.add('errada');
  });
}

const imagemDaPlaca = placa =>
  el(
    'div',
    { class: 'quiz-placa' },
    el('img', {
      src: u(`/assets/placas/${placa.slug}.svg`),
      alt: 'Placa de trânsito a identificar',
      width: '176',
      height: '176',
    })
  );

function telaFinal(placas, certas, erradas) {
  preencher(
    raiz,
    el(
      'div',
      { class: 'painel', id: 'quiz-fim' },
      el('h2', { tabindex: '-1', text: 'Rodada concluída' }),
      el(
        'p',
        { class: 'resultado-nota' },
        el('strong', { id: 'quiz-acertos', text: String(certas) }),
        ` de ${placas.length} placas`
      ),
      erradas.length
        ? el(
            'div',
            {},
            el('p', { text: 'Vale rever estas:' }),
            el(
              'ul',
              {},
              erradas.map(p => el('li', {}, el('a', { href: u(`/placas/${p.slug}/`), text: `${p.codigo}, ${p.nome}` })))
            )
          )
        : el('p', { text: 'Você reconheceu todas.' }),
      el(
        'p',
        { class: 'acoes' },
        el('button', { class: 'botao', type: 'button', text: 'Jogar de novo', onClick: rodada }),
        el('a', { class: 'botao botao-leve', href: u('/placas/'), text: 'Ver o catálogo' })
      )
    )
  );
  raiz.querySelector('h2').focus();
}

function rodada() {
  const placas = sortearPlacasQuiz(banco.placas, RODADA);
  const candidatas = banco.placas.filter(p => !p.exemplo);
  let indice = 0;
  let certas = 0;
  const erradas = [];

  function mostrar() {
    const placa = placas[indice];
    const opcoes = opcoesQuizPlaca(placa, candidatas);
    const retorno = el('div', { class: 'gabarito', hidden: true });
    const botoes = opcoes.map(op =>
      el('button', { type: 'button', dataset: { codigo: op.codigo }, text: op.nome, onClick: () => responder(op) })
    );
    function responder(escolhida) {
      const acertou = escolhida.codigo === placa.codigo;
      if (acertou) certas++;
      else erradas.push(placa);
      registrarNoHistorico(acertou);
      corrigirBotoes(botoes, placa, escolhida);
      const ultima = indice === placas.length - 1;
      const seguir = el('button', {
        class: 'botao',
        type: 'button',
        id: 'quiz-proxima',
        text: ultima ? 'Ver o resultado' : 'Próxima placa',
        onClick: () => {
          indice++;
          ultima ? telaFinal(placas, certas, erradas) : mostrar();
        },
      });
      retorno.append(
        el('p', {
          class: `veredito ${acertou ? 'certo' : 'errado'}`,
          tabindex: '-1',
          text: acertou ? 'Você acertou.' : 'Você errou.',
        }),
        el('p', {}, el('strong', { text: `${placa.codigo}, ${placa.nome}. ` }), placa.significado),
        el(
          'p',
          { class: 'questao-acoes' },
          seguir,
          el('a', { href: u(`/placas/${placa.slug}/`), text: 'Ver a página da placa' })
        )
      );
      retorno.hidden = false;
      retorno.querySelector('.veredito').focus();
    }
    preencher(
      raiz,
      el(
        'div',
        { class: 'questao', dataset: { codigo: placa.codigo } },
        el('p', {
          class: 'questao-meta',
          text: `Placa ${indice + 1} de ${placas.length} · ${certas} ${certas === 1 ? 'acerto' : 'acertos'}`,
        }),
        el('h2', { class: 'enunciado', tabindex: '-1', text: 'Qual é o nome desta placa?' }),
        imagemDaPlaca(placa),
        el('div', { class: 'quiz-opcoes' }, botoes),
        retorno
      )
    );
    raiz.querySelector('.enunciado').focus();
  }

  mostrar();
}

carregarBanco()
  .then(dados => {
    banco = dados;
    inicio();
  })
  .catch(erro => erroDeCarga(raiz, erro));
