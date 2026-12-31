// Painel de progresso: tudo calculado a partir do que está guardado neste navegador.
import { desempenhoPorModulo, prontidao, percentual, formatarTempo, erradasDevidas, dataCurta } from './nucleo.mjs';
import { carregarBanco } from './comum.mjs';
import { lerEstado } from './armazenamento.mjs';
import { apagarTudo } from './privacidade.mjs';
import { el, limpar, erroDeCarga, u, preencher } from './dom.mjs';

const raiz = document.getElementById('app-progresso');

const TEXTO_NIVEL = {
  'sem-dados': [
    'Ainda sem dados suficientes',
    r =>
      `Faça mais ${r.faltam} ${r.faltam === 1 ? 'simulado completo' : 'simulados completos'} para o indicador aparecer.`,
  ],
  verde: [
    'Sinal verde',
    () =>
      'Seus três últimos simulados ficaram com folga acima do mínimo e nenhum assunto está fraco. Continue revisando até o dia da prova.',
  ],
  amarelo: [
    'Sinal amarelo',
    () =>
      'Sua média recente alcança o mínimo, mas sem folga ou com algum assunto fraco. Vale insistir antes de marcar a prova.',
  ],
  vermelho: [
    'Sinal vermelho',
    () =>
      'A média dos seus três últimos simulados está abaixo do mínimo. Estude os assuntos fracos e as suas erradas antes de tentar de novo.',
  ],
};

function painelVazio() {
  return el(
    'div',
    { class: 'painel', id: 'progresso-vazio' },
    el('h2', { text: 'Você ainda não respondeu nenhuma questão' }),
    el('p', { text: 'Assim que você fizer um simulado ou um treino neste navegador, seus números aparecem aqui.' }),
    el(
      'p',
      { class: 'acoes' },
      el('a', { class: 'botao', href: u('/simulado/'), text: 'Fazer um simulado' }),
      el('a', { class: 'botao botao-leve', href: u('/treino/'), text: 'Treinar por assunto' })
    )
  );
}

function painelDeProntidao(pronto, { prova, modulos }) {
  const [tituloNivel, textoNivel] = TEXTO_NIVEL[pronto.nivel];
  const nomeModulo = id => modulos.find(m => m.id === id)?.nome || id;
  return el(
    'section',
    { class: 'painel', id: 'prontidao', dataset: { nivel: pronto.nivel } },
    el('h2', { text: 'Pronto para a prova?' }),
    el(
      'div',
      { class: 'semaforo' },
      el('span', { class: `semaforo-luz ${pronto.nivel}`, 'aria-hidden': 'true' }),
      el('div', {}, el('p', {}, el('strong', { text: tituloNivel })), el('p', { text: textoNivel(pronto) }))
    ),
    pronto.media !== null
      ? el('p', {
          class: 'suave',
          text: `Média dos 3 últimos simulados: ${pronto.media.toFixed(1).replace('.', ',')} acertos em ${prova.questoes}. Mínimo da prova: ${prova.acertos}.`,
        })
      : null,
    pronto.fracos.length
      ? el(
          'p',
          {},
          'Assuntos para reforçar: ',
          pronto.fracos.map((f, i) => [
            i ? ', ' : '',
            el('a', {
              href: u(`/treino/?m=${f.modulo}`),
              text: `${nomeModulo(f.modulo)} (${Math.round(f.taxa * 100)}%)`,
            }),
          ])
        )
      : null,
    el('p', {
      class: 'suave',
      text: 'O indicador descreve seu desempenho neste site. Não é previsão nem garantia de resultado na prova oficial.',
    })
  );
}

function painelDeNumeros(estado, questoes) {
  const respostas = Object.values(estado.q);
  const respondidas = respostas.reduce((s, x) => s + x.r, 0);
  const acertos = respostas.reduce((s, x) => s + x.a, 0);
  const vistas = Object.keys(estado.q).filter(id => questoes.some(q => q.id === id)).length;
  return el(
    'dl',
    { class: 'numeros' },
    el('div', {}, el('dt', { text: 'Respostas dadas' }), el('dd', { id: 'n-respostas', text: String(respondidas) })),
    el('div', {}, el('dt', { text: 'Aproveitamento' }), el('dd', { text: `${percentual(acertos, respondidas)}%` })),
    el('div', {}, el('dt', { text: 'Questões vistas' }), el('dd', { text: `${vistas} de ${questoes.length}` })),
    el(
      'div',
      {},
      el('dt', { text: 'Simulados' }),
      el('dd', { id: 'n-simulados', text: String(estado.simulados.length) })
    ),
    el(
      'div',
      {},
      el('dt', { text: 'Minhas erradas' }),
      el('dd', { id: 'n-erradas', text: String(Object.keys(estado.erradas).length) })
    )
  );
}

/** d: { acertos, respondidas } do módulo; ausente se a pessoa ainda não respondeu nada dele. */
function barraDoAssunto(m, d) {
  const pct = d ? percentual(d.acertos, d.respondidas) : 0;
  const classe = !d ? '' : d.respondidas >= 10 && pct < 70 ? ' fraca' : pct >= 80 ? ' boa' : '';
  return el(
    'li',
    {},
    el(
      'div',
      { class: 'barra-rotulo' },
      el('a', { href: u(`/treino/?m=${m.id}`), text: m.nome }),
      el('span', { text: d ? `${pct}% (${d.acertos} de ${d.respondidas})` : 'sem respostas' })
    ),
    el(
      'div',
      {
        class: `barra${classe}`,
        role: 'img',
        'aria-label': d ? `${pct}% de acerto em ${m.nome}` : `Sem respostas em ${m.nome}`,
      },
      el('span', { estilo: { width: `${pct}%` } })
    )
  );
}

