// Gera o HTML de cada tipo de página. Cada função devolve uma lista de
// { caminho, titulo, descricao, conteudo, ... } que o build passa para site.pagina().
import { esc, reais, dataExtenso, dataCurta } from './layout.mjs';
import { lerGuia } from './markdown.mjs';
import { tiposDePlaca, marcasViarias } from '../../src/placas.mjs';

const DIFICULDADE = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };
const LETRAS = ['A', 'B', 'C', 'D', 'E'];

function cortar(texto, max) {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

export function gerarPaginas(c, site) {
  const { u, abs, adSlot, blocoApoio, blocoAfiliados } = site;
  const { prova, modulos, questoes, placas, estados, tabelas, licencas, config } = c;
  const paginas = [];
  const add = p => paginas.push(p);

  const moduloDe = new Map(modulos.map(m => [m.id, m]));
  const temaDe = q => moduloDe.get(q.modulo).temas.find(t => t.id === q.tema);
  const placaDe = new Map(placas.map(p => [p.codigo, p]));
  const porModulo = new Map(modulos.map(m => [m.id, questoes.filter(q => q.modulo === m.id)]));
  const tipos = tiposDePlaca();
  const guias = c.guias
    .map(g => ({ slug: g.slug, ...lerGuia(g.texto, u) }))
    .sort((a, b) => Number(a.dados.ordem) - Number(b.dados.ordem));
  const conferido = dataCurta(prova.conferidoEm);

  const imgPlaca = (p, tam, alt) =>
    `<img class="placa-img" src="${u(`/assets/placas/${p.slug}.svg`)}" alt="${esc(alt ?? `Placa ${p.exemplo ? '' : `${p.codigo} `}${p.nome}`)}" width="${tam}" height="${tam}" loading="lazy" decoding="async">`;
  const linkQuestao = q =>
    `<li><a href="${u(`/questoes/${q.id}/`)}">${esc(q.enunciado)}</a>${q.placa ? ' <span class="etiqueta">com placa</span>' : ''}</li>`;
  const avisoIndependente = `<p class="aviso">Aviso: o ${esc(config.nome)} é material de estudo independente, sem vínculo com Detran, Senatran ou Contran. As questões são originais, escritas sobre o conteúdo oficial, e não são cópia do Banco Nacional de Questões.</p>`;
  const app = (id, texto) =>
    `<div id="${id}" class="app" aria-live="polite"><p class="carregando">${texto}</p></div><noscript><p class="aviso">Esta parte do site precisa de JavaScript ligado no navegador. O conteúdo de estudo (questões comentadas, placas, tabelas e guias) pode ser lido sem ele.</p></noscript>`;

  // ---------------------------------------------------------------- Início
  const faqHome = [
    [
      'O simulado é igual à prova do Detran?',
      `O formato é o mesmo previsto na Resolução Contran nº 1.020/2025: ${prova.questoes} questões de múltipla escolha, ${prova.alternativas} alternativas cada, ${prova.minutos} minutos e aprovação com ${prova.acertos} acertos. As questões, porém, são originais do site. Elas cobrem o mesmo conteúdo, mas não são as do Banco Nacional de Questões.`,
    ],
    [
      'Preciso fazer cadastro?',
      'Não. O site não tem login nem cadastro. Seu progresso fica guardado apenas no seu navegador e você pode apagá-lo quando quiser na página Progresso.',
    ],
    [
      'O site é gratuito?',
      'Sim, todo o conteúdo é gratuito. Se houver anúncios ou links de afiliado, eles aparecem sempre identificados como tal.',
    ],
    [
      'Dá para tirar a CNH sem autoescola?',
      'Para as categorias A e B, sim. Desde dezembro de 2025 o curso teórico pode ser feito gratuitamente pelo aplicativo CNH do Brasil e as aulas práticas podem ser com instrutor autônomo autorizado. As provas e os exames continuam obrigatórios. Veja o guia sobre CNH sem autoescola.',
    ],
    [
      'Fazer simulados garante a aprovação?',
      'Não. Nenhum site pode garantir aprovação. O simulado mostra como está o seu desempenho e quais assuntos precisam de mais estudo.',
    ],
  ];
  const placasDestaque = ['R-1', 'R-2', 'R-6c', 'R-19', 'A-18', 'A-14', 'R-3', 'A-12']
    .map(cod => placaDe.get(cod))
    .filter(Boolean);
  add({
    caminho: '/',
    titulo: `${config.nome}: simulado da prova teórica da CNH com respostas comentadas`,
    descricao: `Simulado grátis no formato da prova teórica do Detran: ${prova.questoes} questões, ${prova.minutos} minutos, ${prova.acertos} acertos para passar. Toda resposta tem explicação e base legal.`,
    classe: 'pagina-inicio',
    scripts: ['inicio'],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: config.nome,
        url: abs('/'),
        inLanguage: 'pt-BR',
        description: 'Simulados e material de estudo para a prova teórica da CNH.',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqHome.map(([p, r]) => ({
          '@type': 'Question',
          name: p,
          acceptedAnswer: { '@type': 'Answer', text: r },
        })),
      },
    ],
    conteudo: `
<section class="heroi">
<div>
<p class="sobretitulo">Prova teórica da CNH</p>
<h1>Estude para a prova do Detran entendendo o porquê de cada resposta</h1>
<p class="heroi-texto">Simulado no formato da prova, treino por assunto e revisão do que você erra. Cada questão vem com explicação e com o artigo da lei que sustenta a resposta. Grátis e sem cadastro.</p>
<p class="acoes"><a class="botao botao-grande" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve botao-grande" href="${u('/treino/')}">Treinar por assunto</a></p>
</div>
<dl class="placar-prova" aria-label="Formato da prova teórica">
<div><dt>Questões</dt><dd>${prova.questoes}</dd></div>
<div><dt>Para passar</dt><dd>${prova.acertos}</dd></div>
<div><dt>Minutos</dt><dd>${prova.minutos}</dd></div>
<div><dt>Alternativas</dt><dd>${prova.alternativas}</dd></div>
<p>Regras da <a href="${u('/guias/como-e-a-prova-teorica/')}">Resolução Contran nº 1.020/2025</a>, conferidas em ${conferido}.</p>
</dl>
</section>
<div id="retomar" class="retomar" hidden></div>
<section aria-labelledby="t-estudar">
<h2 id="t-estudar">Como você quer estudar hoje?</h2>
<ul class="grade-cartoes">
<li><a class="cartao" href="${u('/simulado/')}"><strong>Simulado completo</strong><span>${prova.questoes} questões, relógio correndo e resultado de aprovado ou reprovado, com revisão comentada.</span></a></li>
<li><a class="cartao" href="${u('/treino/')}"><strong>Treino por assunto</strong><span>Escolha um assunto e veja a explicação logo depois de cada resposta.</span></a></li>
<li><a class="cartao" href="${u('/minhas-erradas/')}"><strong>Minhas erradas</strong><span>O site repete o que você errou até você acertar ${3} vezes seguidas.</span></a></li>
<li><a class="cartao" href="${u('/questao-do-dia/')}"><strong>Questão do dia</strong><span>Uma questão nova por dia, a mesma para todo mundo.</span></a></li>
<li><a class="cartao" href="${u('/placas/')}"><strong>Placas de trânsito</strong><span>${placas.length} placas para consultar e um quiz para treinar o reconhecimento.</span></a></li>
<li><a class="cartao" href="${u('/progresso/')}"><strong>Meu progresso</strong><span>Acertos por assunto, histórico de simulados e um retrato honesto de como você está.</span></a></li>
</ul>
</section>
<section aria-labelledby="t-assuntos">
<h2 id="t-assuntos">Assuntos da prova</h2>
<p>O conteúdo oficial do curso teórico tem quatro blocos (Portaria Senatran nº 923/2025). Aqui eles estão divididos em seis assuntos, com ${questoes.length} questões comentadas.</p>
<ul class="grade-cartoes grade-assuntos">
${modulos.map(m => `<li><a class="cartao" href="${u(`/assuntos/${m.id}/`)}"><strong>${esc(m.nome)}</strong><span>${esc(m.descricao)}</span><span class="cartao-rodape">${porModulo.get(m.id).length} questões</span></a></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="t-placas" class="faixa-placas">
<h2 id="t-placas">Placas que mais confundem</h2>
<ul class="fila-placas">
${placasDestaque.map(p => `<li><a href="${u(`/placas/${p.slug}/`)}">${imgPlaca(p, 84)}<span>${esc(p.nome)}</span></a></li>`).join('\n')}
</ul>
<p><a href="${u('/placas/')}">Ver todas as placas</a> ou <a href="${u('/placas/quiz/')}">fazer o quiz de placas</a>.</p>
</section>
<section aria-labelledby="t-guias">
<h2 id="t-guias">Guias para tirar a CNH</h2>
<ul class="lista-guias">
${guias
  .slice(0, 6)
  .map(
    g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.dados.titulo)}</a><span>${esc(g.dados.resumo)}</span></li>`
  )
  .join('\n')}
</ul>
<p><a href="${u('/guias/')}">Ver todos os ${guias.length} guias</a>, as <a href="${u('/tabelas/')}">tabelas de multas, pontos e velocidade</a> e o <a href="${u('/detran/')}">Detran do seu estado</a>.</p>
</section>
<section aria-labelledby="t-faq">
<h2 id="t-faq">Perguntas frequentes</h2>
${faqHome.map(([p, r]) => `<details class="faq"><summary>${esc(p)}</summary><p>${esc(r)}</p></details>`).join('\n')}
</section>
${avisoIndependente}
${blocoApoio()}`,
  });

  // ---------------------------------------------------------------- Simulado
  add({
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
  });

  // ---------------------------------------------------------------- Treino
  add({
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
  });

  // ---------------------------------------------------------------- Minhas erradas
  add({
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
  });

  // ---------------------------------------------------------------- Questão do dia
  add({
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
  });

  // ---------------------------------------------------------------- Progresso
  add({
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
  });

  // ---------------------------------------------------------------- Imprimir
  add({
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
  });

  // ---------------------------------------------------------------- Assuntos
  add({
    caminho: '/assuntos/',
    titulo: 'Assuntos da prova teórica da CNH: o que cai e como estudar',
    descricao:
      'Os assuntos cobrados na prova teórica do Detran, organizados conforme o conteúdo oficial da Portaria Senatran 923/2025, com questões comentadas de cada um.',
    migalhas: [['/assuntos/', 'Assuntos']],
    conteudo: `
<h1>Assuntos da prova teórica</h1>
<p class="lide">O conteúdo do curso teórico da primeira habilitação está na Portaria Senatran nº 923/2025, em quatro blocos. Para estudar, dividimos esses blocos em seis assuntos.</p>
<ul class="grade-cartoes grade-assuntos">
${modulos.map(m => `<li><a class="cartao" href="${u(`/assuntos/${m.id}/`)}"><strong>${esc(m.nome)}</strong><span>${esc(m.descricao)}</span><span class="cartao-rodape">${porModulo.get(m.id).length} questões · bloco oficial: ${esc(m.bloco)}</span></a></li>`).join('\n')}
</ul>
<h2>Os quatro blocos oficiais</h2>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Blocos oficiais e assuntos do site"><table>
<thead><tr><th scope="col">Bloco da Portaria 923/2025</th><th scope="col">Assuntos no site</th></tr></thead>
<tbody>${[...new Set(modulos.map(m => m.bloco))]
      .map(
        b =>
          `<tr><td>${esc(b)}</td><td>${modulos
            .filter(m => m.bloco === b)
            .map(m => `<a href="${u(`/assuntos/${m.id}/`)}">${esc(m.nome)}</a>`)
            .join(', ')}</td></tr>`
      )
      .join('')}</tbody>
</table></div>
<p>Fonte: <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf" rel="noopener noreferrer external">Portaria Senatran nº 923, de 10 de dezembro de 2025</a>. Veja também <a href="${u('/guias/como-e-a-prova-teorica/')}">como é a prova teórica</a>.</p>`,
  });

  for (const m of modulos) {
    const qs = porModulo.get(m.id);
    add({
      caminho: `/assuntos/${m.id}/`,
      titulo: `${m.nome}: questões comentadas para a prova teórica`,
      descricao: cortar(
        `${m.nome} na prova teórica da CNH: ${m.descricao} ${qs.length} questões com explicação e base legal.`,
        160
      ),
      migalhas: [
        ['/assuntos/', 'Assuntos'],
        [`/assuntos/${m.id}/`, m.nome],
      ],
      conteudo: `
<p class="sobretitulo">Assunto da prova · bloco oficial "${esc(m.bloco)}"</p>
<h1>${esc(m.nome)}</h1>
<p class="lide">${esc(m.descricao)}</p>
<p class="acoes"><a class="botao" href="${u(`/treino/?m=${m.id}`)}">Treinar este assunto</a> <a class="botao botao-leve" href="${u('/simulado/')}">Fazer simulado completo</a></p>
<p>No simulado do site, ${prova.distribuicao[m.id]} das ${prova.questoes} questões são deste assunto. O banco tem ${qs.length} questões sobre ele.</p>
<h2>Temas</h2>
<ul class="grade-cartoes">
${m.temas
  .map(t => {
    const n = qs.filter(q => q.tema === t.id).length;
    return `<li><a class="cartao" href="${u(`/assuntos/${m.id}/${t.id}/`)}"><strong>${esc(t.nome)}</strong><span>${esc(t.descricao)}</span><span class="cartao-rodape">${n} ${n === 1 ? 'questão' : 'questões'}</span></a></li>`;
  })
  .join('\n')}
</ul>
${m.id === 'sinalizacao' ? `<p>Para consultar as placas uma a uma, veja o <a href="${u('/placas/')}">catálogo de placas de trânsito</a>.</p>` : ''}
${m.id === 'infracoes' ? `<p>Para consulta rápida, veja as tabelas de <a href="${u('/tabelas/infracoes-e-pontos/')}">infrações e pontos</a> e de <a href="${u('/tabelas/valores-das-multas/')}">valores das multas</a>.</p>` : ''}
${m.id === 'circulacao' ? `<p>Para consulta rápida, veja a tabela de <a href="${u('/tabelas/limites-de-velocidade/')}">limites de velocidade por tipo de via</a>.</p>` : ''}
<h2>Todas as questões de ${esc(m.nome.toLowerCase())}</h2>
<ol class="lista-questoes">
${qs.map(linkQuestao).join('\n')}
</ol>`,
    });
    for (const t of m.temas) {
      const qt = qs.filter(q => q.tema === t.id);
      add({
        caminho: `/assuntos/${m.id}/${t.id}/`,
        titulo: `${t.nome}: questões comentadas (${m.nome})`,
        descricao: cortar(
          `${t.nome} na prova teórica da CNH. ${t.descricao} ${qt.length} ${qt.length === 1 ? 'questão comentada' : 'questões comentadas'} com base legal.`,
          160
        ),
        migalhas: [
          ['/assuntos/', 'Assuntos'],
          [`/assuntos/${m.id}/`, m.nome],
          [`/assuntos/${m.id}/${t.id}/`, t.nome],
        ],
        conteudo: `
<p class="sobretitulo">Tema de <a href="${u(`/assuntos/${m.id}/`)}">${esc(m.nome)}</a></p>
<h1>${esc(t.nome)}</h1>
<p class="lide">${esc(t.descricao)}</p>
<p class="acoes"><a class="botao" href="${u(`/treino/?m=${m.id}&t=${t.id}`)}">Treinar este tema</a></p>
<h2>Questões comentadas</h2>
${qt.length ? `<ol class="lista-questoes">${qt.map(linkQuestao).join('\n')}</ol>` : '<p>Ainda não há questões deste tema no banco. Ele faz parte do conteúdo oficial e receberá questões nas próximas atualizações.</p>'}
<h2>Outros temas de ${esc(m.nome.toLowerCase())}</h2>
<ul class="lista-simples">${m.temas
          .filter(x => x.id !== t.id)
          .map(x => `<li><a href="${u(`/assuntos/${m.id}/${x.id}/`)}">${esc(x.nome)}</a></li>`)
          .join('')}</ul>`,
      });
    }
  }

  // ---------------------------------------------------------------- Questões
  add({
    caminho: '/questoes/',
    titulo: `Questões comentadas da prova teórica da CNH (${questoes.length} questões)`,
    descricao: `Lista com as ${questoes.length} questões do site sobre legislação de trânsito, sinalização, direção defensiva, primeiros socorros e meio ambiente, todas com resposta comentada.`,
    migalhas: [['/questoes/', 'Questões']],
    conteudo: `
<h1>Todas as questões comentadas</h1>
<p class="lide">${questoes.length} questões originais, cada uma com resposta, explicação e base legal. Clique para ver a página da questão.</p>
${avisoIndependente}
${modulos.map(m => `<h2 id="${m.id}">${esc(m.nome)} <span class="contagem">(${porModulo.get(m.id).length})</span></h2>\n<ol class="lista-questoes">${porModulo.get(m.id).map(linkQuestao).join('\n')}</ol>`).join('\n')}`,
  });

  questoes.forEach((q, indice) => {
    const m = moduloDe.get(q.modulo);
    const t = temaDe(q);
    const placa = q.placa ? placaDe.get(q.placa) : null;
    const doTema = questoes.filter(x => x.id !== q.id && x.modulo === q.modulo && x.tema === q.tema);
    const doModulo = questoes.filter(x => x.id !== q.id && x.modulo === q.modulo && x.tema !== q.tema);
    const relacionadas = [...doTema, ...doModulo].slice(0, 5);
    const anterior = questoes[indice - 1];
    const proxima = questoes[indice + 1];
    add({
      caminho: `/questoes/${q.id}/`,
      titulo: `${cortar(q.enunciado, 78)} (questão ${q.id})`,
      descricao: cortar(
        `Questão ${q.id} de ${m.nome.toLowerCase()}, tema ${t.nome.toLowerCase()}, com resposta comentada. Base legal: ${q.base}.`,
        165
      ),
      scripts: ['questao'],
      ogTipo: 'article',
      migalhas: [
        ['/assuntos/', 'Assuntos'],
        [`/assuntos/${m.id}/`, m.nome],
        [`/assuntos/${m.id}/${t.id}/`, t.nome],
        [`/questoes/${q.id}/`, `Questão ${q.id}`],
      ],
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'Quiz',
          name: `Questão ${q.id}: ${m.nome}`,
          inLanguage: 'pt-BR',
          about: { '@type': 'Thing', name: `Prova teórica da CNH: ${t.nome}` },
          educationalUse: 'Preparação para a prova teórica de habilitação',
          author: { '@type': 'Organization', name: `Equipe ${config.nome}` },
          hasPart: [
            {
              '@type': 'Question',
              eduQuestionType: 'Multiple choice',
              text: q.enunciado,
              ...(placa ? { image: abs(`/assets/placas/${placa.slug}.svg`) } : {}),
              suggestedAnswer: q.alternativas
                .filter((_, i) => i !== q.correta)
                .map(a => ({ '@type': 'Answer', text: a })),
              acceptedAnswer: {
                '@type': 'Answer',
                text: q.alternativas[q.correta],
                answerExplanation: { '@type': 'Comment', text: `${q.explicacao} Base legal: ${q.base}.` },
              },
            },
          ],
        },
      ],
      conteudo: `
<article class="pagina-questao">
<p class="sobretitulo">Questão ${q.id} · <a href="${u(`/assuntos/${m.id}/`)}">${esc(m.nome)}</a> · <a href="${u(`/assuntos/${m.id}/${t.id}/`)}">${esc(t.nome)}</a> · dificuldade ${DIFICULDADE[q.dificuldade].toLowerCase()}</p>
<h1 class="enunciado-titulo">${esc(q.enunciado)}</h1>
<div id="questao-interativa">
${placa ? `<p class="questao-placa">${imgPlaca(placa, 150, 'Imagem da placa citada na questão')}</p>` : ''}
<ol class="alternativas-estaticas" type="A">
${q.alternativas.map(a => `<li>${esc(a)}</li>`).join('\n')}
</ol>
<details class="resposta">
<summary>Ver a resposta e a explicação</summary>
<p><strong>Resposta correta:</strong> ${LETRAS[q.correta]}) ${esc(q.alternativas[q.correta])}</p>
<p>${esc(q.explicacao)}</p>
<p class="base-legal"><strong>Base legal:</strong> ${esc(q.base)}</p>
</details>
</div>
<script type="application/json" id="dados-questao">${JSON.stringify({ q, placa: placa ? { slug: placa.slug } : null }).replace(/</g, '\\u003c')}</script>
${placa ? `<p>Esta questão usa a placa <a href="${u(`/placas/${placa.slug}/`)}">${esc(placa.codigo)}, ${esc(placa.nome.toLowerCase())}</a>.</p>` : ''}
<p class="acoes"><a class="botao" href="${u(`/treino/?m=${m.id}&t=${t.id}`)}">Treinar mais questões deste tema</a> <a class="botao botao-leve" href="${u('/simulado/')}">Fazer um simulado</a></p>
</article>
${adSlot('questao')}
<section aria-labelledby="t-relacionadas">
<h2 id="t-relacionadas">Questões relacionadas</h2>
<ul class="lista-questoes">${relacionadas.map(linkQuestao).join('\n')}</ul>
</section>
<nav class="anterior-proxima" aria-label="Outras questões">
${anterior ? `<a rel="prev" href="${u(`/questoes/${anterior.id}/`)}">Questão anterior (${anterior.id})</a>` : '<span></span>'}
${proxima ? `<a rel="next" href="${u(`/questoes/${proxima.id}/`)}">Próxima questão (${proxima.id})</a>` : '<span></span>'}
</nav>
<p class="suave">Questão original da Equipe ${esc(config.nome)}, conferida em ${conferido}. Achou um erro? <a href="${u('/contato/')}">Avise a gente</a>.</p>`,
    });
  });

  // ---------------------------------------------------------------- Placas
  const marcas = marcasViarias();
  const cartaoPlaca = p =>
    `<li><a href="${u(`/placas/${p.slug}/`)}">${imgPlaca(p, 96)}<span class="placa-codigo">${p.exemplo ? 'Exemplo' : esc(p.codigo)}</span><span class="placa-nome">${esc(p.nome.replace(' (exemplo)', ''))}</span></a></li>`;
  const nCommons = placas.filter(p => p.origem === 'commons').length;
  add({
    caminho: '/placas/',
    titulo: 'Placas de trânsito do Brasil: significado de cada uma',
    descricao: `Catálogo com ${placas.length} placas de trânsito brasileiras (regulamentação, advertência e indicação), com o significado de cada uma, pintura de solo, semáforo e sinais do agente.`,
    migalhas: [['/placas/', 'Placas']],
    conteudo: `
<h1>Placas de trânsito</h1>
<p class="lide">${placas.length} placas para consultar, com o significado e a conduta esperada. Clique em uma placa para ver os detalhes e as questões em que ela aparece.</p>
<p class="acoes"><a class="botao" href="${u('/placas/quiz/')}">Fazer o quiz de placas</a> <a class="botao botao-leve" href="${u('/treino/?m=sinalizacao')}">Treinar questões de sinalização</a></p>
<nav class="indice-pagina" aria-label="Nesta página"><a href="#regulamentacao">Regulamentação</a><a href="#advertencia">Advertência</a><a href="#indicacao">Indicação</a><a href="#horizontal">Pintura de solo</a><a href="#semaforo">Semáforo</a><a href="#agente">Sinais do agente</a></nav>
${['regulamentacao', 'advertencia', 'indicacao']
  .map(tipo => {
    const lista = placas.filter(p => p.tipo === tipo);
    return `<section aria-labelledby="${tipo}"><h2 id="${tipo}">${tipos[tipo].plural} <span class="contagem">(${lista.length})</span></h2><p>${esc(tipos[tipo].resumo)}</p>${tipo === 'indicacao' ? '<p class="suave">As placas de indicação variam conforme o lugar e o texto. Os desenhos abaixo são exemplos ilustrativos de cada grupo, com textos fictícios.</p>' : ''}<ul class="grade-placas">${lista.map(cartaoPlaca).join('\n')}</ul></section>`;
  })
  .join('\n')}
<section aria-labelledby="horizontal">
<h2 id="horizontal">Sinalização horizontal (pintura de solo)</h2>
<p>As marcas pintadas no pavimento organizam o fluxo e complementam as placas. A cor diz muito: amarelo separa sentidos opostos; branco separa faixas do mesmo sentido e marca travessias; vermelho marca ciclovias e ciclofaixas; azul aparece em símbolos como o de vagas reservadas.</p>
<ul class="grade-marcas">
${marcas.map(x => `<li>${x.svg}<strong>${esc(x.nome)}</strong><span>${esc(x.significado)}</span></li>`).join('\n')}
</ul>
</section>
<section aria-labelledby="semaforo">
<h2 id="semaforo">Semáforo</h2>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Luzes do semáforo"><table>
<thead><tr><th scope="col">Luz</th><th scope="col">O que significa para o condutor</th></tr></thead>
<tbody>
<tr><td><span class="luz luz-vermelha" aria-hidden="true"></span> Vermelha</td><td>Pare. Avançar o sinal vermelho é infração gravíssima (CTB, art. 208).</td></tr>
<tr><td><span class="luz luz-amarela" aria-hidden="true"></span> Amarela</td><td>Atenção: o sinal vai fechar. Pare, a não ser que a parada crie perigo para quem vem atrás.</td></tr>
<tr><td><span class="luz luz-verde" aria-hidden="true"></span> Verde</td><td>Siga, se o cruzamento estiver livre. Não entre se for ficar parado no meio dele.</td></tr>
<tr><td><span class="luz luz-amarela luz-pisca" aria-hidden="true"></span> Amarela piscando</td><td>Atenção redobrada: reduza e siga com cuidado, respeitando as regras de preferência.</td></tr>
</tbody></table></div>
</section>
<section aria-labelledby="agente">
<h2 id="agente">Sinais do agente de trânsito</h2>
<p>As ordens do agente de trânsito valem mais do que o semáforo, as placas e as demais regras (CTB, art. 89). Os sinais de apito são três:</p>
<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Sinais sonoros do agente"><table>
<thead><tr><th scope="col">Sinal de apito</th><th scope="col">Significado</th></tr></thead>
<tbody>
<tr><td>Um silvo breve</td><td>Siga</td></tr>
<tr><td>Dois silvos breves</td><td>Pare</td></tr>
<tr><td>Um silvo longo</td><td>Diminua a marcha</td></tr>
</tbody></table></div>
<h3>Ordem de prevalência da sinalização</h3>
<ol>
<li>Ordens do agente de trânsito.</li>
<li>Indicações do semáforo.</li>
<li>Indicações das placas e demais sinais.</li>
<li>Normas gerais de circulação.</li>
</ol>
</section>
<p class="suave">Fonte dos nomes e significados: Anexo II do Código de Trânsito Brasileiro e regulamentação de sinalização do Contran. ${nCommons ? `${nCommons} desenhos vêm do Wikimedia Commons, em domínio público; os demais foram desenhados pela equipe do site.` : 'Os desenhos foram feitos pela equipe do site.'} Veja os <a href="${u('/placas/creditos/')}">créditos e licenças das imagens</a>.</p>`,
  });

  add({
    caminho: '/placas/quiz/',
    titulo: 'Quiz de placas de trânsito: você reconhece todas?',
    descricao:
      'Teste se você reconhece as placas de trânsito brasileiras. Dez placas por rodada, com o significado de cada uma logo depois da resposta. Grátis.',
    scripts: ['placas-quiz'],
    migalhas: [
      ['/placas/', 'Placas'],
      ['/placas/quiz/', 'Quiz'],
    ],
    conteudo: `
<h1>Quiz de placas</h1>
<p class="lide">Dez placas por rodada. Olhe o desenho e escolha o nome certo.</p>
${app('app-placas', 'Separando as placas…')}
<p>Prefere estudar antes? Veja o <a href="${u('/placas/')}">catálogo de placas</a>.</p>`,
  });

  add({
    caminho: '/placas/creditos/',
    titulo: 'Créditos e licenças das imagens das placas',
    descricao:
      'Origem e licença de cada imagem de placa de trânsito usada no site: arquivos em domínio público do Wikimedia Commons e desenhos próprios feitos por código.',
    migalhas: [
      ['/placas/', 'Placas'],
      ['/placas/creditos/', 'Créditos das imagens'],
    ],
    conteudo: `
<h1>Créditos e licenças das imagens</h1>
<p>As placas de trânsito brasileiras são definidas em norma pública (Anexo II do Código de Trânsito Brasileiro e regulamentação do Contran). As imagens do site têm duas origens:</p>
<ul>
<li><strong>Desenho próprio:</strong> ${placas.filter(p => p.origem === 'codigo').length} placas e os diagramas de pintura de solo foram desenhados por código pela equipe do site, seguindo o padrão oficial de formas e cores.</li>
<li><strong>Wikimedia Commons, domínio público:</strong> ${nCommons} placas vêm de arquivos marcados como domínio público na página de cada arquivo. A lista está abaixo, com link para a origem. Removemos apenas comentários e metadados de editor; o desenho não foi alterado.</li>
</ul>
${
  nCommons
    ? `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="Arquivos do Wikimedia Commons"><table>
<thead><tr><th scope="col">Placa</th><th scope="col">Arquivo de origem</th><th scope="col">Autor indicado</th><th scope="col">Enviado por</th><th scope="col">Licença</th><th scope="col">Consulta</th></tr></thead>
<tbody>${placas
        .filter(p => p.origem === 'commons')
        .map(p => {
          const l = licencas[p.codigo];
          return `<tr><td><a href="${u(`/placas/${p.slug}/`)}">${esc(p.codigo)}</a></td><td><a href="${esc(l.pagina)}" rel="noopener noreferrer external">${esc(l.titulo)}</a></td><td>${esc(l.autor)}</td><td>${esc(l.enviadoPor)}</td><td>${esc(l.licenca)}</td><td>${dataCurta(l.consultadoEm)}</td></tr>`;
        })
        .join('')}</tbody></table></div>`
    : ''
}`,
  });

  for (const p of placas) {
    const usadas = questoes.filter(q => q.placa === p.codigo);
    const vizinhas = placas.filter(x => x.tipo === p.tipo && x.codigo !== p.codigo);
    const i = placas.filter(x => x.tipo === p.tipo).findIndex(x => x.codigo === p.codigo);
    const perto = [...vizinhas.slice(Math.max(0, i - 3), i), ...vizinhas.slice(i, i + 3)].slice(0, 6);
    const rotulo = p.exemplo ? p.nome : `Placa ${p.codigo}: ${p.nome}`;
    const lic = licencas[p.codigo];
    add({
      caminho: `/placas/${p.slug}/`,
      titulo: p.exemplo
        ? `${p.nome.replace(' (exemplo)', '')}: como reconhecer`
        : `Placa ${p.codigo} (${p.nome}): o que significa`,
      descricao: cortar(
        `${p.exemplo ? p.nome.replace(' (exemplo)', '') : `Placa ${p.codigo}, ${p.nome.toLowerCase()}`}. ${p.significado} Veja como reconhecer e o que fazer ao encontrá-la.`,
        165
      ),
      migalhas: [
        ['/placas/', 'Placas'],
        [`/placas/${p.slug}/`, p.exemplo ? p.nome.replace(' (exemplo)', '') : p.codigo],
      ],
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'DefinedTerm',
          name: p.nome,
          ...(p.exemplo ? {} : { termCode: p.codigo }),
          description: p.significado,
          image: abs(`/assets/placas/${p.slug}.svg`),
          inDefinedTermSet: {
            '@type': 'DefinedTermSet',
            name: `Placas de trânsito do Brasil: ${tipos[p.tipo].nome.toLowerCase()}`,
            url: abs('/placas/'),
          },
        },
      ],
      conteudo: `
<article class="pagina-placa">
<div class="placa-topo">
<div class="placa-grande">${imgPlaca(p, 220)}</div>
<div>
<p class="sobretitulo">${esc(tipos[p.tipo].plural)}${p.exemplo ? ' · exemplo ilustrativo' : ` · código ${esc(p.codigo)}`}</p>
<h1>${esc(rotulo)}</h1>
<p class="lide">${esc(p.significado)}</p>
</div>
</div>
<h2>O que fazer</h2>
<p>${esc(p.dica)}</p>
<h2>Como reconhecer</h2>
<p>${esc(tipos[p.tipo].resumo)}</p>
${usadas.length ? `<h2>Questões com esta placa</h2><ul class="lista-questoes">${usadas.map(linkQuestao).join('')}</ul>` : ''}
<p class="acoes"><a class="botao" href="${u('/placas/quiz/')}">Treinar no quiz de placas</a> <a class="botao botao-leve" href="${u('/placas/')}">Ver todas as placas</a></p>
</article>
<section aria-labelledby="t-vizinhas">
<h2 id="t-vizinhas">Outras ${esc(tipos[p.tipo].plural.toLowerCase())}</h2>
<ul class="grade-placas">${perto.map(cartaoPlaca).join('\n')}</ul>
</section>
<p class="suave">${lic ? `Imagem: <a href="${esc(lic.pagina)}" rel="noopener noreferrer external">${esc(lic.titulo)}</a>, Wikimedia Commons, domínio público.` : `Imagem desenhada pela Equipe ${esc(config.nome)} conforme o padrão oficial.`} Fonte do significado: Anexo II do Código de Trânsito Brasileiro. <a href="${u('/placas/creditos/')}">Créditos das imagens</a>.</p>`,
    });
  }

  // ---------------------------------------------------------------- Tabelas
  const fonteCtb = `<a href="https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm" rel="noopener noreferrer external">Código de Trânsito Brasileiro (Lei nº 9.503/1997), texto compilado do Planalto</a>`;
  const tabela = (rotulo, cab, linhas) =>
    `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="${esc(rotulo)}"><table><thead><tr>${cab.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const valorDe = Object.fromEntries(tabelas.naturezas.map(x => [x.natureza, x.valor]));
  const pontosDe = Object.fromEntries(tabelas.naturezas.map(x => [x.natureza, x.pontos]));
  const conferidoTab = dataExtenso(tabelas.conferidoEm);

  add({
    caminho: '/tabelas/',
    titulo: 'Tabelas úteis de trânsito: multas, pontos e limites de velocidade',
    descricao:
      'Tabelas de consulta rápida conferidas no Código de Trânsito Brasileiro: infrações e pontos, valores das multas em vigor e limites de velocidade por tipo de via.',
    migalhas: [['/tabelas/', 'Tabelas']],
    conteudo: `
