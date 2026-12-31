// Simulado completo no formato da prova: sorteio equilibrado, relógio, correção e revisão.
import {
  sortearSimulado,
  ordemAlternativas,
  corrigir,
  registrarResposta,
  registrarSimulado,
  formatarTempo,
  percentual,
} from './nucleo.mjs';
import { normalizarSimulado } from './dados-externos.mjs';
import { carregarBanco } from './comum.mjs';
import { lerEstado, gravarEstado, lerJson, gravarJson, removerChave } from './armazenamento.mjs';
import { el, limpar, erroDeCarga } from './dom.mjs';
import { cartaoQuestao } from './cartao-questao.mjs';
import { mostrarResultado } from './simulado-resultado.mjs';

const CHAVE = 'cnm:simulado';
const raiz = document.getElementById('app-simulado');
let banco;
let sim; // { ids, ordens, respostas, fim, limite, atual, inicio }
let relogio;

const questaoPorId = id => banco.questoes.find(q => q.id === id);
const salvar = () => gravarJson(CHAVE, sim);

function telaInicial() {
  clearInterval(relogio);
  // O que vem do armazenamento só é usado depois de conferido contra o banco atual.
  const bruto = lerJson(CHAVE);
  const salvo = normalizarSimulado(bruto, new Map(banco.questoes.map(q => [q.id, q.alternativas.length])));
  const valido = Boolean(salvo);
  if (bruto && !valido) removerChave(CHAVE);
  const dobro = el('input', { type: 'checkbox', id: 'tempo-dobro' });
  const { prova } = banco;
  limpar(raiz).append(
    valido
      ? el(
          'div',
          { class: 'painel' },
          el('h2', { text: 'Você tem um simulado em andamento' }),
          el('p', {
            text: `${Object.keys(salvo.respostas).length} de ${salvo.ids.length} questões respondidas. Restam ${formatarTempo((salvo.fim - Date.now()) / 1000)}. O relógio continuou correndo enquanto você esteve fora.`,
          }),
          el(
            'p',
            { class: 'acoes' },
            el('button', {
              class: 'botao',
              type: 'button',
              id: 'continuar-simulado',
              text: 'Continuar',
              onClick: () => {
                sim = salvo;
                telaProva();
              },
            }),
            el('button', {
              class: 'botao botao-leve',
              type: 'button',
              text: 'Descartar e começar outro',
              onClick: () => {
                removerChave(CHAVE);
                telaInicial();
              },
            })
          )
        )
      : null,
    el(
      'div',
      { class: 'painel' },
      el('h2', { text: valido ? 'Ou comece um novo' : 'Pronto para começar?' }),
      el('p', {
        text: `${prova.questoes} questões, ${prova.minutos} minutos, ${prova.acertos} acertos para passar. A correção aparece só no fim.`,
      }),
      el(
        'div',
        { class: 'opcao-linha' },
        dobro,
        el('label', {
          for: 'tempo-dobro',
          text: `Tempo em dobro (${prova.minutos * 2} minutos), para quem tem direito a tempo ampliado na prova: dislexia, TDAH ou TEA.`,
        })
      ),
      el(
        'p',
        { class: 'acoes' },
        el('button', {
          class: 'botao botao-grande',
          type: 'button',
          id: 'comecar-simulado',
          text: 'Começar o simulado',
          onClick: () => comecar(dobro.checked),
        })
      )
    )
  );
}

function comecar(tempoDobro) {
  const { prova } = banco;
  const sorteadas = sortearSimulado(banco.questoes, prova.distribuicao);
  const limite = prova.minutos * 60 * (tempoDobro ? 2 : 1);
  sim = {
    ids: sorteadas.map(q => q.id),
    ordens: Object.fromEntries(sorteadas.map(q => [q.id, ordemAlternativas(q)])),
    respostas: {},
    inicio: Date.now(),
    fim: Date.now() + limite * 1000,
    limite,
    atual: 0,
  };
  salvar();
  telaProva();
}

