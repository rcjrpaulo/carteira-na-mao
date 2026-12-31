// Simulado completo no formato da prova: sorteio equilibrado, relógio, correção e revisão.
import {
  sortearSimulado,
  ordemAlternativas,
  corrigir,
  registrarResposta,
  registrarSimulado,
  formatarTempo,
  percentual,
  normalizarSimulado,
} from './nucleo.mjs';
import {
  carregarBanco,
  lerEstado,
  gravarEstado,
  lerJson,
  gravarJson,
  removerChave,
  el,
  limpar,
  cartaoQuestao,
  erroDeCarga,
  u,
} from './comum.mjs';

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

function telaProva() {
  clearInterval(relogio);
  const total = sim.ids.length;
  const mostrador = el('span', { class: 'relogio', role: 'timer', 'aria-label': 'Tempo restante' });
  const contagem = el('span', {});
  const linha = el('span', {});
  const barra = el(
    'div',
    { class: 'barra-prova' },
    contagem,
    mostrador,
    el('div', { class: 'progresso-linha' }, linha)
  );
  const palco = el('div', {});
  const mapa = el('ol', { class: 'mapa', 'aria-label': 'Ir para a questão' });
  const confirmacao = el('div', { class: 'painel', hidden: true, id: 'confirmar-fim' });

  const botoesMapa = sim.ids.map((id, i) => {
    const b = el('button', {
      type: 'button',
      text: String(i + 1),
      'aria-label': `Questão ${i + 1}`,
      onClick: () => irPara(i, true),
    });
    mapa.append(el('li', {}, b));
    return b;
  });

  function atualizarMapa() {
    const respondidas = Object.keys(sim.respostas).length;
    contagem.textContent = `Questão ${sim.atual + 1} de ${total} · ${respondidas} respondidas`;
    linha.style.width = `${percentual(respondidas, total)}%`;
    botoesMapa.forEach((b, i) => {
      const feita = sim.ids[i] in sim.respostas;
      b.classList.toggle('respondida', feita);
      b.setAttribute('aria-label', `Questão ${i + 1}${feita ? ', respondida' : ', em branco'}`);
      if (i === sim.atual) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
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
        atualizarMapa();
      },
    });
    // No simulado não se mostra assunto nem dificuldade, como na prova.
    cartao.raiz.querySelector('.questao-meta').textContent = `Questão ${sim.atual + 1} de ${total}`;
    limpar(palco).append(
      cartao.raiz,
      el(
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
        sim.atual < total - 1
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
      )
    );
    confirmacao.hidden = true;
    atualizarMapa();
    if (focar) cartao.raiz.querySelector('.enunciado').focus({ preventScroll: false });
  }

  function pedirFim() {
    const emBranco = total - Object.keys(sim.respostas).length;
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

  function tique() {
    const resta = Math.round((sim.fim - Date.now()) / 1000);
    mostrador.textContent = formatarTempo(resta);
    mostrador.classList.toggle('acabando', resta <= 300);
    if (resta <= 0) finalizar(true);
  }

  limpar(raiz).append(
    barra,
    palco,
    confirmacao,
    el(
      'div',
      { class: 'painel' },
      el('h2', { text: 'Mapa das questões' }),
      el('p', {
        class: 'suave',
        text: 'As questões já respondidas ficam preenchidas. Toque em um número para ir até ela.',
      }),
      mapa,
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
    )
  );
  irPara(sim.atual, false);
  tique();
  relogio = setInterval(tique, 1000);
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
  telaResultado(questoes, resultado, segundos, porTempo === true);
}