<h1>Tabelas úteis</h1>
<p class="lide">Consulta rápida, com o artigo do CTB em cada linha. Conferido em ${conferidoTab}.</p>
<ul class="grade-cartoes">
<li><a class="cartao" href="${u('/tabelas/infracoes-e-pontos/')}"><strong>Infrações e pontos</strong><span>As infrações mais cobradas na prova, com natureza, pontos, valor e outras consequências.</span></a></li>
<li><a class="cartao" href="${u('/tabelas/valores-das-multas/')}"><strong>Valores das multas</strong><span>Quanto custa cada natureza de infração e como funcionam os multiplicadores e os descontos.</span></a></li>
<li><a class="cartao" href="${u('/tabelas/limites-de-velocidade/')}"><strong>Limites de velocidade</strong><span>Velocidade máxima por tipo de via quando não há placa, e as faixas de excesso.</span></a></li>
</ul>`,
  });

  add({
    caminho: '/tabelas/infracoes-e-pontos/',
    titulo: 'Tabela de infrações de trânsito e pontos na CNH',
    descricao: `Tabela com ${tabelas.infracoes.length} infrações de trânsito, o artigo do CTB, a natureza, os pontos e o valor da multa de cada uma, além dos limites de pontos para suspensão.`,
    migalhas: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/infracoes-e-pontos/', 'Infrações e pontos'],
    ],
    conteudo: `
