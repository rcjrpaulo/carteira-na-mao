// Cartão de questão: enunciado, placa, alternativas e o gabarito comentado.
import { embaralhar } from './nucleo.mjs';
import { el, u, preencher } from './dom.mjs';

export const LETRAS = ['A', 'B', 'C', 'D', 'E'];
const DIFICULDADE = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };

let contadorNomes = 0;

function alternativa(q, original, letra, nome, { marcada, aoMarcar }) {
  const entrada = el('input', { type: 'radio', name: nome, value: String(original) });
  if (marcada === original) entrada.checked = true;
  entrada.addEventListener('change', () => aoMarcar && aoMarcar(original));
  return el(
    'label',
    { class: 'alt', dataset: { original: String(original) } },
    entrada,
    el('span', { class: 'alt-letra', 'aria-hidden': 'true', text: letra }),
    el(
      'span',
      { class: 'alt-texto' },
      el('span', { class: 'so-leitor', text: `Alternativa ${letra}: ` }),
      q.alternativas[original]
    )
  );
}

/** Trava a alternativa e destaca a certa e, se for o caso, a que a pessoa marcou errado. */
function corrigirAlternativa(rotulo, correta, resposta) {
  const original = Number(rotulo.dataset.original);
  rotulo.querySelector('input').disabled = true;
  const texto = rotulo.querySelector('.alt-texto');
  if (original === correta) {
    rotulo.classList.add('alt-certa');
    texto.append(
      el('span', { class: 'alt-marca', text: resposta === original ? 'Correta · sua resposta' : 'Correta' })
    );
  } else if (original === resposta) {
    rotulo.classList.add('alt-errada');
    texto.append(el('span', { class: 'alt-marca', text: 'Sua resposta' }));
  }
}

/** Preenche o gabarito: veredito, resposta certa, explicação e base legal. */
function comentar(gabarito, q, letraCorreta, resposta, comLink) {
  const acertou = resposta === q.correta;
  const veredito = resposta === null ? 'Você deixou em branco.' : acertou ? 'Você acertou.' : 'Você errou.';
  preencher(
    gabarito,
    el('p', { class: `veredito ${acertou ? 'certo' : 'errado'}`, text: veredito }),
    el('p', {}, el('strong', { text: 'Resposta correta: ' }), `${letraCorreta}) ${q.alternativas[q.correta]}`),
    el('p', { text: q.explicacao }),
    el('p', { class: 'base-legal' }, el('strong', { text: 'Base legal: ' }), q.base),
    comLink
      ? el('p', { class: 'suave' }, el('a', { href: u(`/questoes/${q.id}/`), text: `Página da questão ${q.id}` }))
      : null
  );
  gabarito.hidden = false;
}

const imagemDaPlaca = slug =>
  el(
    'p',
    { class: 'questao-placa' },
    el('img', {
      src: u(`/assets/placas/${slug}.svg`),
      alt: 'Imagem da placa citada na questão',
      width: '152',
      height: '152',
    })
  );

/**
 * Cartão de questão.
 * opcoes: { banco, ordem?, marcada?, numero?, total?, aoMarcar?, comLink? }
 * Devolve { raiz, marcada(), revelar(), ordem }.
 * As alternativas aparecem na ordem `ordem` (posição na tela -> índice original); o valor
 * de cada opção é sempre o índice ORIGINAL, que é o que a correção usa.
 */
export function cartaoQuestao(q, opcoes = {}) {
  const { banco, numero, total, comLink = true } = opcoes;
  const ordem = opcoes.ordem || embaralhar(q.alternativas.map((_, i) => i));
  const nome = `alt-${q.id}-${++contadorNomes}`;
  const modulo = banco?.modulos.find(m => m.id === q.modulo);
  const tema = modulo?.temas.find(t => t.id === q.tema);
  const placa = q.placa ? banco?.placas.find(p => p.codigo === q.placa) : null;
  const slugPlaca = placa ? placa.slug : opcoes.slugPlaca;

  const rotulos = ordem.map((original, posicao) => alternativa(q, original, LETRAS[posicao], nome, opcoes));
  const gabarito = el('div', { class: 'gabarito', hidden: true });
  const posicaoNaProva = numero ? `Questão ${numero}${total ? ` de ${total}` : ''}` : null;
  const meta = [posicaoNaProva, modulo?.nome, tema?.nome, DIFICULDADE[q.dificuldade]].filter(Boolean).join(' · ');
  const raiz = el(
    'article',
    { class: 'questao', dataset: { id: q.id } },
    el('p', { class: 'questao-meta', text: meta }),
    el('h2', { class: 'enunciado', tabindex: '-1', text: q.enunciado }),
    slugPlaca ? imagemDaPlaca(slugPlaca) : null,
    el(
      'fieldset',
      { class: 'alternativas' },
      el('legend', { class: 'so-leitor', text: 'Escolha uma alternativa' }),
      rotulos
    ),
    gabarito
  );

  function marcada() {
    const escolhido = raiz.querySelector('input:checked');
    return escolhido ? Number(escolhido.value) : null;
  }

  function revelar(resposta = marcada()) {
    const acertou = resposta === q.correta;
    raiz.dataset.revelada = 'sim';
    raiz.dataset.acertou = acertou ? 'sim' : 'nao';
    for (const rotulo of rotulos) corrigirAlternativa(rotulo, q.correta, resposta);
    comentar(gabarito, q, LETRAS[ordem.indexOf(q.correta)], resposta, comLink);
    return acertou;
  }

  return { raiz, marcada, revelar, ordem };
}
