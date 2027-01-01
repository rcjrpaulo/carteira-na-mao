// Quick reference tables: infractions and points, fine amounts and speed limits.
import { CTB_SOURCE } from './context.mjs';
import { esc, formatReais, longDate } from '../layout.mjs';

const table = (label, header, rows) =>
  `<div class="table-scroll" tabindex="0" role="region" aria-label="${esc(label)}"><table><thead><tr>${header.map(x => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(l => `<tr>${l.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/** Map from the severity of the infraction -> field (amount or points). */
const bySeverity = (tables, field) => Object.fromEntries(tables.severities.map(x => [x.severity, x[field]]));
const checkedOn = tables => longDate(tables.checkedOn);

function tablesIndex(context) {
  const { u, tables } = context;
  return {
    path: '/tabelas/',
    title: 'Tabelas úteis de trânsito: multas, pontos e limites de velocidade',
    description:
      'Tabelas de consulta rápida conferidas no Código de Trânsito Brasileiro: infrações e pontos, valores das multas em vigor e limites de velocidade por tipo de via.',
    breadcrumbs: [['/tabelas/', 'Tabelas']],
    content: `
<h1>Tabelas úteis</h1>
<p class="lead">Consulta rápida, com o artigo do CTB em cada linha. Conferido em ${checkedOn(tables)}.</p>
<ul class="cards-grid">
<li><a class="card" href="${u('/tabelas/infracoes-e-pontos/')}"><strong>Infrações e pontos</strong><span>As infrações mais cobradas na prova, com natureza, pontos, valor e outras consequências.</span></a></li>
<li><a class="card" href="${u('/tabelas/valores-das-multas/')}"><strong>Valores das multas</strong><span>Quanto custa cada natureza de infração e como funcionam os multiplicadores e os descontos.</span></a></li>
<li><a class="card" href="${u('/tabelas/limites-de-velocidade/')}"><strong>Limites de velocidade</strong><span>Velocidade máxima por tipo de via quando não há placa, e as faixas de excesso.</span></a></li>
</ul>`,
  };
}

function infractionsAndPoints(context) {
  const { u, adSlot, tables } = context;
  const amountOf = bySeverity(tables, 'amount');
  const pointsOf = bySeverity(tables, 'points');
  return {
    path: '/tabelas/infracoes-e-pontos/',
    title: 'Tabela de infrações de trânsito e pontos na CNH',
    description: `Tabela com ${tables.infractions.length} infrações de trânsito, o artigo do CTB, a natureza, os pontos e o valor da multa de cada uma, além dos limites de pontos para suspensão.`,
    breadcrumbs: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/infracoes-e-pontos/', 'Infrações e pontos'],
    ],
    content: `
<h1>Infrações e pontos</h1>
<p class="lead">Cada infração tem uma natureza, e a natureza define os pontos e o valor base da multa. Conferido no CTB em ${checkedOn(tables)}.</p>
<h2>Pontos por natureza</h2>
${table(
  'Pontos por natureza',
  ['Natureza', 'Pontos', 'Multa base'],
  tables.severities.map(x => [x.severity, String(x.points), formatReais(x.amount)])
)}
<p>Base: CTB, arts. 258 e 259.</p>
<h2>Quando os pontos suspendem o direito de dirigir</h2>
${table(
  'Limite de pontos para suspensão',
  ['Situação nos últimos 12 meses', 'Limite'],
  tables.suspension.map(x => [esc(x.situation), esc(x.limit)])
)}
<p>Base: CTB, art. 261. Algumas infrações suspendem o direito de dirigir sozinhas, sem depender da soma de pontos (álcool, racha e excesso de velocidade acima de 50%, por exemplo). Veja o guia de <a href="${u('/guias/pontos-e-suspensao/')}">pontos e suspensão</a>.</p>
${adSlot('table')}
<h2>Infrações mais cobradas</h2>
${table(
  'Infrações, natureza, pontos e valor',
  ['Conduta', 'CTB, art.', 'Natureza', 'Pontos', 'Multa', 'Outras consequências'],
  tables.infractions.map(x => [
    esc(x.conduct),
    esc(x.article),
    x.severity,
    x.noPoints ? 'não soma pontos <span class="muted">(art. 259, § 4º, III)</span>' : String(pointsOf[x.severity]),
    `${formatReais(amountOf[x.severity] * x.factor)}${x.factor > 1 ? ` <span class="muted">(${x.factor} vezes)</span>` : ''}`,
    esc(x.extra) || '-',
  ])
)}
<p>As infrações que já são punidas com a suspensão do direito de dirigir (álcool, recusa ao teste, racha, excesso de velocidade acima de 50% e outras) não somam pontos na habilitação: a suspensão é aplicada diretamente (CTB, art. 259, § 4º, III).</p>
<p class="notice">Aviso: esta tabela é um resumo para estudo. Não traz todas as infrações do CTB nem todos os detalhes de cada artigo. Para um caso concreto, leia o artigo na fonte.</p>
<p>Fonte: ${CTB_SOURCE}. Treine o assunto em <a href="${u('/treino/?m=infracoes')}">infrações, penalidades e habilitação</a>.</p>`,
  };
}