<h1>Infrações e pontos</h1>
<p class="lide">Cada infração tem uma natureza, e a natureza define os pontos e o valor base da multa. Conferido no CTB em ${conferidoTab}.</p>
<h2>Pontos por natureza</h2>
${tabela(
  'Pontos por natureza',
  ['Natureza', 'Pontos', 'Multa base'],
  tabelas.naturezas.map(x => [x.natureza, String(x.pontos), reais(x.valor)])
)}
<p>Base: CTB, arts. 258 e 259.</p>
<h2>Quando os pontos suspendem o direito de dirigir</h2>
${tabela(
  'Limite de pontos para suspensão',
  ['Situação nos últimos 12 meses', 'Limite'],
  tabelas.suspensao.map(x => [esc(x.situacao), esc(x.limite)])
)}
<p>Base: CTB, art. 261. Algumas infrações suspendem o direito de dirigir sozinhas, sem depender da soma de pontos (álcool, racha e excesso de velocidade acima de 50%, por exemplo). Veja o guia de <a href="${u('/guias/pontos-e-suspensao/')}">pontos e suspensão</a>.</p>
${adSlot('tabela')}
<h2>Infrações mais cobradas</h2>
${tabela(
  'Infrações, natureza, pontos e valor',
  ['Conduta', 'CTB, art.', 'Natureza', 'Pontos', 'Multa', 'Outras consequências'],
  tabelas.infracoes.map(x => [
    esc(x.conduta),
    esc(x.artigo),
    x.natureza,
    x.semPontos ? 'não soma pontos <span class="suave">(art. 259, § 4º, III)</span>' : String(pontosDe[x.natureza]),
    `${reais(valorDe[x.natureza] * x.fator)}${x.fator > 1 ? ` <span class="suave">(${x.fator} vezes)</span>` : ''}`,
    esc(x.extra) || '-',
  ])
)}
<p>As infrações que já são punidas com a suspensão do direito de dirigir (álcool, recusa ao teste, racha, excesso de velocidade acima de 50% e outras) não somam pontos na habilitação: a suspensão é aplicada diretamente (CTB, art. 259, § 4º, III).</p>
<p class="aviso">Aviso: esta tabela é um resumo para estudo. Não traz todas as infrações do CTB nem todos os detalhes de cada artigo. Para um caso concreto, leia o artigo na fonte.</p>
<p>Fonte: ${fonteCtb}. Treine o assunto em <a href="${u('/treino/?m=infracoes')}">infrações, penalidades e habilitação</a>.</p>`,
  });

  add({
    caminho: '/tabelas/valores-das-multas/',
    titulo: 'Valores das multas de trânsito em vigor (leve, média, grave e gravíssima)',
    descricao:
      'Valores das multas de trânsito em vigor no CTB: leve R$ 88,38, média R$ 130,16, grave R$ 195,23 e gravíssima R$ 293,47, com multiplicadores e descontos.',
    migalhas: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/valores-das-multas/', 'Valores das multas'],
    ],
    conteudo: `
