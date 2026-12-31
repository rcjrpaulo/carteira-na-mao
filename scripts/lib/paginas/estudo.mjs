// Páginas que abrigam os aplicativos de estudo do navegador (src/js/): o HTML traz a explicação e o
// lugar onde o módulo desenha.
import { esc } from '../layout.mjs';

function simulado(contexto) {
  const { u, prova, modulos, porModulo, avisoIndependente, app } = contexto;
  return {
    caminho: '/simulado/',
    titulo: `Simulado da prova teórica do Detran: ${prova.questoes} questões com correção comentada`,
    descricao: `Faça um simulado completo da prova teórica da CNH: ${prova.questoes} questões, ${prova.minutos} minutos e aprovação com ${prova.acertos} acertos. No fim, revise cada questão com explicação.`,
    scripts: ['simulado'],
    migalhas: [['/simulado/', 'Simulado']],
    conteudo: `
<h1>Simulado da prova teórica</h1>
<p class="lide">${prova.questoes} questões sorteadas, ${prova.alternativas} alternativas cada, ${prova.minutos} minutos no relógio. Você é aprovado com ${prova.acertos} acertos ou mais, como na prova real.</p>
${app('app-simulado', 'Preparando o simulado…')}
<section class="sobre-app" aria-labelledby="t-como">
<h2 id="t-como">Como este simulado funciona</h2>
<ul>
<li>O formato segue a <a href="${u('/guias/como-e-a-prova-teorica/')}">Resolução Contran nº 1.020/2025</a>: ${prova.questoes} questões de múltipla escolha, ${prova.alternativas} alternativas com uma só correta, duração mínima de 1 hora e aprovação com ${prova.acertos} acertos.</li>
<li>Durante o simulado você não vê se acertou. A correção vem no fim, com a explicação e a base legal de cada questão.</li>
<li>Você pode pular questões e voltar depois. Questão em branco conta como erro.</li>
<li>As questões que você errar vão para <a href="${u('/minhas-erradas/')}">Minhas erradas</a>.</li>
<li>Quem tem direito a tempo ampliado na prova (dislexia, TDAH ou TEA) pode ligar o tempo em dobro antes de começar.</li>
</ul>
<h3>Quantas questões de cada assunto</h3>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Distribuição das questões do simulado"><table>
<thead><tr><th scope="col">Assunto</th><th scope="col">Questões no simulado</th><th scope="col">Questões no banco</th></tr></thead>
<tbody>${modulos.map(m => `<tr><td><a href="${u(`/assuntos/${m.id}/`)}">${esc(m.nome)}</a></td><td>${prova.distribuicao[m.id]}</td><td>${porModulo.get(m.id).length}</td></tr>`).join('')}</tbody>
</table></div>
<p class="suave">${esc(prova.notaDistribuicao)}</p>
</section>
${avisoIndependente}`,
  };
}

function treino(contexto) {
  const { u, modulos, porModulo, app } = contexto;
  return {
    caminho: '/treino/',
    titulo: 'Treino por assunto para a prova teórica da CNH',
    descricao:
      'Escolha um assunto da prova teórica do Detran e treine com correção na hora: cada resposta vem com explicação e base legal. Grátis, sem cadastro.',
    scripts: ['treino'],
    migalhas: [['/treino/', 'Treino']],
    conteudo: `
<h1>Treino por assunto</h1>
<p class="lide">Escolha um assunto. A cada resposta você vê na hora se acertou, a explicação e o artigo da lei.</p>
${app('app-treino', 'Carregando as questões…')}
<section class="sobre-app" aria-labelledby="t-assuntos-treino">
<h2 id="t-assuntos-treino">Assuntos disponíveis</h2>
<ul class="lista-simples">
${modulos.map(m => `<li><a href="${u(`/treino/?m=${m.id}`)}">${esc(m.nome)}</a>: ${porModulo.get(m.id).length} questões. <a href="${u(`/assuntos/${m.id}/`)}">Ver o conteúdo do assunto</a>.</li>`).join('\n')}
</ul>
<p>O treino dá prioridade às questões que você ainda não viu e às que mais errou.</p>
</section>`,
  };
}