function painelPorAssunto(estado, { modulos, questoes }) {
  const porModulo = desempenhoPorModulo(estado, questoes);
  return el(
    'section',
    { class: 'painel' },
    el('h2', { text: 'Acertos por assunto' }),
    el(
      'ul',
      { class: 'barras' },
      modulos.map(m => barraDoAssunto(m, porModulo[m.id]))
    ),
    el('p', {
      class: 'suave',
      text: 'Barra vermelha: menos de 70% com pelo menos 10 respostas. Barra verde: 80% ou mais.',
    })
  );
}

function painelDeHistorico(ultimos, prova) {
  const grafico = el(
    'div',
    { class: 'historico', role: 'img', 'aria-label': `Acertos nos últimos ${ultimos.length} simulados` },
    el('span', { class: 'corte', estilo: { bottom: `${(prova.acertos / prova.questoes) * 100}%` } }),
    ultimos.map(s =>
      el('span', {
        class: `coluna${s.aprovado ? ' ok' : ''}`,
        estilo: { height: `${(s.acertos / s.total) * 100}%` },
        title: `${s.acertos} de ${s.total}`,
      })
    )
  );
  return el(
    'section',
    { class: 'painel' },
    el('h2', { text: 'Histórico de simulados' }),
    grafico,
    el('p', {
      class: 'suave',
      text: `A linha tracejada marca os ${prova.acertos} acertos necessários. Do mais antigo para o mais recente.`,
    }),
    el(
      'div',
      { class: 'tabela-rolagem' },
      el(
        'table',
        { id: 'tabela-simulados' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ['Data', 'Acertos', 'Resultado', 'Tempo'].map(t => el('th', { scope: 'col', text: t }))
          )
        ),
        el(
          'tbody',
          {},
          ultimos
            .slice()
            .reverse()
            .map(s =>
              el(
                'tr',
                {},
                el('td', { text: dataCurta(s.t) }),
                el('td', { text: `${s.acertos} de ${s.total}` }),
                el('td', { text: s.aprovado ? 'Aprovado' : 'Reprovado' }),
                el('td', { text: formatarTempo(s.seg) })
              )
            )
        )
      )
    )
  );
}

function painelDeProximosPassos(estado) {
  const devidas = erradasDevidas(estado).length;
  return el(
    'section',
    { class: 'painel' },
    el('h2', { text: 'Próximos passos' }),
    el(
      'p',
      { class: 'acoes' },
      devidas
        ? el('a', {
            class: 'botao',
            href: u('/minhas-erradas/'),
            text: `Revisar ${devidas} ${devidas === 1 ? 'errada' : 'erradas'}`,
          })
        : null,
      el('a', { class: `botao${devidas ? ' botao-leve' : ''}`, href: u('/simulado/'), text: 'Fazer um simulado' })
    )
  );
}

function painelDosDados(banco) {
  const zona = el('div', {});
  const apagar = el('button', {
    class: 'botao botao-perigo',
    type: 'button',
    id: 'apagar-dados',
    text: 'Apagar meus dados deste aparelho',
    onClick: () => {
      preencher(
        zona,
        el('p', {
          class: 'aviso',
          text: 'Isso apaga respostas, histórico de simulados, a lista de erradas e a sua escolha de privacidade neste navegador. Não dá para desfazer.',
        }),
        el(
          'p',
          { class: 'acoes' },
          el('button', {
            class: 'botao botao-perigo',
            type: 'button',
            id: 'confirmar-apagar',
            text: 'Sim, apagar tudo',
            onClick: () => {
              apagarTudo();
              desenhar(banco);
            },
          }),
          el('button', {
            class: 'botao botao-leve',
            type: 'button',
            text: 'Cancelar',
            onClick: () => preencher(zona, apagar),
          })
        )
      );
      zona.querySelector('button').focus();
    },
  });
  zona.append(apagar);
  return el(
    'section',
    { class: 'painel' },
    el('h2', { text: 'Seus dados' }),
    el('p', { text: 'Tudo o que aparece nesta página está guardado só neste navegador.' }),
    zona
  );
}

function desenhar(banco) {
  const estado = lerEstado();
  const { prova, questoes } = banco;
  limpar(raiz);
  if (!Object.keys(estado.q).length && !estado.simulados.length) {
    raiz.append(painelVazio());
    return;
  }
  const ultimos = estado.simulados.slice(-20);
  raiz.append(
    painelDeProntidao(prontidao(estado, questoes, prova), banco),
    painelDeNumeros(estado, questoes),
    painelPorAssunto(estado, banco)
  );
  if (ultimos.length) raiz.append(painelDeHistorico(ultimos, prova));
  raiz.append(painelDeProximosPassos(estado), painelDosDados(banco));
}

carregarBanco()
  .then(desenhar)
  .catch(erro => erroDeCarga(raiz, erro));