<h1>Valores das multas de trânsito</h1>
<p class="lide">Os valores estão no art. 258 do Código de Trânsito Brasileiro e são os mesmos desde novembro de 2016 (Lei nº 13.281/2016). Conferido em ${conferidoTab}.</p>
<h2>Valor base por natureza</h2>
${tabela(
  'Valor da multa por natureza',
  ['Natureza', 'Valor', 'Pontos'],
  tabelas.naturezas.map(x => [x.natureza, reais(x.valor), String(x.pontos)])
)}
<h2>Multas multiplicadas</h2>
<p>Em algumas infrações gravíssimas, o artigo manda multiplicar o valor. Os pontos continuam sendo 7.</p>
${tabela(
  'Multas gravíssimas com multiplicador',
  ['Multiplicador', 'Valor', 'Exemplos'],
  tabelas.multiplicadores.map(x => [`${x.fator} vezes`, reais(valorDe['Gravíssima'] * x.fator), esc(x.exemplo)])
)}
<p>Há multiplicadores maiores em casos específicos: 20 vezes para quem usa veículo para interromper de propósito a circulação na via sem autorização, e 60 vezes para os organizadores (CTB, art. 253-A).</p>
<h2>Descontos e prazos</h2>
<ul>
<li><strong>20% de desconto:</strong> quem paga até a data de vencimento paga 80% do valor (CTB, art. 284).</li>
<li><strong>40% de desconto:</strong> quem aderiu ao Sistema de Notificação Eletrônica e reconhece a infração, sem apresentar defesa nem recurso, paga 60% do valor (CTB, art. 284, § 1º).</li>
<li><strong>Advertência em vez de multa:</strong> infração leve ou média de quem não cometeu nenhuma outra nos últimos 12 meses deve ser punida com advertência por escrito (CTB, art. 267).</li>
<li><strong>Indicação do condutor:</strong> o prazo é de 30 dias, contados da notificação da autuação (CTB, art. 257, § 7º).</li>
</ul>
<p>Fonte: ${fonteCtb}. Veja também a tabela de <a href="${u('/tabelas/infracoes-e-pontos/')}">infrações e pontos</a>.</p>`,
  });

  const v = tabelas.velocidade;
  add({
    caminho: '/tabelas/limites-de-velocidade/',
    titulo: 'Limites de velocidade por tipo de via quando não há placa',
    descricao:
      'Tabela dos limites de velocidade do art. 61 do CTB para vias sem sinalização: trânsito rápido 80, arterial 60, coletora 40, local 30, rodovias e estradas.',
    migalhas: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/limites-de-velocidade/', 'Limites de velocidade'],
    ],
    conteudo: `