/** Botões numerados para pular de questão em questão. Devolve { raiz, atualizar }. */
function criarMapa(irPara) {
  const mapa = el('ol', { class: 'mapa', 'aria-label': 'Ir para a questão' });
  const botoes = sim.ids.map((id, i) => {
    const b = el('button', {
      type: 'button',
      text: String(i + 1),
      'aria-label': `Questão ${i + 1}`,
      onClick: () => irPara(i, true),
    });
    mapa.append(el('li', {}, b));
    return b;
  });
  function atualizar() {
    botoes.forEach((b, i) => {
      const feita = sim.ids[i] in sim.respostas;
      b.classList.toggle('respondida', feita);
      b.setAttribute('aria-label', `Questão ${i + 1}${feita ? ', respondida' : ', em branco'}`);
      if (i === sim.atual) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
  }
  return { raiz: mapa, atualizar };
}

/** Barra fixa com a posição, o relógio e a linha de progresso. Devolve { raiz, atualizar, tique }. */
function criarBarra(total) {
  const mostrador = el('span', { class: 'relogio', role: 'timer', 'aria-label': 'Tempo restante' });
  const contagem = el('span', {});
  const linha = el('span', {});
  return {
    raiz: el('div', { class: 'barra-prova' }, contagem, mostrador, el('div', { class: 'progresso-linha' }, linha)),
    atualizar() {
      const respondidas = Object.keys(sim.respostas).length;
      contagem.textContent = `Questão ${sim.atual + 1} de ${total} · ${respondidas} respondidas`;
      linha.style.width = `${percentual(respondidas, total)}%`;
    },
    tique() {
      const resta = Math.round((sim.fim - Date.now()) / 1000);
      mostrador.textContent = formatarTempo(resta);
      mostrador.classList.toggle('acabando', resta <= 300);
      if (resta <= 0) finalizar(true);
    },
  };
}

function botoesDeNavegacao(ultima, irPara, pedirFim) {
  return el(
    'div',
    { class: 'navegacao-prova' },
    el('button', {
      class: 'botao botao-leve',
      type: 'button',
      id: 'anterior',
      text: 'Anterior',
      disabled: sim.atual === 0,
      onClick: () => irPara(sim.atual - 1, true),
    }),
    !ultima
      ? el('button', {
          class: 'botao',
          type: 'button',
          id: 'proxima',
          text: 'Próxima',
          onClick: () => irPara(sim.atual + 1, true),
        })
      : el('button', {
          class: 'botao',
          type: 'button',
          id: 'proxima',
          text: 'Finalizar simulado',
          onClick: pedirFim,
        })
  );
}

function painelDoMapa(mapa, pedirFim) {
  return el(
    'div',
    { class: 'painel' },
    el('h2', { text: 'Mapa das questões' }),
    el('p', {
      class: 'suave',
      text: 'As questões já respondidas ficam preenchidas. Toque em um número para ir até ela.',
    }),
    mapa.raiz,
    el(
      'p',
      { class: 'acoes' },
      el('button', {
        class: 'botao botao-leve',
        type: 'button',
        id: 'finalizar',
        text: 'Finalizar simulado',
        onClick: pedirFim,
      })
    )
  );
}

/** Preenche e mostra o "Finalizar o simulado?". */
function mostrarConfirmacao(confirmacao, emBranco) {
  limpar(confirmacao).append(
    el('h2', { text: 'Finalizar o simulado?' }),
    el('p', {
      text: emBranco
        ? `Você deixou ${emBranco} ${emBranco === 1 ? 'questão' : 'questões'} em branco. Questão em branco conta como erro.`
        : 'Você respondeu todas as questões.',
    }),
    el(
      'p',
      { class: 'acoes' },
      el('button', {
        class: 'botao',
        type: 'button',
        id: 'confirmar-finalizar',
        text: 'Finalizar e ver o resultado',
        onClick: finalizar,
      }),
      el('button', {
        class: 'botao botao-leve',
        type: 'button',
        text: 'Voltar para as questões',
        onClick: () => {
          confirmacao.hidden = true;
        },
      })
    )
  );
  confirmacao.hidden = false;
  confirmacao.scrollIntoView({ block: 'center' });
  confirmacao.querySelector('button').focus();
}

function telaProva() {
  clearInterval(relogio);
  const total = sim.ids.length;
  const barra = criarBarra(total);
  const mapa = criarMapa(irPara);
  const palco = el('div', {});
  const confirmacao = el('div', { class: 'painel', hidden: true, id: 'confirmar-fim' });

  function atualizar() {
    barra.atualizar();
    mapa.atualizar();
  }

  function irPara(indice, focar) {
    sim.atual = Math.max(0, Math.min(total - 1, indice));
    salvar();
    const q = questaoPorId(sim.ids[sim.atual]);
    const cartao = cartaoQuestao(q, {
      banco,
      ordem: sim.ordens[q.id],
      marcada: sim.respostas[q.id] ?? null,
      numero: sim.atual + 1,
      total,
      aoMarcar: original => {
        sim.respostas[q.id] = original;
        salvar();
        atualizar();
      },
    });
    // No simulado não se mostra assunto nem dificuldade, como na prova.
    cartao.raiz.querySelector('.questao-meta').textContent = `Questão ${sim.atual + 1} de ${total}`;
    limpar(palco).append(cartao.raiz, botoesDeNavegacao(sim.atual === total - 1, irPara, pedirFim));
    confirmacao.hidden = true;
    atualizar();
    if (focar) cartao.raiz.querySelector('.enunciado').focus({ preventScroll: false });
  }

  function pedirFim() {
    mostrarConfirmacao(confirmacao, total - Object.keys(sim.respostas).length);
  }

  limpar(raiz).append(barra.raiz, palco, confirmacao, painelDoMapa(mapa, pedirFim));
  irPara(sim.atual, false);
  barra.tique();
  relogio = setInterval(barra.tique, 1000);
}

function finalizar(porTempo = false) {
  clearInterval(relogio);
  const questoes = sim.ids.map(questaoPorId);
  const resultado = corrigir(questoes, sim.respostas, banco.prova.acertos);
  const segundos = Math.min(sim.limite, Math.max(0, Math.round((Date.now() - sim.inicio) / 1000)));
  let estado = lerEstado();
  const agora = Date.now();
  for (const q of questoes) estado = registrarResposta(estado, q.id, sim.respostas[q.id] === q.correta, agora);
  estado = registrarSimulado(estado, resultado, segundos, agora);
  gravarEstado(estado);
  removerChave(CHAVE);
  const dados = { banco, sim, questoes, resultado, segundos, porTempo: porTempo === true };
  mostrarResultado(raiz, dados, () => {
    telaInicial();
    raiz.scrollIntoView();
  });
}

carregarBanco()
  .then(dados => {
    banco = dados;
    telaInicial();
  })
  .catch(erro => erroDeCarga(raiz, erro));