function erradas(contexto) {
  const { app } = contexto;
  return {
    caminho: '/minhas-erradas/',
    titulo: 'Minhas erradas: revise as questões que você errou',
    descricao:
      'Revisão espaçada das questões que você errou nos simulados e treinos. A questão só sai da lista depois de três acertos seguidos, em dias diferentes.',
    scripts: ['erradas'],
    migalhas: [['/minhas-erradas/', 'Minhas erradas']],
    conteudo: `
<h1>Minhas erradas</h1>
<p class="lide">Tudo o que você erra no site vem para cá. A questão volta até você acertar 3 vezes seguidas.</p>
${app('app-erradas', 'Procurando as suas erradas…')}
<section class="sobre-app" aria-labelledby="t-como-erradas">
<h2 id="t-como-erradas">Como funciona a revisão</h2>
<ol>
<li>Errou uma questão em qualquer lugar do site: ela entra na lista e pode ser revisada na hora.</li>
<li>Acertou na revisão pela primeira vez: ela volta no dia seguinte.</li>
<li>Acertou de novo: ela volta depois de 3 dias.</li>
<li>Acertou pela terceira vez seguida: sai da lista. Se errar no meio do caminho, a contagem recomeça.</li>
</ol>
<p>A lista fica guardada só neste navegador. Se você limpar os dados do navegador ou trocar de aparelho, ela começa vazia.</p>
</section>`,
  };
}

function questaoDoDia(contexto) {
  const { u, app } = contexto;
  return {
    caminho: '/questao-do-dia/',
    titulo: 'Questão do dia da prova teórica da CNH',
    descricao:
      'Uma questão comentada por dia sobre legislação de trânsito, placas, direção defensiva e primeiros socorros. A mesma questão para todos, trocada à meia-noite.',
    scripts: ['questao-do-dia'],
    migalhas: [['/questao-do-dia/', 'Questão do dia']],
    conteudo: `
<h1>Questão do dia</h1>
<p class="lide">Uma questão por dia, a mesma para todo mundo. Ela muda à meia-noite, no horário de Brasília.</p>
${app('app-qdd', 'Buscando a questão de hoje…')}
<p>Quer mais? Faça um <a href="${u('/simulado/')}">simulado completo</a> ou veja <a href="${u('/questoes/')}">todas as questões comentadas</a>.</p>`,
  };
}

function progresso(contexto) {
  const { prova, app } = contexto;
  return {
    caminho: '/progresso/',
    titulo: 'Meu progresso nos estudos para a prova teórica',
    descricao:
      'Veja seus acertos por assunto, o histórico de simulados e um indicador honesto de como está seu desempenho. Os dados ficam só no seu navegador.',
    scripts: ['progresso'],
    migalhas: [['/progresso/', 'Progresso']],
    conteudo: `
<h1>Meu progresso</h1>
<p class="lide">Tudo aqui é calculado com as respostas que você deu neste navegador. Nada é enviado para servidor nenhum.</p>
${app('app-progresso', 'Calculando…')}
<section class="sobre-app" aria-labelledby="t-pronto">
<h2 id="t-pronto">Como o indicador "pronto para a prova?" é calculado</h2>
<ul>
<li><strong>Ainda sem dados:</strong> você fez menos de 3 simulados completos.</li>
<li><strong>Sinal verde:</strong> nos 3 últimos simulados você fez ${prova.acertos + 4} acertos ou mais (4 de folga sobre o mínimo) e nenhum assunto com pelo menos 10 respostas está abaixo de 70% de acerto.</li>
<li><strong>Sinal amarelo:</strong> a média dos 3 últimos simulados é de ${prova.acertos} acertos ou mais, mas sem folga ou com algum assunto fraco.</li>
<li><strong>Sinal vermelho:</strong> a média dos 3 últimos simulados está abaixo de ${prova.acertos} acertos.</li>
</ul>
<p>O indicador descreve o seu desempenho aqui no site. Ele não prevê nem garante o resultado da prova oficial, que usa outras questões.</p>
</section>`,
  };
}

function imprimir(contexto) {
  const { prova, app } = contexto;
  return {
    caminho: '/simulado-para-imprimir/',
    titulo: 'Simulado da prova teórica para imprimir, com gabarito comentado',
    descricao: `Gere um simulado de ${prova.questoes} questões da prova teórica da CNH para imprimir ou salvar em PDF, com folha de respostas e gabarito comentado no fim.`,
    scripts: ['imprimir'],
    classe: 'pagina-imprimir',
    semAnuncio: true,
    migalhas: [['/simulado-para-imprimir/', 'Simulado para imprimir']],
    conteudo: `
<div class="nao-imprimir">
<h1>Simulado para imprimir</h1>
<p class="lide">${prova.questoes} questões no formato da prova, com gabarito comentado no fim. Imprima ou salve em PDF pelo próprio navegador.</p>
</div>
${app('app-imprimir', 'Montando o simulado…')}`,
  };
}

export const paginasDeEstudo = contexto =>
  [simulado, treino, erradas, questaoDoDia, progresso, imprimir].map(pagina => pagina(contexto));
