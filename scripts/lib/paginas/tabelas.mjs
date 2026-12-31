// Tabelas de consulta rápida: infrações e pontos, valores das multas e limites de velocidade.
import { FONTE_CTB } from './contexto.mjs';
import { esc, reais, dataExtenso } from '../layout.mjs';

const tabela = (rotulo, cab, linhas) =>
  `<div class="tabela-rolagem" tabindex="0" role="region" aria-label="${esc(rotulo)}"><table><thead><tr>${cab.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/** Mapa natureza da infração -> campo (valor ou pontos). */
const porNatureza = (tabelas, campo) => Object.fromEntries(tabelas.naturezas.map(x => [x.natureza, x[campo]]));
const conferidoEm = tabelas => dataExtenso(tabelas.conferidoEm);

function indiceDeTabelas(contexto) {
  const { u, tabelas } = contexto;
  return {
    caminho: '/tabelas/',
    titulo: 'Tabelas úteis de trânsito: multas, pontos e limites de velocidade',
    descricao:
      'Tabelas de consulta rápida conferidas no Código de Trânsito Brasileiro: infrações e pontos, valores das multas em vigor e limites de velocidade por tipo de via.',
    migalhas: [['/tabelas/', 'Tabelas']],
    conteudo: `
<h1>Tabelas úteis</h1>
<p class="lide">Consulta rápida, com o artigo do CTB em cada linha. Conferido em ${conferidoEm(tabelas)}.</p>
<ul class="grade-cartoes">
<li><a class="cartao" href="${u('/tabelas/infracoes-e-pontos/')}"><strong>Infrações e pontos</strong><span>As infrações mais cobradas na prova, com natureza, pontos, valor e outras consequências.</span></a></li>
<li><a class="cartao" href="${u('/tabelas/valores-das-multas/')}"><strong>Valores das multas</strong><span>Quanto custa cada natureza de infração e como funcionam os multiplicadores e os descontos.</span></a></li>
<li><a class="cartao" href="${u('/tabelas/limites-de-velocidade/')}"><strong>Limites de velocidade</strong><span>Velocidade máxima por tipo de via quando não há placa, e as faixas de excesso.</span></a></li>
</ul>`,
  };
}

function infracoesEPontos(contexto) {
  const { u, adSlot, tabelas } = contexto;
  const valorDe = porNatureza(tabelas, 'valor');
  const pontosDe = porNatureza(tabelas, 'pontos');
  return {
    caminho: '/tabelas/infracoes-e-pontos/',
    titulo: 'Tabela de infrações de trânsito e pontos na CNH',
    descricao: `Tabela com ${tabelas.infracoes.length} infrações de trânsito, o artigo do CTB, a natureza, os pontos e o valor da multa de cada uma, além dos limites de pontos para suspensão.`,
    migalhas: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/infracoes-e-pontos/', 'Infrações e pontos'],
    ],
    conteudo: `
<h1>Infrações e pontos</h1>
<p class="lide">Cada infração tem uma natureza, e a natureza define os pontos e o valor base da multa. Conferido no CTB em ${conferidoEm(tabelas)}.</p>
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
<p>Fonte: ${FONTE_CTB}. Treine o assunto em <a href="${u('/treino/?m=infracoes')}">infrações, penalidades e habilitação</a>.</p>`,
  };
}

function valoresDasMultas(contexto) {
  const { u, tabelas } = contexto;
  const valorDe = porNatureza(tabelas, 'valor');
  return {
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
<p class="lide">Os valores estão no art. 258 do Código de Trânsito Brasileiro e são os mesmos desde novembro de 2016 (Lei nº 13.281/2016). Conferido em ${conferidoEm(tabelas)}.</p>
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
<p>Fonte: ${FONTE_CTB}. Veja também a tabela de <a href="${u('/tabelas/infracoes-e-pontos/')}">infrações e pontos</a>.</p>`,
  };
}

function limitesDeVelocidade(contexto) {
  const { u, tabelas } = contexto;
  const v = tabelas.velocidade;
  return {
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
<p class="lide">Estes limites valem onde não há placa de velocidade. Se houver placa, vale o que ela indica (CTB, art. 61, § 2º). Conferido em ${conferidoEm(tabelas)}.</p>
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
<p>Fonte: ${FONTE_CTB}, arts. 60 a 62 e 218. Treine em <a href="${u('/treino/?m=circulacao&t=velocidade-e-tipos-de-via')}">velocidade e tipos de via</a>.</p>`,
  };
}

export const paginasDeTabelas = contexto =>
  [indiceDeTabelas, infracoesEPontos, valoresDasMultas, limitesDeVelocidade].map(pagina => pagina(contexto));
