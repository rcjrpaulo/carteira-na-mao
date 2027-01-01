// Daily question: the same for everyone, chosen by the date (Brasília time zone).
import { dailyQuestion, brazilDateISO } from './core.mjs';
import { normalizeDailyQuestion } from './external-data.mjs';
import { loadBank } from './common.mjs';
import { readJson, writeJson } from './storage.mjs';
import { el, loadError, u, fill } from './dom.mjs';
import { practiceQuestion } from './practice-question.mjs';

const KEY = 'cnm:daily-question';
const root = document.getElementById('app-daily-question');

loadBank()
  .then(bank => {
    const today = brazilDateISO();
    const q = dailyQuestion(bank.questions, today);
    const saved = normalizeDailyQuestion(readJson(KEY));
    const alreadyAnswered =
      Boolean(saved) && saved.date === today && saved.id === q.id && saved.chosen < q.options.length;
    const [year, month, day] = today.split('-');
    const card = practiceQuestion(q, {
      bank,
      savedAnswer: alreadyAnswered ? saved.chosen : null,
      onAnswer: (isCorrect, state, chosen) => writeJson(KEY, { date: today, id: q.id, chosen }),
    });
    fill(
      root,
      el('p', {
        class: 'eyebrow',
        id: 'daily-question-date',
        dataset: { id: q.id },
        text: `Questão de ${day}/${month}/${year}`,
      }),
      card,
      alreadyAnswered
        ? el('p', { class: 'notice', text: 'Você já respondeu a questão de hoje. Amanhã tem outra.' })
        : null,
      el(
        'p',
        { class: 'actions' },
        el('a', { class: 'button button-light', href: u(`/treino/?m=${q.module}`), text: 'Treinar mais deste assunto' })
      )
    );
  })
  .catch(error => loadError(root, error));
