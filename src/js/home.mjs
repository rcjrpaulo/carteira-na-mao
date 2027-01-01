// Home page: shows what the person can resume, if there is anything stored in the browser.
import { dueMissed } from './core.mjs';
import { readState, readJson } from './storage.mjs';
import { el, u } from './dom.mjs';

const box = document.getElementById('resume');
if (box) {
  const state = readState();
  const items = [];
  const inProgress = readJson('cnm:mock-exam');
  if (
    inProgress &&
    typeof inProgress === 'object' &&
    Number.isFinite(inProgress.endsAt) &&
    inProgress.endsAt > Date.now()
  )
    items.push(el('li', {}, el('a', { href: u('/simulado/'), text: 'Continuar o simulado em andamento' })));
  const due = dueMissed(state).length;
  if (due)
    items.push(
      el(
        'li',
        {},
        el('a', {
          href: u('/minhas-erradas/'),
          text: `Revisar ${due} ${due === 1 ? 'questão errada' : 'questões erradas'}`,
        })
      )
    );
  const lastExam = state.mockExams[state.mockExams.length - 1];
  if (lastExam)
    items.push(
      el(
        'li',
        {},
        `Último simulado: ${lastExam.correct} de ${lastExam.total} (${lastExam.passed ? 'aprovado' : 'reprovado'}). `,
        el('a', { href: u('/progresso/'), text: 'Ver meu progresso' })
      )
    );
  if (items.length) {
    box.append(el('h2', { text: 'Continue de onde parou' }), el('ul', {}, items));
    box.hidden = false;
  }
}
