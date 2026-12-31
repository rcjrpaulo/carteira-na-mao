// Regras de uma questão do banco. Cada função recebe a questão e um `erro(mensagem)`.
export const CAMPOS = [
  'id',
  'modulo',
  'tema',
  'enunciado',
  'alternativas',
  'correta',
  'explicacao',
  'base',
  'placa',
  'dificuldade',
];
export const MIN_EXPLICACAO = 60;
export const MIN_ENUNCIADO = 15;

export function normalizar(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Como as alternativas são embaralhadas na tela, nenhuma pode depender da posição das outras.
const PROIBIDO_EM_ALTERNATIVA = [
  /\btodas as (alternativas|anteriores|opcoes|respostas)\b/,
  /\bnenhuma das (alternativas|anteriores|opcoes|respostas)\b/,
  /\b(alternativas?|opcoes|opcao|respostas?) (acima|abaixo|anterior|anteriores)\b/,
  /\bn d a\b/,
  /\bas duas (primeiras|ultimas|anteriores)\b/,
];
// Citação de outra alternativa pela letra ("alternativas A e B"). Olha o texto original, com maiúscula.
const CITA_LETRA = /\b(alternativas?|opç(?:ão|ões)|ite(?:m|ns)|letras?)\s+["“(]?[A-E]\b/i;
const TEM_HTML = /<\s*[a-zA-Z/!?]|&#|javascript:/i;
// eslint-disable-next-line no-control-regex -- achar caractere de controle é o objetivo
const TEM_CONTROLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
const BASE_ACEITA = /(CTB|Resolução|Portaria|Lei n|Decreto|Constituição)/;

/** Texto puro: nada de HTML, de caracteres de controle nem de campos gigantes. O site escapa tudo o
 * que exibe, mas o banco já deve chegar limpo. */
function conferirTextos(q, erro) {
  const campos = [
    ['enunciado', q.enunciado, 700],
    ['explicacao', q.explicacao, 1600],
    ['base', q.base, 240],
    ...(Array.isArray(q.alternativas) ? q.alternativas.map((t, j) => [`alternativa ${j}`, t, 320]) : []),
  ];
  for (const [nome, valor, maximo] of campos) {
    if (typeof valor !== 'string') continue;
    if (TEM_HTML.test(valor))
      erro(`${nome}: não use HTML nem os sinais < e > colados em letras ("${valor.slice(0, 40)}").`);
    if (TEM_CONTROLE.test(valor)) erro(`${nome}: tem caractere de controle invisível.`);
    if (valor.length > maximo) erro(`${nome}: texto com ${valor.length} caracteres (máximo ${maximo}).`);
  }
}

function conferirCampos(q, erro) {
  for (const campo of CAMPOS) if (!(campo in q)) erro(`falta o campo "${campo}".`);
  for (const campo of Object.keys(q)) if (!CAMPOS.includes(campo)) erro(`campo desconhecido "${campo}".`);
}

function conferirIdentificacao(q, erro, { arquivo, idModulo, modulo, temas, ids }) {
  if (typeof q.id !== 'string' || !new RegExp(`^${modulo.prefixo}-\\d{3}$`).test(q.id)) {
    erro(`id deve ter o formato "${modulo.prefixo}-000".`);
  } else if (ids.has(q.id)) {
    erro(`id repetido (já usado em ${ids.get(q.id)}).`);
  } else {
    ids.set(q.id, arquivo);
  }
  if (q.modulo !== idModulo) erro(`campo "modulo" deve ser "${idModulo}".`);
  if (!temas.has(q.tema)) erro(`tema "${q.tema}" não existe no módulo (veja modulos.json).`);
}

function conferirEnunciado(q, erro, { enunciados }) {
  if (typeof q.enunciado !== 'string' || q.enunciado.trim().length < MIN_ENUNCIADO)
    return erro('enunciado ausente ou curto demais.');
  if (q.enunciado !== q.enunciado.trim()) erro('enunciado com espaço sobrando no início ou no fim.');
  if (!/[?:.]$/.test(q.enunciado)) erro('enunciado deve terminar com "?", ":" ou ".".');
  const chave = normalizar(q.enunciado) + '|' + (q.placa || '');
  if (enunciados.has(chave)) erro(`enunciado igual ao de ${enunciados.get(chave)}.`);
  else enunciados.set(chave, q.id);
}

/** Devolve true se há a quantidade certa de alternativas e nenhuma está vazia. */
function conferirAlternativas(q, erro, { prova }) {
  const alts = q.alternativas;
  if (!Array.isArray(alts) || alts.length !== prova.alternativas) {
    erro(`deve ter exatamente ${prova.alternativas} alternativas.`);
    return false;
  }
  let preenchidas = true;
  const vistas = new Map();
  alts.forEach((a, j) => {
    if (typeof a !== 'string' || !a.trim()) {
      erro(`alternativa ${j} vazia.`);
      preenchidas = false;
      return;
    }
    if (a !== a.trim()) erro(`alternativa ${j} com espaço sobrando.`);
    const n = normalizar(a);
    if (vistas.has(n)) erro(`alternativas ${vistas.get(n)} e ${j} são iguais.`);
    else vistas.set(n, j);
    for (const re of PROIBIDO_EM_ALTERNATIVA) {
      if (re.test(n) || CITA_LETRA.test(a))
        erro(`alternativa ${j} depende da ordem das outras ("${a}"). As alternativas são embaralhadas na tela.`);
    }
  });
  return preenchidas;
}

function conferirExplicacaoEBase(q, erro) {
  if (typeof q.explicacao !== 'string' || q.explicacao.trim().length < MIN_EXPLICACAO) {
    erro(`explicação ausente ou com menos de ${MIN_EXPLICACAO} caracteres.`);
  }
  if (typeof q.base !== 'string' || !q.base.trim()) erro('base legal ausente.');
  else if (!BASE_ACEITA.test(q.base)) erro(`base legal "${q.base}" deve citar CTB, Resolução, Portaria ou Lei.`);
}

function conferirPlaca(q, erro, aviso, codigosPlacas) {
  const enunciado = typeof q.enunciado === 'string' ? q.enunciado : null;
  if (q.placa !== null) {
    if (typeof q.placa !== 'string' || !codigosPlacas.has(q.placa))
      erro(`placa "${q.placa}" não existe no catálogo de placas.`);
    else if (enunciado !== null && !/placa/i.test(enunciado)) aviso('tem placa, mas o enunciado não fala em "placa".');
  } else if (enunciado !== null && /placa (abaixo|acima|ao lado|a seguir)/i.test(enunciado)) {
    erro('o enunciado fala em "placa abaixo", mas o campo "placa" está vazio.');
  }
}

/**
 * Confere uma questão. contexto: { arquivo, idModulo, modulo, temas, ids, enunciados, prova, codigosPlacas },
 * em que `ids` e `enunciados` acumulam o que já apareceu no banco inteiro.
 * Devolve { ehQuestao, corretaValida }: corretaValida diz se dá para contar a posição da resposta.
 */
export function conferirQuestao(q, { erro, aviso }, contexto) {
  if (q && typeof q === 'object') conferirTextos(q, erro);
  if (!q || typeof q !== 'object' || Array.isArray(q)) {
    erro('a questão deve ser um objeto.');
    return { ehQuestao: false, corretaValida: false };
  }
  conferirCampos(q, erro);
  conferirIdentificacao(q, erro, contexto);
  conferirEnunciado(q, erro, contexto);
  const alternativasOk = conferirAlternativas(q, erro, contexto);
  const ultima = contexto.prova.alternativas - 1;
  const corretaNaFaixa = Number.isInteger(q.correta) && q.correta >= 0 && q.correta <= ultima;
  if (!corretaNaFaixa) erro(`"correta" deve ser um índice inteiro de 0 a ${ultima}.`);
  conferirExplicacaoEBase(q, erro);
  conferirPlaca(q, erro, aviso, contexto.codigosPlacas);
  if (![1, 2, 3].includes(q.dificuldade)) erro('"dificuldade" deve ser 1, 2 ou 3.');
  return { ehQuestao: true, corretaValida: corretaNaFaixa && alternativasOk };
}

/** A alternativa correta é, sozinha, a mais longa? (entrega a resposta para quem chuta) */
export function corretaEhAMaisLonga(q) {
  const tamanhos = q.alternativas.map(a => a.length);
  const maior = Math.max(...tamanhos);
  return tamanhos[q.correta] === maior && tamanhos.filter(t => t === maior).length === 1;
}
