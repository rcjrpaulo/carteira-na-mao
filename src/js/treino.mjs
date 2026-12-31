// Treino por assunto, com correção e explicação logo depois de cada resposta.
import { ordenarParaTreino, percentual } from './nucleo.mjs';
import { inteiroEntre } from './dados-externos.mjs';
import { carregarBanco } from './comum.mjs';
import { lerEstado } from './armazenamento.mjs';
import { el, erroDeCarga, parametros, u, preencher } from './dom.mjs';
import { questaoPratica } from './pratica.mjs';

const raiz = document.getElementById('app-treino');
let banco;

function telaEscolha() {
  const estado = lerEstado();
  const quantidade = el(
    'select',
    { id: 'treino-quantidade' },
    el('option', { value: '10', text: '10 questões' }),
    el('option', { value: '20', text: '20 questões' }),
    el('option', { value: '0', text: 'Todas do assunto' })
  );
  const cartoes = [{ id: '', nome: 'Todos os assuntos misturados' }, ...banco.modulos].map(m => {
    const doModulo = banco.questoes.filter(q => !m.id || q.modulo === m.id);
    const vistas = doModulo.filter(q => estado.q[q.id]).length;
    return el(
      'li',
      {},
      el(
        'button',
        {
          class: 'cartao',
          type: 'button',
          dataset: { modulo: m.id },
          onClick: () => comecar(m.id, '', Number(quantidade.value)),
        },
        el('strong', { text: m.nome }),
        el('span', { text: `${doModulo.length} questões · você já viu ${vistas}` })
      )
    );
  });
  preencher(
    raiz,
    el(
      'div',
      { class: 'painel' },
      el(
        'div',
        { class: 'campo' },
        el('label', { for: 'treino-quantidade', text: 'Quantas questões por rodada?' }),
        quantidade
      ),
      el('p', { class: 'suave', text: 'Escolha o assunto para começar.' })
    ),
    el('ul', { class: 'grade-cartoes' }, cartoes)
  );
}

function telaResumo(placar, total, repetir) {
  preencher(
    raiz,
    el(
      'div',
      { class: 'painel', id: 'resumo-treino' },
      el('h2', { tabindex: '-1', text: 'Rodada concluída' }),
      el(
        'p',
        { class: 'resultado-nota' },
        el('strong', { text: String(placar.certas) }),
        ` de ${total} acertos (${percentual(placar.certas, total)}%)`
      ),
      placar.erradas.length
        ? el(
            'div',
            {},
            el('p', { text: 'Você errou estas questões. Elas foram para Minhas erradas:' }),
            el(
              'ul',
              {},
              placar.erradas.map(q => el('li', {}, el('a', { href: u(`/questoes/${q.id}/`), text: q.enunciado })))
            )
          )
        : el('p', { text: 'Nenhum erro nesta rodada.' }),
      el(
        'p',
        { class: 'acoes' },
        el('button', {
          class: 'botao',
          type: 'button',
          text: 'Mais uma rodada',
          onClick: repetir,
        }),
        placar.erradas.length
          ? el('a', { class: 'botao botao-leve', href: u('/minhas-erradas/'), text: 'Revisar minhas erradas' })
          : null,
        el('a', { class: 'botao botao-leve', href: u('/treino/'), text: 'Outro assunto' })
      )
    )
  );
  raiz.querySelector('h2').focus();
}

function comecar(moduloId, temaId, quantidade) {
  const modulo = banco.modulos.find(m => m.id === moduloId);
  const tema = modulo?.temas.find(t => t.id === temaId);
  let questoes = banco.questoes.filter(q => (!modulo || q.modulo === modulo.id) && (!tema || q.tema === tema.id));
  questoes = ordenarParaTreino(questoes, lerEstado());
  if (quantidade > 0) questoes = questoes.slice(0, quantidade);
  if (!questoes.length) {
    preencher(
      raiz,
      el('p', { class: 'aviso', text: 'Ainda não há questões para esta escolha.' }),
      el('p', {}, el('a', { class: 'botao', href: u('/treino/'), text: 'Escolher outro assunto' }))
    );
    return;
  }
  const titulo = [modulo ? modulo.nome : 'Todos os assuntos', tema ? tema.nome : null].filter(Boolean).join(' · ');
  const placar = { certas: 0, erradas: [] };
  let indice = 0;

  function mostrar() {
    const q = questoes[indice];
    const ultima = indice === questoes.length - 1;
    const cartao = questaoPratica(q, {
      banco,
      numero: indice + 1,
      total: questoes.length,
      aoResponder: acertou => {
        if (acertou) placar.certas++;
        else placar.erradas.push(q);
      },
      proximo: {
        rotulo: ultima ? 'Ver o resumo' : 'Próxima questão',
        acao: () => {
          indice++;
          if (ultima) telaResumo(placar, questoes.length, () => comecar(moduloId, temaId, quantidade));
          else mostrar();
        },
      },
    });
    preencher(
      raiz,
      el('p', { class: 'sobretitulo', text: `Treino · ${titulo}` }),
      cartao,
      el('p', {}, el('a', { href: u('/treino/'), text: 'Trocar de assunto' }))
    );
    cartao.querySelector('.enunciado').focus();
  }

  mostrar();
}

if (raiz) {
  carregarBanco()
    .then(dados => {
      banco = dados;
      const p = parametros();
      // Parâmetros da URL só valem se casarem com o que existe no banco; o resto é ignorado.
      const modulo = banco.modulos.find(x => x.id === p.get('m'));
      const tema = modulo?.temas.find(x => x.id === p.get('t'));
      if (modulo) comecar(modulo.id, tema ? tema.id : '', inteiroEntre(p.get('n') ?? '10', 0, 500, 10));
      else telaEscolha();
    })
    .catch(erro => erroDeCarga(raiz, erro));
}
