// Simulado para imprimir. O número do simulado (?n=) é a semente do sorteio:
// o mesmo número gera sempre a mesma prova, o que permite reimprimir ou compartilhar.
import { criarRng, sortearSimulado, ordemAlternativas, inteiroEntre } from './nucleo.mjs';
import { carregarBanco, el, limpar, erroDeCarga, parametros, LETRAS, u } from './comum.mjs';

const raiz = document.getElementById('app-imprimir');

function montar(banco, numero) {
  const rng = criarRng(`imprimir:${banco.versao}:${numero}`);
  const questoes = sortearSimulado(banco.questoes, banco.prova.distribuicao, rng);
  const ordens = questoes.map(q => ordemAlternativas(q, rng));
  const { prova } = banco;
  const campo = el('input', { type: 'number', id: 'numero-simulado', min: '1', max: '9999', value: String(numero) });
  const trocar = n => {
    const novo = inteiroEntre(String(n), 1, 9999, 1);
    history.replaceState(null, '', `${location.pathname}?n=${novo}`);
    montar(banco, novo);
  };

  limpar(raiz).append(
    el(
      'div',
      { class: 'painel nao-imprimir' },
      el(
        'div',
        { class: 'campo' },
        el('label', { for: 'numero-simulado', text: 'Número do simulado (cada número gera uma prova diferente)' }),
        campo
      ),
      el(
        'p',
        { class: 'acoes' },
        el('button', {
          class: 'botao',
          type: 'button',
          id: 'imprimir',
          text: 'Imprimir ou salvar em PDF',
          onClick: () => window.print(),
        }),
        el('button', {
          class: 'botao botao-leve',
          type: 'button',
          id: 'gerar',
          text: 'Gerar este número',
          onClick: () => trocar(campo.value),
        }),
        el('button', {
          class: 'botao botao-leve',
          type: 'button',
          id: 'sortear',
          text: 'Sortear outro',
          onClick: () => trocar(1 + Math.floor(Math.random() * 9999)),
        })
      ),
      el('p', {
        class: 'suave',
        text: 'A impressão sai sem o menu do site. O gabarito comentado começa em uma página nova, para você poder separá-lo.',
      })
    ),
    el(
      'div',
      { class: 'folha', id: 'folha', dataset: { numero: String(numero) } },
      el(
        'div',
        { class: 'folha-cabecalho' },
        el('h2', { text: `Simulado da prova teórica nº ${numero}` }),
        el('p', {
          text: `${prova.questoes} questões · ${prova.minutos} minutos · aprovação com ${prova.acertos} acertos · material de estudo independente, sem vínculo com o Detran`,
        }),
        el(
          'div',
          { class: 'folha-linhas' },
          el('span', { text: 'Nome:' }),
          el('span', { text: 'Data:' }),
          el('span', { text: 'Acertos:' })
        )
      ),
      questoes.map((q, i) =>
        el(
          'div',
          { class: 'q-impressa', dataset: { id: q.id } },
          el('p', {}, el('strong', { text: `${i + 1}. ` }), q.enunciado),
          q.placa && banco.placas.some(p => p.codigo === q.placa)
            ? el(
                'p',
                {},
                el('img', {
                  src: u(`/assets/placas/${banco.placas.find(p => p.codigo === q.placa).slug}.svg`),
                  alt: 'Placa citada na questão',
                  width: '88',
                  height: '88',
                })
              )
            : null,
          el(
            'ol',
            { type: 'A' },
            ordens[i].map(original => el('li', { text: q.alternativas[original] }))
          )
        )
      ),
      el('h3', { text: 'Folha de respostas' }),
      el(
        'ol',
        { class: 'grade-respostas' },
        questoes.map((_, i) => el('li', { text: `${String(i + 1).padStart(2, '0')}.  A   B   C   D` }))
      ),
      el(
        'div',
        { class: 'gabarito-impresso', id: 'gabarito-impresso' },
        el('h2', { text: `Gabarito comentado do simulado nº ${numero}` }),
        el('p', { text: questoes.map((q, i) => `${i + 1}-${LETRAS[ordens[i].indexOf(q.correta)]}`).join('  ') }),
        el(
          'ol',
          {},
          questoes.map((q, i) =>
            el(
              'li',
              { dataset: { id: q.id } },
              el('strong', { text: `${LETRAS[ordens[i].indexOf(q.correta)]}) ${q.alternativas[q.correta]} ` }),
              el('br'),
              q.explicacao,
              el('br'),
              el('em', { text: `Base legal: ${q.base}` })
            )
          )
        ),
        el('p', {
          class: 'suave',
          text: `Questões originais. Confira as regras na fonte oficial. Simulado gerado em ${location.host}${u('/simulado-para-imprimir/')}?n=${numero}`,
        })
      )
    )
  );
}

carregarBanco()
  .then(banco => {
    const pedido = inteiroEntre(parametros().get('n') ?? '', 1, 9999, null);
    const numero = pedido ?? 1 + Math.floor(Math.random() * 9999);
    if (pedido === null) history.replaceState(null, '', `${location.pathname}?n=${numero}`);
    montar(banco, numero);
  })
  .catch(erro => erroDeCarga(raiz, erro));
