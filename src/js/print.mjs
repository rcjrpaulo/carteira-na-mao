// Printable mock exam. The exam number (?n=) is the seed of the draw:
// the same number always generates the same exam, which allows reprinting or sharing it.
import { createRng, drawMockExam, optionOrder } from './core.mjs';
import { integerBetween } from './external-data.mjs';
import { loadBank } from './common.mjs';
import { el, loadError, urlParams, u, fill } from './dom.mjs';
import { LETTERS } from './question-card.mjs';

// Fixed part of the seed. It cannot depend on the site version: any code change would replace the exams, and whoever
// reopened the link of an already printed exam would see another answer key. The value is the version that was live on 12/31/2026.
const EXAM_SEED = 'e15df806a0';

const root = document.getElementById('app-print');

function controls(number, changeNumber) {
  const field = el('input', { type: 'number', id: 'exam-number', min: '1', max: '9999', value: String(number) });
  return el(
    'div',
    { class: 'panel no-print' },
    el(
      'div',
      { class: 'field' },
      el('label', { for: 'exam-number', text: 'Número do simulado (cada número gera uma prova diferente)' }),
      field
    ),
    el(
      'p',
      { class: 'actions' },
      el('button', {
        class: 'button',
        type: 'button',
        id: 'print',
        text: 'Imprimir ou salvar em PDF',
        onClick: () => window.print(),
      }),
      el('button', {
        class: 'button button-light',
        type: 'button',
        id: 'generate',
        text: 'Gerar este número',
        onClick: () => changeNumber(field.value),
      }),
      el('button', {
        class: 'button button-light',
        type: 'button',
        id: 'draw',
        text: 'Sortear outro',
        onClick: () => changeNumber(1 + Math.floor(Math.random() * 9999)),
      })
    ),
    el('p', {
      class: 'muted',
      text: 'A impressão sai sem o menu do site. O gabarito comentado começa em uma página nova, para você poder separá-lo.',
    })
  );
}

function sheetHeader(exam, number) {
  return el(
    'div',
    { class: 'sheet-header' },
    el('h2', { text: `Simulado da prova teórica nº ${number}` }),
    el('p', {
      text: `${exam.questionCount} questões · ${exam.minutes} minutos · aprovação com ${exam.passingScore} acertos · material de estudo independente, sem vínculo com o Detran`,
    }),
    el(
      'div',
      { class: 'sheet-lines' },
      el('span', { text: 'Nome:' }),
      el('span', { text: 'Data:' }),
      el('span', { text: 'Acertos:' })
    )
  );
}

function printedQuestion(bank, q, order, i) {
  const sign = q.sign && bank.signs.find(p => p.code === q.sign);
  return el(
    'div',
    { class: 'printed-question', dataset: { id: q.id } },
    el('p', {}, el('strong', { text: `${i + 1}. ` }), q.statement),
    sign
      ? el(
          'p',
          {},
          el('img', {
            src: u(`/assets/placas/${sign.slug}.svg`),
            alt: 'Placa citada na questão',
            width: '88',
            height: '88',
          })
        )
      : null,
    el(
      'ol',
      { type: 'A' },
      order.map(original => el('li', { text: q.options[original] }))
    )
  );
}

function annotatedAnswerKey(questions, orders, number) {
  const correctLetter = (q, i) => LETTERS[orders[i].indexOf(q.correctOption)];
  return el(
    'div',
    { class: 'printed-answer-key', id: 'printed-answer-key' },
    el('h2', { text: `Gabarito comentado do simulado nº ${number}` }),
    el('p', { text: questions.map((q, i) => `${i + 1}-${correctLetter(q, i)}`).join('  ') }),
    el(
      'ol',
      {},
      questions.map((q, i) =>
        el(
          'li',
          { dataset: { id: q.id } },
          el('strong', { text: `${correctLetter(q, i)}) ${q.options[q.correctOption]} ` }),
          el('br'),
          q.explanation,
          el('br'),
          el('em', { text: `Base legal: ${q.legalBasis}` })
        )
      )
    ),
    el('p', {
      class: 'muted',
      text: `Questões originais. Confira as regras na fonte oficial. Simulado gerado em ${location.host}${u('/simulado-para-imprimir/')}?n=${number}`,
    })
  );
}

function assemble(bank, number) {
  const rng = createRng(`imprimir:${EXAM_SEED}:${number}`);
  const questions = drawMockExam(bank.questions, bank.exam.distribution, rng);
  const orders = questions.map(q => optionOrder(q, rng));
  const changeNumber = n => {
    const next = integerBetween(String(n), 1, 9999, 1);
    history.replaceState(null, '', `${location.pathname}?n=${next}`);
    assemble(bank, next);
  };

  fill(
    root,
    controls(number, changeNumber),
    el(
      'div',
      { class: 'sheet', id: 'sheet', dataset: { number: String(number) } },
      sheetHeader(bank.exam, number),
      questions.map((q, i) => printedQuestion(bank, q, orders[i], i)),
      el('h3', { text: 'Folha de respostas' }),
      el(
        'ol',
        { class: 'answers-grid' },
        questions.map((_, i) => el('li', { text: `${String(i + 1).padStart(2, '0')}.  A   B   C   D` }))
      ),
      annotatedAnswerKey(questions, orders, number)
    )
  );
}

loadBank()
  .then(bank => {
    const requested = integerBetween(urlParams().get('n') ?? '', 1, 9999, null);
    const number = requested ?? 1 + Math.floor(Math.random() * 9999);
    if (requested === null) history.replaceState(null, '', `${location.pathname}?n=${number}`);
    assemble(bank, number);
  })
  .catch(error => loadError(root, error));
