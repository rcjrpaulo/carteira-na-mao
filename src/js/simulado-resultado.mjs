// Resultado do simulado: nota, acertos por assunto e revisão questão a questão.
import { formatarTempo, percentual } from './nucleo.mjs';
import { el, limpar, u, preencher } from './dom.mjs';
import { cartaoQuestao } from './cartao-questao.mjs';

function tabelaPorAssunto(porModulo, modulos) {
  const nomeModulo = id => modulos.find(m => m.id === id)?.nome || id;
  const linhas = Object.entries(porModulo).map(([id, m]) =>
    el(
      'tr',
      {},
      el('td', { text: nomeModulo(id) }),
      el('td', { text: `${m.acertos} de ${m.total}` }),
      el('td', { text: `${percentual(m.acertos, m.total)}%` })
    )
  );
  return el(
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
  );
}

/** Revisão com o filtro "todas" ou "só as que errei". */
function secaoDeRevisao(banco, sim, questoes, resultado) {
  const { respostas, ordens } = sim;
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

  desenharRevisao();
  return el(
    'section',
    { id: 'revisao' },
    el('h2', { text: 'Revisão questão a questão' }),
    el('div', { class: 'filtros' }, botaoTodas, botaoErradas),
    lista
  );
}

function painelDoResultado(banco, resultado, titulo, segundos, porTempo, aoRecomecar) {
  return el(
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
    tabelaPorAssunto(resultado.porModulo, banco.modulos),
    el(
      'p',
      { class: 'acoes' },
      el('button', {
        class: 'botao',
        type: 'button',
        id: 'novo-simulado',
        text: 'Fazer outro simulado',
        onClick: aoRecomecar,
      }),
      resultado.erradas.length
        ? el('a', { class: 'botao botao-leve', href: u('/minhas-erradas/'), text: 'Treinar minhas erradas' })
        : null,
      el('a', { class: 'botao botao-leve', href: u('/progresso/'), text: 'Ver meu progresso' })
    )
  );
}

/** dados: { banco, sim, questoes, resultado, segundos, porTempo }; aoRecomecar: botão "Fazer outro simulado". */
export function mostrarResultado(raiz, { banco, sim, questoes, resultado, segundos, porTempo }, aoRecomecar) {
  const titulo = el('h2', { tabindex: '-1', class: 'so-leitor', text: 'Resultado do simulado' });
  preencher(
    raiz,
    painelDoResultado(banco, resultado, titulo, segundos, porTempo, aoRecomecar),
    secaoDeRevisao(banco, sim, questoes, resultado)
  );
  raiz.scrollIntoView();
  titulo.focus();
}
