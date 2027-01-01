// Practice by subject, with grading and explanation right after each answer.
import { sortForPractice, percentage } from './core.mjs';
import { integerBetween } from './external-data.mjs';
import { loadBank } from './common.mjs';
import { readState } from './storage.mjs';
import { el, loadError, urlParams, u, fill } from './dom.mjs';
import { practiceQuestion } from './practice-question.mjs';

const root = document.getElementById('app-practice');
let bank;

function choiceScreen() {
  const state = readState();
  const quantity = el(
    'select',
    { id: 'practice-quantity' },
    el('option', { value: '10', text: '10 questões' }),
    el('option', { value: '20', text: '20 questões' }),
    el('option', { value: '0', text: 'Todas do assunto' })
  );
  const cards = [{ id: '', name: 'Todos os assuntos misturados' }, ...bank.modules].map(m => {
    const inModule = bank.questions.filter(q => !m.id || q.module === m.id);
    const seen = inModule.filter(q => state.questions[q.id]).length;
    return el(
      'li',
      {},
      el(
        'button',
        {
          class: 'card',
          type: 'button',
          dataset: { module: m.id },
          onClick: () => begin(m.id, '', Number(quantity.value)),
        },
        el('strong', { text: m.name }),
        el('span', { text: `${inModule.length} questões · você já viu ${seen}` })
      )
    );
  });
  fill(
    root,
    el(
      'div',
      { class: 'panel' },
      el(
        'div',
        { class: 'field' },
        el('label', { for: 'practice-quantity', text: 'Quantas questões por rodada?' }),
        quantity
      ),
      el('p', { class: 'muted', text: 'Escolha o assunto para começar.' })
    ),
    el('ul', { class: 'cards-grid' }, cards)
  );
}

function summaryScreen(score, total, repeat) {
  fill(
    root,
    el(
      'div',
      { class: 'panel', id: 'practice-summary' },
      el('h2', { tabindex: '-1', text: 'Rodada concluída' }),
      el(
        'p',
        { class: 'result-score' },
        el('strong', { text: String(score.correctCount) }),
        ` de ${total} acertos (${percentage(score.correctCount, total)}%)`
      ),
      score.missed.length
        ? el(
            'div',
            {},
            el('p', { text: 'Você errou estas questões. Elas foram para Minhas erradas:' }),
            el(
              'ul',
              {},
              score.missed.map(q => el('li', {}, el('a', { href: u(`/questoes/${q.id}/`), text: q.statement })))
            )
          )
        : el('p', { text: 'Nenhum erro nesta rodada.' }),
      el(
        'p',
        { class: 'actions' },
        el('button', {
          class: 'button',
          type: 'button',
          text: 'Mais uma rodada',
          onClick: repeat,
        }),
        score.missed.length
          ? el('a', { class: 'button button-light', href: u('/minhas-erradas/'), text: 'Revisar minhas erradas' })
          : null,
        el('a', { class: 'button button-light', href: u('/treino/'), text: 'Outro assunto' })
      )
    )
  );
  root.querySelector('h2').focus();
}

function begin(moduleId, topicId, quantity) {
  const module = bank.modules.find(m => m.id === moduleId);
  const topic = module?.topics.find(t => t.id === topicId);
  let questions = bank.questions.filter(q => (!module || q.module === module.id) && (!topic || q.topic === topic.id));
  questions = sortForPractice(questions, readState());
  if (quantity > 0) questions = questions.slice(0, quantity);
  if (!questions.length) {
    fill(
      root,
      el('p', { class: 'notice', text: 'Ainda não há questões para esta escolha.' }),
      el('p', {}, el('a', { class: 'button', href: u('/treino/'), text: 'Escolher outro assunto' }))
    );
    return;
  }
  const title = [module ? module.name : 'Todos os assuntos', topic ? topic.name : null].filter(Boolean).join(' · ');
  const score = { correctCount: 0, missed: [] };
  let index = 0;

  function show() {
    const q = questions[index];
    const isLast = index === questions.length - 1;
    const card = practiceQuestion(q, {
      bank,
      number: index + 1,
      total: questions.length,
      onAnswer: isCorrect => {
        if (isCorrect) score.correctCount++;
        else score.missed.push(q);
      },
      next: {
        label: isLast ? 'Ver o resumo' : 'Próxima questão',
        action: () => {
          index++;
          if (isLast) summaryScreen(score, questions.length, () => begin(moduleId, topicId, quantity));
          else show();
        },
      },
    });
    fill(
      root,
      el('p', { class: 'eyebrow', text: `Treino · ${title}` }),
      card,
      el('p', {}, el('a', { href: u('/treino/'), text: 'Trocar de assunto' }))
    );
    card.querySelector('.statement').focus();
  }

  show();
}

if (root) {
  loadBank()
    .then(data => {
      bank = data;
      const p = urlParams();
      // URL parameters only count if they match what exists in the bank; the rest is ignored.
      const module = bank.modules.find(x => x.id === p.get('m'));
      const topic = module?.topics.find(x => x.id === p.get('t'));
      if (module) begin(module.id, topic ? topic.id : '', integerBetween(p.get('n') ?? '10', 0, 500, 10));
      else choiceScreen();
    })
    .catch(error => loadError(root, error));
}
