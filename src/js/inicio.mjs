// Página inicial: mostra o que a pessoa pode retomar, se houver algo guardado no navegador.
import { erradasDevidas } from './nucleo.mjs';
import { lerEstado, lerJson } from './armazenamento.mjs';
import { el, u } from './dom.mjs';

const caixa = document.getElementById('retomar');
if (caixa) {
  const estado = lerEstado();
  const itens = [];
  const andamento = lerJson('cnm:simulado');
  if (andamento && typeof andamento === 'object' && Number.isFinite(andamento.fim) && andamento.fim > Date.now())
    itens.push(el('li', {}, el('a', { href: u('/simulado/'), text: 'Continuar o simulado em andamento' })));
  const devidas = erradasDevidas(estado).length;
  if (devidas)
    itens.push(
      el(
        'li',
        {},
        el('a', {
          href: u('/minhas-erradas/'),
          text: `Revisar ${devidas} ${devidas === 1 ? 'questão errada' : 'questões erradas'}`,
        })
      )
    );
  const ultimo = estado.simulados[estado.simulados.length - 1];
  if (ultimo)
    itens.push(
      el(
        'li',
        {},
        `Último simulado: ${ultimo.acertos} de ${ultimo.total} (${ultimo.aprovado ? 'aprovado' : 'reprovado'}). `,
        el('a', { href: u('/progresso/'), text: 'Ver meu progresso' })
      )
    );
  if (itens.length) {
    caixa.append(el('h2', { text: 'Continue de onde parou' }), el('ul', {}, itens));
    caixa.hidden = false;
  }
}
