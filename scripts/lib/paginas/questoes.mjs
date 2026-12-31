// Lista de questões e uma página por questão.
import { esc } from '../layout.mjs';
import { cortar } from './contexto.mjs';

const DIFICULDADE = { 1: 'Fácil', 2: 'Média', 3: 'Difícil' };
const LETRAS = ['A', 'B', 'C', 'D', 'E'];

function listaDeQuestoes(contexto) {
  const { modulos, questoes, porModulo, linkQuestao, avisoIndependente } = contexto;
  return {
    caminho: '/questoes/',
    titulo: `Questões comentadas da prova teórica da CNH (${questoes.length} questões)`,
    descricao: `Lista com as ${questoes.length} questões do site sobre legislação de trânsito, sinalização, direção defensiva, primeiros socorros e meio ambiente, todas com resposta comentada.`,
    migalhas: [['/questoes/', 'Questões']],
    conteudo: `
<h1>Todas as questões comentadas</h1>
<p class="lide">${questoes.length} questões originais, cada uma com resposta, explicação e base legal. Clique para ver a página da questão.</p>
${avisoIndependente}
${modulos.map(m => `<h2 id="${m.id}">${esc(m.nome)} <span class="contagem">(${porModulo.get(m.id).length})</span></h2>\n<ol class="lista-questoes">${porModulo.get(m.id).map(linkQuestao).join('\n')}</ol>`).join('\n')}`,
  };
}

/** Quiz do schema.org, com a resposta e a explicação. */
function dadosEstruturados(contexto, q, m, t, placa) {
  const { abs, config } = contexto;
  return {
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
        suggestedAnswer: q.alternativas.filter((_, i) => i !== q.correta).map(a => ({ '@type': 'Answer', text: a })),
        acceptedAnswer: {
          '@type': 'Answer',
          text: q.alternativas[q.correta],
          answerExplanation: { '@type': 'Comment', text: `${q.explicacao} Base legal: ${q.base}.` },
        },
      },
    ],
  };
}

function questao(contexto, q, indice) {
  const { u, adSlot, questoes, config, moduloDe, placaDe, conferido, imgPlaca, linkQuestao } = contexto;
  const m = moduloDe.get(q.modulo);
  const t = m.temas.find(tema => tema.id === q.tema);
  const placa = q.placa ? placaDe.get(q.placa) : null;
  const doTema = questoes.filter(x => x.id !== q.id && x.modulo === q.modulo && x.tema === q.tema);
  const doModulo = questoes.filter(x => x.id !== q.id && x.modulo === q.modulo && x.tema !== q.tema);
  const relacionadas = [...doTema, ...doModulo].slice(0, 5);
  const anterior = questoes[indice - 1];
  const proxima = questoes[indice + 1];
  return {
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
    jsonld: [dadosEstruturados(contexto, q, m, t, placa)],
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
  };
}

export const paginasDeQuestoes = contexto => [
  listaDeQuestoes(contexto),
  ...contexto.questoes.map((q, indice) => questao(contexto, q, indice)),
];