<h1>Limites de velocidade por tipo de via</h1>
<p class="lide">Estes limites valem onde não há placa de velocidade. Se houver placa, vale o que ela indica (CTB, art. 61, § 2º). Conferido em ${conferidoTab}.</p>
<h2>Vias urbanas</h2>
${tabela(
  'Limites nas vias urbanas',
  ['Tipo de via', 'Como reconhecer', 'Limite sem placa'],
  v.urbanas.map(x => [`<strong>${esc(x.via)}</strong>`, esc(x.descricao), `<strong>${esc(x.limite)}</strong>`])
)}
<h2>Vias rurais</h2>
${tabela(
  'Limites nas vias rurais',
  ['Tipo de via', 'Veículos', 'Limite sem placa'],
  v.rurais.map(x => [`<strong>${esc(x.via)}</strong>`, esc(x.veiculos), `<strong>${esc(x.limite)}</strong>`])
)}
<p>Rodovia é a via rural pavimentada; estrada é a via rural não pavimentada (CTB, Anexo I).</p>
<h2>Velocidade mínima</h2>
<p>A velocidade mínima não pode ser inferior à metade da máxima da via, respeitadas as condições do trânsito e da via (CTB, art. 62).</p>
<h2>Excesso de velocidade</h2>
${tabela(
  'Faixas de excesso de velocidade',
  ['Excesso', 'Natureza', 'Consequência'],
  v.excesso.map(x => [esc(x.faixa), x.natureza, esc(x.consequencia)])
)}
<p>Base: CTB, art. 218. Exemplo: em via de 60 km/h, até 72 km/h é infração média; acima de 72 e até 90 km/h, grave; acima de 90 km/h, gravíssima com suspensão.</p>
<p class="aviso">Aviso: a fiscalização desconta a margem de erro do equipamento antes de autuar. O valor que conta é a velocidade considerada, informada na notificação.</p>
<p>Fonte: ${fonteCtb}, arts. 60 a 62 e 218. Treine em <a href="${u('/treino/?m=circulacao&t=velocidade-e-tipos-de-via')}">velocidade e tipos de via</a>.</p>`,
  });

  // ---------------------------------------------------------------- Guias
  add({
    caminho: '/guias/',
    titulo: 'Guias para tirar a CNH: passo a passo, custos, provas e regras',
    descricao: `${guias.length} guias originais sobre como tirar a CNH hoje: processo passo a passo, CNH sem autoescola, custos, prova teórica e prática, PPD, pontos e renovação.`,
    migalhas: [['/guias/', 'Guias']],
    conteudo: `
