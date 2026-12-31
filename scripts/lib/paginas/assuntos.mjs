// Assuntos da prova (módulos) e os temas de cada um.
import { esc } from '../layout.mjs';
import { cortar } from './contexto.mjs';

function listaDeAssuntos(contexto) {
  const { u, modulos, porModulo } = contexto;
  return {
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
  };
}

function assunto(contexto, m) {
  const { u, prova, porModulo, linkQuestao } = contexto;
  const qs = porModulo.get(m.id);
  return {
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
  };
}

function tema(contexto, m, t) {
  const { u, porModulo, linkQuestao } = contexto;
  const qt = porModulo.get(m.id).filter(q => q.tema === t.id);
  return {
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
  };
}

export const paginasDeAssuntos = contexto => [
  listaDeAssuntos(contexto),
  ...contexto.modulos.flatMap(m => [assunto(contexto, m), ...m.temas.map(t => tema(contexto, m, t))]),
];