function telaResultado(questoes, resultado, segundos, porTempo) {
  const respostas = sim.respostas;
  const ordens = sim.ordens;
  const nomeModulo = id => banco.modulos.find(m => m.id === id)?.nome || id;
  const lista = el('div', { id: 'revisao-lista' });
  let filtro = 'todas';

  function desenharRevisao() {
    limpar(lista);
    questoes.forEach((q, i) => {
      const acertou = respostas[q.id] === q.correta;
      if (filtro === 'erradas' && acertou) return;
      const cartao = cartaoQuestao(q, {
        banco,
        ordem: ordens[q.id],
        marcada: respostas[q.id] ?? null,
        numero: i + 1,
        total: questoes.length,
      });
      cartao.revelar(respostas[q.id] ?? null);
      lista.append(cartao.raiz);
    });
    if (!lista.children.length) lista.append(el('p', { text: 'Nenhuma questão errada. Parabéns.' }));
  }
  const botaoTodas = el('button', {
    class: 'botao botao-leve',
    type: 'button',
    'aria-pressed': 'true',
    text: `Todas (${questoes.length})`,
    onClick: () => trocar('todas'),
  });
  const botaoErradas = el('button', {
    class: 'botao botao-leve',
    type: 'button',
    'aria-pressed': 'false',
    id: 'filtro-erradas',
    text: `Só as que errei (${resultado.erradas.length})`,
    onClick: () => trocar('erradas'),
  });
  function trocar(novo) {
    filtro = novo;
    botaoTodas.setAttribute('aria-pressed', String(novo === 'todas'));
    botaoErradas.setAttribute('aria-pressed', String(novo === 'erradas'));
    desenharRevisao();
  }

  const linhas = Object.entries(resultado.porModulo).map(([id, m]) =>
    el(
      'tr',
      {},
      el('td', { text: nomeModulo(id) }),
      el('td', { text: `${m.acertos} de ${m.total}` }),
      el('td', { text: `${percentual(m.acertos, m.total)}%` })
    )
  );
  const titulo = el('h2', { tabindex: '-1', class: 'so-leitor', text: 'Resultado do simulado' });
  limpar(raiz).append(
    el(
      'section',
      {
        class: `questao resultado ${resultado.aprovado ? 'aprovado' : 'reprovado'}`,
        id: 'resultado',
        dataset: { acertos: String(resultado.acertos), aprovado: resultado.aprovado ? 'sim' : 'nao' },
      },
      titulo,
      porTempo
        ? el('p', { class: 'aviso', text: 'O tempo acabou. O simulado foi encerrado com o que você tinha respondido.' })
        : null,
      el('p', { class: 'resultado-selo', id: 'resultado-selo', text: resultado.aprovado ? 'Aprovado' : 'Reprovado' }),
      el(
        'p',
        { class: 'resultado-nota' },
        el('strong', { id: 'resultado-acertos', text: String(resultado.acertos) }),
        ` de ${resultado.total} acertos`
      ),
      el('p', {
        text: `Mínimo para passar: ${resultado.acertosMinimos}. Tempo usado: ${formatarTempo(segundos)}. Em branco: ${resultado.emBranco}.`,
      }),
      el('p', {
        class: 'suave',
        text: resultado.aprovado
          ? 'Este resultado vale para este simulado. A prova oficial usa outras questões.'
          : 'Reprovar no treino é melhor do que reprovar na prova. Revise as erradas abaixo e tente de novo.',
      }),
      el(
        'div',
        { class: 'tabela-rolagem' },
        el(
          'table',
          {},
          el(
            'thead',
            {},
            el(
              'tr',
              {},
              el('th', { scope: 'col', text: 'Assunto' }),
              el('th', { scope: 'col', text: 'Acertos' }),
              el('th', { scope: 'col', text: '%' })
            )
          ),
          el('tbody', {}, linhas)
        )
      ),
      el(
        'p',
        { class: 'acoes' },
        el('button', {
          class: 'botao',
          type: 'button',
          id: 'novo-simulado',
          text: 'Fazer outro simulado',
          onClick: () => {
            telaInicial();
            raiz.scrollIntoView();
          },
        }),
        resultado.erradas.length
          ? el('a', { class: 'botao botao-leve', href: u('/minhas-erradas/'), text: 'Treinar minhas erradas' })
          : null,
        el('a', { class: 'botao botao-leve', href: u('/progresso/'), text: 'Ver meu progresso' })
      )
    ),
    el(
      'section',
      { id: 'revisao' },
      el('h2', { text: 'Revisão questão a questão' }),
      el('div', { class: 'filtros' }, botaoTodas, botaoErradas),
      lista
    )
  );
  desenharRevisao();
  raiz.scrollIntoView();
  titulo.focus();
}

carregarBanco()
  .then(dados => {
    banco = dados;
    telaInicial();
  })
  .catch(erro => erroDeCarga(raiz, erro));