<h1>Guias</h1>
<p class="lide">Textos originais da Equipe ${esc(config.nome)}, escritos a partir da legislação e das páginas oficiais, com as fontes no fim de cada um.</p>
<ul class="lista-guias">
${guias.map(g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.dados.titulo)}</a><span>${esc(g.dados.resumo)}</span></li>`).join('\n')}
</ul>
${blocoAfiliados()}`,
  });

  for (const g of guias) {
    const outros = guias.filter(x => x.slug !== g.slug).slice(0, 4);
    add({
      caminho: `/guias/${g.slug}/`,
      titulo: g.dados.titulo,
      descricao: g.dados.descricao,
      ogTipo: 'article',
      migalhas: [
        ['/guias/', 'Guias'],
        [`/guias/${g.slug}/`, g.dados.titulo],
      ],
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: g.dados.titulo,
          description: g.dados.descricao,
          inLanguage: 'pt-BR',
          datePublished: g.dados.atualizado,
          dateModified: g.dados.atualizado,
          author: { '@type': 'Organization', name: `Equipe ${config.nome}`, url: abs('/sobre/') },
          publisher: { '@type': 'Organization', name: config.nome, url: abs('/') },
          mainEntityOfPage: abs(`/guias/${g.slug}/`),
          image: abs('/og.png'),
        },
        ...(g.faq.length
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: g.faq.map(f => ({
                  '@type': 'Question',
                  name: f.pergunta,
                  acceptedAnswer: { '@type': 'Answer', text: f.texto },
                })),
              },
            ]
          : []),
      ],
      conteudo: `
<article class="guia">
<p class="sobretitulo">Guia</p>
<h1>${esc(g.dados.titulo)}</h1>
<p class="lide">${esc(g.dados.resumo)}</p>
<p class="assinatura">Por Equipe ${esc(config.nome)} · atualizado em <time datetime="${g.dados.atualizado}">${dataExtenso(g.dados.atualizado)}</time></p>
${g.sumario.length > 2 ? `<nav class="sumario" aria-label="Neste guia"><h2>Neste guia</h2><ol>${g.sumario.map(s => `<li><a href="#${s.id}">${esc(s.texto)}</a></li>`).join('')}${g.faq.length ? '<li><a href="#perguntas-frequentes">Perguntas frequentes</a></li>' : ''}</ol></nav>` : ''}
${g.html}
${adSlot('guia')}
${g.faq.length ? `<h2 id="perguntas-frequentes">Perguntas frequentes</h2>\n${g.faq.map(f => `<details class="faq"><summary>${esc(f.pergunta)}</summary>${f.html}</details>`).join('\n')}` : ''}
${g.fontes.length ? `<h2 id="fontes">Fontes</h2>\n<ul class="fontes">${g.fontes.map(f => `<li>${f.url ? `<a href="${esc(f.url)}" rel="noopener noreferrer external">${esc(f.rotulo)}</a>` : esc(f.rotulo)}${f.resto ? ` ${esc(f.resto)}` : ''}</li>`).join('')}</ul>\n<p class="suave">Fontes consultadas em ${dataExtenso(g.dados.atualizado)}. Regras e valores mudam: confirme sempre na fonte oficial.</p>` : ''}
</article>
${blocoAfiliados()}
<section aria-labelledby="t-mais-guias">
<h2 id="t-mais-guias">Continue lendo</h2>
<ul class="lista-guias">${outros.map(x => `<li><a href="${u(`/guias/${x.slug}/`)}">${esc(x.dados.titulo)}</a><span>${esc(x.dados.resumo)}</span></li>`).join('\n')}</ul>
<p class="acoes"><a class="botao" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve" href="${u('/guias/')}">Todos os guias</a></p>
</section>`,
    });
  }

  // ---------------------------------------------------------------- Detran por estado
  add({
    caminho: '/detran/',
    titulo: 'Detran por estado: site oficial de cada um dos 27 Detrans',
    descricao:
      'Encontre o site oficial do Detran do seu estado e veja o que é regra nacional na primeira habilitação e o que depende de cada Detran.',
    migalhas: [['/detran/', 'Detran por estado']],
    conteudo: `
<h1>Detran por estado</h1>
<p class="lide">As regras da habilitação são nacionais, mas quem aplica as provas e cobra as taxas é o Detran de cada estado. Escolha o seu para ver o site oficial.</p>
<ul class="grade-estados">
${estados.map(e => `<li><a href="${u(`/detran/${e.uf.toLowerCase()}/`)}"><strong>${e.uf}</strong><span>${esc(e.nome)}</span></a></li>`).join('\n')}
</ul>
<p class="aviso">Aviso: não publicamos valores de taxas nem procedimentos estaduais, porque mudam com frequência e variam de estado para estado. Cada página traz apenas o endereço oficial do Detran, conferido em ${conferido}, e as regras nacionais.</p>`,
  });

  const regrasNacionais = `
<ul>
<li><strong>Prova teórica:</strong> ${prova.questoes} questões de múltipla escolha, com ${prova.alternativas} alternativas, duração mínima de 1 hora e aprovação com ${prova.acertos} acertos (Resolução Contran nº 1.020/2025, arts. 31, 33 e 34).</li>
<li><strong>Reprovação:</strong> não há limite de tentativas. A Resolução prevê que a segunda tentativa pode ser feita sem taxa adicional (art. 34, § 1º).</li>
<li><strong>Curso teórico:</strong> não tem carga horária mínima e pode ser feito de graça pelo aplicativo CNH do Brasil, em autoescola ou em outras entidades autorizadas (arts. 20 e 21).</li>
<li><strong>Aulas práticas:</strong> o mínimo é de 2 horas, com instrutor autorizado, de autoescola ou autônomo (arts. 36 e 38).</li>
<li><strong>Exames médico e psicológico:</strong> a soma dos dois preços não pode passar de R$ 180,00 (Portaria Senatran nº 927/2025).</li>
<li><strong>Prazo do processo:</strong> o processo de habilitação fica aberto por tempo indeterminado (art. 13, § 1º).</li>
<li><strong>Permissão para Dirigir:</strong> vale 1 ano. A CNH definitiva depende de não cometer infração grave ou gravíssima nem repetir infração média nesse período (CTB, art. 148).</li>
</ul>`;
  const oQueConferir = `
<ul>
<li>o valor das taxas estaduais (a Resolução manda cada Detran publicar a sua tabela);</li>
<li>como agendar a coleta biométrica, os exames e as provas;</li>
<li>se a prova teórica é presencial, em computador, ou se há opção remota;</li>
<li>se a segunda tentativa das provas é gratuita e qual é o intervalo entre tentativas;</li>
<li>desde quando e em que etapa é exigido o exame toxicológico para as categorias A e B;</li>
<li>a lista de clínicas credenciadas e de instrutores autorizados.</li>
</ul>`;
  for (const e of estados) {
    const uf = e.uf.toLowerCase();
    add({
      caminho: `/detran/${uf}/`,
      titulo: `${e.orgao}: site oficial e regras para tirar a CNH ${e.prep === 'de' ? 'em' : e.prep === 'da' ? 'na' : 'no'} ${e.nome}`,
      descricao: cortar(
        `Endereço oficial do ${e.orgao} e as regras nacionais da primeira habilitação que valem ${e.prep === 'de' ? 'em' : e.prep === 'da' ? 'na' : 'no'} ${e.nome}: prova teórica, aulas práticas, exames e prazos.`,
        165
      ),
      migalhas: [
        ['/detran/', 'Detran por estado'],
        [`/detran/${uf}/`, e.nome],
      ],
      jsonld: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: `${e.orgao}: site oficial e regras nacionais da habilitação`,
          inLanguage: 'pt-BR',
          about: {
            '@type': 'GovernmentOrganization',
            name: `Departamento Estadual de Trânsito ${e.prep} ${e.nome}`,
            alternateName: e.orgao,
            url: e.url,
          },
        },
      ],
      conteudo: `
<p class="sobretitulo">Detran por estado · ${e.uf}</p>
<h1>${esc(e.orgao)}: Departamento Estadual de Trânsito ${e.prep} ${esc(e.nome)}</h1>
<p class="cartao-oficial"><span>Site oficial do ${esc(e.orgao)}</span><a href="${esc(e.url)}" rel="noopener noreferrer external">${esc(e.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a><span class="suave">Endereço conferido em ${conferido}. Desconfie de sites parecidos que cobram para "agilizar" serviços.</span></p>
<h2>O que é igual em todo o Brasil</h2>
${regrasNacionais}
<h2>O que conferir no ${esc(e.orgao)}</h2>
<p>Estes pontos dependem de cada Detran. Não publicamos essas informações aqui porque não temos como garantir que estejam atualizadas. Consulte direto no site oficial:</p>
${oQueConferir}
<h2>Estude para a prova</h2>
<p>O conteúdo da prova teórica é nacional. O que você estuda aqui vale ${e.prep === 'de' ? 'em' : e.prep === 'da' ? 'na' : 'no'} ${esc(e.nome)} e em qualquer outro estado.</p>
<p class="acoes"><a class="botao" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve" href="${u('/guias/como-tirar-a-cnh/')}">Ver o passo a passo da CNH</a></p>
<p class="suave">O ${esc(config.nome)} não tem vínculo com o ${esc(e.orgao)}. Fontes das regras nacionais: <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf" rel="noopener noreferrer external">Resolução Contran nº 1.020/2025</a>, <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9272025.pdf" rel="noopener noreferrer external">Portaria Senatran nº 927/2025</a> e ${fonteCtb}. Veja os <a href="${u('/detran/')}">outros estados</a>.</p>`,
    });
  }

  // ---------------------------------------------------------------- Institucionais
  add({
    caminho: '/sobre/',
    titulo: `Sobre o ${config.nome}`,
    descricao: `O que é o ${config.nome}, como as questões são escritas e conferidas, o que o site não é e como ele se mantém. Material de estudo independente para a prova da CNH.`,
    migalhas: [['/sobre/', 'Sobre']],
    conteudo: `
<h1>Sobre o ${esc(config.nome)}</h1>
<p class="lide">Um site gratuito para quem está estudando para a prova teórica da CNH, em especial para quem estuda por conta própria.</p>
<h2>Por que o site existe</h2>
<p>Desde dezembro de 2025, com a Resolução Contran nº 1.020/2025, o curso teórico da primeira habilitação pode ser feito sem autoescola. Mais gente passou a estudar sozinha. O ${esc(config.nome)} foi feito para essa pessoa: em vez de só dizer qual é a alternativa certa, cada questão explica o porquê e aponta o artigo da lei.</p>
<h2>Como o conteúdo é feito</h2>
<ul>
<li>As questões são <strong>originais</strong>, escritas pela Equipe ${esc(config.nome)} sobre o conteúdo oficial do curso teórico (Portaria Senatran nº 923/2025). Não copiamos o Banco Nacional de Questões nem questões de outros sites.</li>
<li>Cada questão é conferida no texto do Código de Trânsito Brasileiro e das resoluções em vigor, e traz a base legal para você mesmo conferir.</li>
<li>Guias e tabelas citam as fontes e a data em que foram conferidos. A última conferência geral foi em ${conferido}.</li>
</ul>
<h2>O que o site não é</h2>
<ul>
<li>Não é um site oficial. Não temos vínculo com Detran, Senatran, Contran ou autoescolas.</li>
<li>Não é o banco de questões da prova. A prova oficial usa outras questões.</li>
<li>Não promete aprovação. O indicador de progresso descreve só o seu desempenho aqui.</li>
<li>Não substitui a leitura da lei nem a orientação do Detran em casos concretos.</li>
</ul>
<h2>Como o site se mantém</h2>
<p>${site.temAds || site.afiliados.length || config.pixChave ? `O site é gratuito. Para pagar os custos, ele ${[site.temAds ? 'exibe anúncios, sempre identificados como publicidade' : '', site.afiliados.length ? 'pode trazer links de afiliado, sempre identificados' : '', config.pixChave ? 'aceita contribuições voluntárias por Pix' : ''].filter(Boolean).join('; ')}.` : 'O site é gratuito e, no momento, não exibe anúncios nem links de afiliado. Se isso mudar, anúncios e links pagos aparecerão sempre identificados.'}</p>
<h2>Achou um erro?</h2>
<p>Leis mudam e a gente também erra. Se você encontrou algo errado ou desatualizado, <a href="${u('/contato/')}">fale com a gente</a>.</p>
${blocoApoio()}`,
  });

  add({
    caminho: '/contato/',
    titulo: `Contato do ${config.nome}`,
    descricao: `Como falar com a Equipe ${config.nome} para avisar de um erro em uma questão, sugerir conteúdo ou tirar dúvidas sobre o site.`,
    migalhas: [['/contato/', 'Contato']],
    conteudo: `
<h1>Contato</h1>
${config.emailContato ? `<p class="lide">Escreva para <a href="mailto:${esc(config.emailContato)}">${esc(config.emailContato)}</a>.</p>` : '<p class="aviso">Aviso: o e-mail de contato do site ainda não foi publicado. Esta página será atualizada assim que houver um endereço.</p>'}
<h2>Para avisar de um erro</h2>
<p>Informe o código da questão (por exemplo, <strong>inf-003</strong>, que aparece na página de cada questão) ou o endereço da página, e diga o que está errado. Se puder, indique a fonte oficial.</p>
<h2>O que a gente não consegue resolver</h2>
<ul>
<li>Dúvidas sobre o seu processo de habilitação, agendamentos, taxas e resultados: fale com o <a href="${u('/detran/')}">Detran do seu estado</a>.</li>
<li>Multas, pontos e recursos de um caso concreto: consulte o órgão que aplicou a multa.</li>
</ul>`,
  });

  const temEmail = Boolean(config.emailContato);
  const canal = temEmail
    ? `<a href="mailto:${esc(config.emailContato)}">${esc(config.emailContato)}</a>`
    : 'o canal de contato, que ainda não foi publicado';
  const terceirosLigados = site.precisaConsentimento;
  const linhasDados = [
    [
      'Progresso de estudo: respostas, lista de erradas, histórico de simulados, simulado em andamento, questão do dia e placar do quiz de placas',
      'Fazer o site funcionar e mostrar a sua evolução',
      'Fica só no seu aparelho (armazenamento local do navegador). Não é enviado a nós nem a ninguém',
      'Como o dado não sai do aparelho, o site não o recebe. Guardá-lo ali é necessário para entregar a função que você usa (LGPD, art. 7º, V)',
      'Até você apagar',
    ],
    [
      'Dados técnicos de acesso: endereço IP, tipo de navegador, página pedida, data e hora',
      'Entregar as páginas e proteger o serviço contra abuso',
      'Recebidos pela hospedagem (GitHub Pages, do GitHub, Inc., nos Estados Unidos). Nós não temos acesso a esses registros',
      'Legítimo interesse em manter o site no ar e seguro (art. 7º, IX)',
      'Definido pelo GitHub na política dele',
    ],
    [
      'Mensagens que você enviar por e-mail: seu endereço e o que escrever',
      'Responder e corrigir o conteúdo',
      'Só a equipe do site',
      'Atender ao seu pedido (art. 7º, V) e legítimo interesse em corrigir erros (art. 7º, IX)',
      'Só o tempo necessário para responder e fazer a correção',
    ],
    ...(site.temAds
      ? [
          [
            'Cookies e identificadores de anúncios (Google AdSense), só se você aceitar',
            'Exibir e medir anúncios, que podem ser personalizados',
            'Google (Google Ireland Limited e Google LLC) e parceiros de publicidade dele',
            'Seu consentimento (art. 7º, I), que você pode revogar a qualquer momento',
            'Definido pelo Google; os cookies gravados neste site são apagados quando você revoga',
          ],
        ]
      : []),
    ...(site.temGa
      ? [
          [
            'Cookies e dados de navegação (Google Analytics 4), só se você aceitar',
            'Contar visitas e saber quais páginas são mais usadas, de forma agregada',
            'Google (Google Ireland Limited e Google LLC)',
            'Seu consentimento (art. 7º, I), que você pode revogar a qualquer momento',
            'Definido pelo Google; os cookies gravados neste site são apagados quando você revoga',
          ],
        ]
      : []),
    ...(terceirosLigados
      ? [
          [
            'Sua escolha de privacidade (o que aceitou ou recusou e quando)',
            'Respeitar a sua decisão nas próximas visitas',
            'Fica só no seu aparelho',
            'Cumprimento de obrigação legal de registrar o consentimento (art. 7º, II, e art. 8º)',
            'Até você mudar ou apagar; depois de 12 meses o site pergunta de novo',
          ],
        ]
      : []),
  ];
  add({
    caminho: '/privacidade/',
    titulo: 'Política de privacidade',
    descricao: `Política de privacidade do ${config.nome}: sem cadastro, progresso guardado só no seu navegador, seus direitos pela LGPD e como apagar os dados deste aparelho.`,
    migalhas: [['/privacidade/', 'Política de privacidade']],
    conteudo: `
<h1>Política de privacidade</h1>
<p class="suave">Atualizada em ${dataExtenso(prova.conferidoEm)}.</p>
<h2 id="resumo">Resumo</h2>
<ul>
<li>O ${esc(config.nome)} não tem cadastro e não pede nome, e-mail, CPF, idade nem qualquer outro dado pessoal.</li>
<li>Seu progresso de estudo fica guardado só no seu navegador. Ele não é enviado a nós nem a ninguém.</li>
<li>${terceirosLigados ? 'Serviços de terceiros (anúncios e estatísticas do Google) só são carregados se você aceitar, e você pode mudar de ideia quando quiser.' : 'O site não usa cookies, não exibe anúncios, não mede audiência e não carrega nenhum arquivo de outros sites.'}</li>
<li>Você apaga tudo o que o site guardou no seu aparelho com um botão, <a href="#preferencias">nesta página</a>.</li>
</ul>
<h2 id="responsavel">Quem é o responsável</h2>
<p>O site é mantido pela Equipe ${esc(config.nome)}, que decide como ele funciona e, por isso, é a controladora dos dados nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). O canal para qualquer assunto de privacidade, inclusive para falar com a pessoa encarregada do tema, é ${canal}.</p>
${temEmail ? '' : '<p class="aviso">Aviso: o e-mail de contato ainda não foi publicado. Enquanto ele não existir, o site não liga anúncios nem estatísticas.</p>'}
<h2 id="dados">Quais dados são tratados, para quê e com que base legal</h2>
<div class="tabela-rolagem"><table>
<thead><tr><th scope="col">Dado</th><th scope="col">Para quê</th><th scope="col">Quem recebe</th><th scope="col">Base legal</th><th scope="col">Por quanto tempo</th></tr></thead>
<tbody>
${linhasDados.map(l => `<tr>${l.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p>O site não pede dados sensíveis (saúde, biometria, religião, opinião política e semelhantes) e não tem nenhum campo de texto livre que seja enviado a alguém.</p>
<h2 id="navegador">O que fica guardado no seu navegador</h2>
<p>Para funcionar sem cadastro, o site usa o armazenamento local do navegador (localStorage). Ficam ali:</p>
<ul>
<li>quantas vezes você respondeu e acertou cada questão;</li>
<li>a lista de questões que você errou e a data da próxima revisão;</li>
<li>o resultado dos seus simulados (data, acertos, tempo e acertos por assunto);</li>
<li>um simulado em andamento, para você continuar depois;</li>
<li>a sua resposta da questão do dia e o placar do quiz de placas;</li>
${terceirosLigados ? '<li>a sua escolha de privacidade (o que aceitou ou recusou, e quando).</li>' : ''}
</ul>
<p>Esses dados não saem do seu aparelho e nós não temos acesso a eles. Se você usa um computador compartilhado, quem usar o mesmo navegador verá o seu progresso: nesse caso, apague os dados ao terminar.</p>
<h2 id="compartilhamento">Com quem os dados são compartilhados</h2>
${
  terceirosLigados
    ? `<p>Por padrão, com ninguém. Se você aceitar no aviso de privacidade, o site carrega:</p><ul>${site.temAds ? '<li><strong>Google AdSense</strong>, para exibir anúncios. O Google e os parceiros dele usam cookies para exibir, personalizar e medir os anúncios.</li>' : ''}${site.temGa ? '<li><strong>Google Analytics 4</strong>, para contar as visitas de forma agregada (páginas vistas, origem das visitas, tipo de aparelho).</li>' : ''}</ul><p>O site usa o Modo de Consentimento do Google com tudo negado por padrão: sem a sua permissão, os arquivos do Google nem chegam a ser baixados. Recusar não tira nenhuma função do site. O Google pode tratar esses dados fora do Brasil, conforme a <a href="https://policies.google.com/privacy?hl=pt-BR" rel="noopener noreferrer external">política de privacidade do Google</a>. Você também pode controlar os anúncios em <a href="https://myadcenter.google.com/" rel="noopener noreferrer external">Minha central de anúncios</a>.</p>`
    : '<p>Com ninguém. O site não usa cookies, não usa ferramentas de medição de audiência, não exibe anúncios e não carrega fontes, scripts ou imagens de outros sites. Se isso mudar, esta política será atualizada antes, e qualquer serviço de terceiros só será carregado depois da sua permissão.</p>'
}
<p>A hospedagem é feita pelo GitHub Pages. Como qualquer hospedagem, o GitHub recebe os dados técnicos de cada acesso para entregar as páginas, conforme a <a href="https://docs.github.com/pt/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer external">declaração de privacidade do GitHub</a>. Isso envolve transferência de dados para os Estados Unidos.</p>
<h2 id="direitos">Seus direitos</h2>
<p>O art. 18 da LGPD garante a você, entre outros, os direitos de:</p>
<ul>
<li>confirmar se há tratamento e acessar os seus dados;</li>
<li>corrigir dados incompletos, inexatos ou desatualizados;</li>
<li>pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
<li>pedir a portabilidade dos dados;</li>
<li>pedir a eliminação dos dados tratados com o seu consentimento;</li>
<li>saber com quem os dados foram compartilhados;</li>
<li>ser informado sobre a possibilidade de não dar consentimento e sobre as consequências disso;</li>
<li>revogar o consentimento a qualquer momento.</li>
</ul>
<p><strong>Como exercer:</strong> o progresso de estudo está no seu aparelho, e você mesmo o vê (na página <a href="${u('/progresso/')}">Progresso</a>) e o apaga (no botão abaixo), sem depender de nós. ${terceirosLigados ? 'O consentimento para anúncios e estatísticas é mudado ou revogado nas preferências abaixo. ' : ''}Para qualquer outro pedido, escreva para ${canal}. Respondemos sem custo.</p>
<p>Se você entender que seus direitos não foram respeitados, pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD), em <a href="https://www.gov.br/anpd/pt-br" rel="noopener noreferrer external">gov.br/anpd</a>.</p>
<h2 id="preferencias">Preferências de privacidade</h2>
${
  terceirosLigados
    ? `<p id="preferencias-estado">Para ver e mudar a sua escolha, o JavaScript precisa estar ativo.</p>
<p class="acoes"><button type="button" class="botao" data-abrir-preferencias>Mudar minhas escolhas</button></p>`
    : '<p>Hoje não há nada para escolher: o site não carrega anúncios, estatísticas nem outro serviço de terceiros.</p>'
}
<h3 id="apagar">Apagar meus dados deste aparelho</h3>
<p id="apagar-aviso">O botão apaga tudo o que o site guardou neste navegador: progresso, erradas, histórico de simulados${terceirosLigados ? ', cookies de anúncios e estatísticas gravados por este site e a sua escolha de privacidade' : ''}.</p>
<p class="acoes"><button type="button" class="botao botao-perigo" data-apagar-dados="apagar-aviso">Apagar meus dados deste aparelho</button></p>
<noscript><p class="aviso">Com o JavaScript desativado, o site não guarda nada no seu aparelho. Para apagar dados antigos, use a opção "limpar dados do site" do navegador.</p></noscript>
<h2 id="criancas">Crianças e adolescentes</h2>
<p>O site é feito para quem vai tirar ou renovar a habilitação, ou seja, para adultos. Ele não se dirige a crianças, não pede idade e não coleta dados de ninguém, de qualquer idade.</p>
<h2 id="seguranca">Segurança</h2>
<p>O site é formado só por arquivos estáticos: não tem servidor próprio, banco de dados, cadastro nem senha, e por isso não guarda dados seus que possam vazar. As páginas só aceitam scripts do próprio site (Content-Security-Policy)${terceirosLigados ? ' e, se você aceitar, dos serviços do Google citados acima' : ''}.</p>
<h2 id="links">Links externos</h2>
<p>As páginas trazem links para sites oficiais (gov.br, Planalto, Detrans) e para o Wikimedia Commons. Ao clicar, você passa a navegar em outro site, com a política de privacidade dele. Os links não informam a esses sites qual página do ${esc(config.nome)} você estava lendo.</p>
<h2 id="mudancas">Mudanças nesta política</h2>
<p>Quando a política mudar, a data no topo desta página muda junto. Mudanças que envolvam novos usos de dados só valem depois de publicadas aqui.</p>`,
  });

  add({
    caminho: '/termos/',
    titulo: 'Termos de uso',
    descricao: `Termos de uso do ${config.nome}: material de estudo independente, sem vínculo com órgãos de trânsito, sem garantia de aprovação e de uso gratuito.`,
    migalhas: [['/termos/', 'Termos de uso']],
    conteudo: `
<h1>Termos de uso</h1>
<p class="suave">Atualizados em ${dataExtenso(prova.conferidoEm)}.</p>
<h2>1. O que é o site</h2>
<p>O ${esc(config.nome)} é um site gratuito de estudo para a prova teórica da habilitação. É material independente, sem vínculo com Detran, Senatran, Contran, autoescolas ou qualquer órgão público.</p>
<h2>2. Sem garantia de aprovação</h2>
<p>O conteúdo é preparado com cuidado e conferido na legislação, mas pode conter erros ou ficar desatualizado. As questões são originais e diferentes das usadas na prova oficial. O uso do site não garante aprovação em nenhum exame.</p>
<h2>3. Informação, não aconselhamento</h2>
<p>Guias, tabelas e explicações têm finalidade educativa. Não substituem a consulta à legislação, ao Detran do seu estado ou a um profissional em casos concretos, como multas, recursos e processos de suspensão.</p>
<h2>4. Uso do conteúdo</h2>
<p>Você pode usar o site livremente para estudar, inclusive imprimir simulados para uso pessoal ou em sala de aula. Não é permitido copiar o banco de questões, os guias ou as explicações para republicar em outro site, aplicativo ou material vendido, sem autorização.</p>
<p>As imagens de placas vindas do Wikimedia Commons estão em domínio público; veja os <a href="${u('/placas/creditos/')}">créditos das imagens</a>.</p>
<h2>5. Seus dados</h2>
<p>O site não tem cadastro. O progresso fica no seu navegador, como explica a <a href="${u('/privacidade/')}">política de privacidade</a>. Se você limpar os dados do navegador, o progresso é perdido e não temos como recuperá-lo.</p>
<h2>6. Publicidade</h2>
<p>O site pode exibir anúncios e links de afiliado, sempre identificados. Eles não influenciam o conteúdo das questões nem dos guias.</p>
<h2>7. Mudanças</h2>
<p>O site e estes termos podem mudar. A data no topo indica a última atualização.</p>`,
  });

  return { paginas, guias };
}

export function pagina404(site, config) {
  const { u } = site;
  return {
    caminho: '/404.html',
    titulo: 'Página não encontrada',
    descricao: 'A página que você procurou não existe ou mudou de endereço.',
    noindex: true,
    semAnuncio: true,
    conteudo: `
<h1>Página não encontrada</h1>
<p class="lide">Esta via não tem saída: o endereço não existe ou mudou.</p>
<p class="acoes"><a class="botao" href="${u('/')}">Voltar ao início</a> <a class="botao botao-leve" href="${u('/simulado/')}">Fazer um simulado</a></p>
<ul class="lista-simples">
<li><a href="${u('/questoes/')}">Todas as questões comentadas</a></li>
<li><a href="${u('/placas/')}">Placas de trânsito</a></li>
<li><a href="${u('/guias/')}">Guias para tirar a ${'CNH'}</a></li>
</ul>`,
  };
}