function fineAmounts(context) {
  const { u, tables } = context;
  const amountOf = bySeverity(tables, 'amount');
  return {
    path: '/tabelas/valores-das-multas/',
    title: 'Valores das multas de trânsito em vigor (leve, média, grave e gravíssima)',
    description:
      'Valores das multas de trânsito em vigor no CTB: leve R$ 88,38, média R$ 130,16, grave R$ 195,23 e gravíssima R$ 293,47, com multiplicadores e descontos.',
    breadcrumbs: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/valores-das-multas/', 'Valores das multas'],
    ],
    content: `
<h1>Valores das multas de trânsito</h1>
<p class="lead">Os valores estão no art. 258 do Código de Trânsito Brasileiro e são os mesmos desde novembro de 2016 (Lei nº 13.281/2016). Conferido em ${checkedOn(tables)}.</p>
<h2>Valor base por natureza</h2>
${table(
  'Valor da multa por natureza',
  ['Natureza', 'Valor', 'Pontos'],
  tables.severities.map(x => [x.severity, formatReais(x.amount), String(x.points)])
)}
<h2>Multas multiplicadas</h2>
<p>Em algumas infrações gravíssimas, o artigo manda multiplicar o valor. Os pontos continuam sendo 7.</p>
${table(
  'Multas gravíssimas com multiplicador',
  ['Multiplicador', 'Valor', 'Exemplos'],
  tables.multipliers.map(x => [`${x.factor} vezes`, formatReais(amountOf['Gravíssima'] * x.factor), esc(x.example)])
)}
<p>Há multiplicadores maiores em casos específicos: 20 vezes para quem usa veículo para interromper de propósito a circulação na via sem autorização, e 60 vezes para os organizadores (CTB, art. 253-A).</p>
<h2>Descontos e prazos</h2>
<ul>
<li><strong>20% de desconto:</strong> quem paga até a data de vencimento paga 80% do valor (CTB, art. 284).</li>
<li><strong>40% de desconto:</strong> quem aderiu ao Sistema de Notificação Eletrônica e reconhece a infração, sem apresentar defesa nem recurso, paga 60% do valor (CTB, art. 284, § 1º).</li>
<li><strong>Advertência em vez de multa:</strong> infração leve ou média de quem não cometeu nenhuma outra nos últimos 12 meses deve ser punida com advertência por escrito (CTB, art. 267).</li>
<li><strong>Indicação do condutor:</strong> o prazo é de 30 dias, contados da notificação da autuação (CTB, art. 257, § 7º).</li>
</ul>
<p>Fonte: ${CTB_SOURCE}. Veja também a tabela de <a href="${u('/tabelas/infracoes-e-pontos/')}">infrações e pontos</a>.</p>`,
  };
}

function speedLimits(context) {
  const { u, tables } = context;
  const v = tables.speed;
  return {
    path: '/tabelas/limites-de-velocidade/',
    title: 'Limites de velocidade por tipo de via quando não há placa',
    description:
      'Tabela dos limites de velocidade do art. 61 do CTB para vias sem sinalização: trânsito rápido 80, arterial 60, coletora 40, local 30, rodovias e estradas.',
    breadcrumbs: [
      ['/tabelas/', 'Tabelas'],
      ['/tabelas/limites-de-velocidade/', 'Limites de velocidade'],
    ],
    content: `
<h1>Limites de velocidade por tipo de via</h1>
<p class="lead">Estes limites valem onde não há placa de velocidade. Se houver placa, vale o que ela indica (CTB, art. 61, § 2º). Conferido em ${checkedOn(tables)}.</p>
<h2>Vias urbanas</h2>
${table(
  'Limites nas vias urbanas',
  ['Tipo de via', 'Como reconhecer', 'Limite sem placa'],
  v.urban.map(x => [`<strong>${esc(x.road)}</strong>`, esc(x.description), `<strong>${esc(x.limit)}</strong>`])
)}
<h2>Vias rurais</h2>
${table(
  'Limites nas vias rurais',
  ['Tipo de via', 'Veículos', 'Limite sem placa'],
  v.rural.map(x => [`<strong>${esc(x.road)}</strong>`, esc(x.vehicles), `<strong>${esc(x.limit)}</strong>`])
)}
<p>Rodovia é a via rural pavimentada; estrada é a via rural não pavimentada (CTB, Anexo I).</p>
<h2>Velocidade mínima</h2>
<p>A velocidade mínima não pode ser inferior à metade da máxima da via, respeitadas as condições do trânsito e da via (CTB, art. 62).</p>
<h2>Excesso de velocidade</h2>
${table(
  'Faixas de excesso de velocidade',
  ['Excesso', 'Natureza', 'Consequência'],
  v.excess.map(x => [esc(x.range), x.severity, esc(x.consequence)])
)}
<p>Base: CTB, art. 218. Exemplo: em via de 60 km/h, até 72 km/h é infração média; acima de 72 e até 90 km/h, grave; acima de 90 km/h, gravíssima com suspensão.</p>
<p class="notice">Aviso: a fiscalização desconta a margem de erro do equipamento antes de autuar. O valor que conta é a velocidade considerada, informada na notificação.</p>
<p>Fonte: ${CTB_SOURCE}, arts. 60 a 62 e 218. Treine em <a href="${u('/treino/?m=circulacao&t=velocidade-e-tipos-de-via')}">velocidade e tipos de via</a>.</p>`,
  };
}

export const tablePages = context =>
  [tablesIndex, infractionsAndPoints, fineAmounts, speedLimits].map(page => page(context));
