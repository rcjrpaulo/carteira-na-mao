// Simulado para imprimir. O número do simulado (?n=) é a semente do sorteio:
// o mesmo número gera sempre a mesma prova, o que permite reimprimir ou compartilhar.
import { criarRng, sortearSimulado, ordemAlternativas } from './nucleo.mjs';
import { inteiroEntre } from './dados-externos.mjs';
import { carregarBanco } from './comum.mjs';
import { el, erroDeCarga, parametros, u, preencher } from './dom.mjs';
import { LETRAS } from './cartao-questao.mjs';

// Parte fixa da semente. Não pode depender da versão do site: qualquer mudança no código trocaria as provas, e quem
// reabrisse o link de uma prova já impressa veria outro gabarito. O valor é o da versão que estava no ar em 31/12/2026.
const SEMENTE_DAS_PROVAS = 'e15df806a0';

const raiz = document.getElementById('app-imprimir');

function controles(numero, trocar) {
  const campo = el('input', { type: 'number', id: 'numero-simulado', min: '1', max: '9999', value: String(numero) });
  return el(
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
  );
}

function cabecalhoDaFolha(prova, numero) {
  return el(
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
  );
}

function questaoImpressa(banco, q, ordem, i) {
  const placa = q.placa && banco.placas.find(p => p.codigo === q.placa);
  return el(
    'div',
    { class: 'q-impressa', dataset: { id: q.id } },
    el('p', {}, el('strong', { text: `${i + 1}. ` }), q.enunciado),
    placa
      ? el(
          'p',
          {},
          el('img', {
            src: u(`/assets/placas/${placa.slug}.svg`),
            alt: 'Placa citada na questão',
            width: '88',
            height: '88',
          })
        )
      : null,
    el(
      'ol',
      { type: 'A' },
      ordem.map(original => el('li', { text: q.alternativas[original] }))
    )
  );
}

function gabaritoComentado(questoes, ordens, numero) {
  const letraCerta = (q, i) => LETRAS[ordens[i].indexOf(q.correta)];
  return el(
    'div',
    { class: 'gabarito-impresso', id: 'gabarito-impresso' },
    el('h2', { text: `Gabarito comentado do simulado nº ${numero}` }),
    el('p', { text: questoes.map((q, i) => `${i + 1}-${letraCerta(q, i)}`).join('  ') }),
    el(
      'ol',
      {},
      questoes.map((q, i) =>
        el(
          'li',
          { dataset: { id: q.id } },
          el('strong', { text: `${letraCerta(q, i)}) ${q.alternativas[q.correta]} ` }),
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
  );
}

function montar(banco, numero) {
  const rng = criarRng(`imprimir:${SEMENTE_DAS_PROVAS}:${numero}`);
  const questoes = sortearSimulado(banco.questoes, banco.prova.distribuicao, rng);
  const ordens = questoes.map(q => ordemAlternativas(q, rng));
  const trocar = n => {
    const novo = inteiroEntre(String(n), 1, 9999, 1);
    history.replaceState(null, '', `${location.pathname}?n=${novo}`);
    montar(banco, novo);
  };

  preencher(
    raiz,
    controles(numero, trocar),
    el(
      'div',
      { class: 'folha', id: 'folha', dataset: { numero: String(numero) } },
      cabecalhoDaFolha(banco.prova, numero),
      questoes.map((q, i) => questaoImpressa(banco, q, ordens[i], i)),
      el('h3', { text: 'Folha de respostas' }),
      el(
        'ol',
        { class: 'grade-respostas' },
        questoes.map((_, i) => el('li', { text: `${String(i + 1).padStart(2, '0')}.  A   B   C   D` }))
      ),
      gabaritoComentado(questoes, ordens, numero)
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
