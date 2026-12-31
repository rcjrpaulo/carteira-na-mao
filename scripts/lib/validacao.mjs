// Validação do banco de questões e dos guias. Funções puras: recebem dados, devolvem
// { erros: [...], avisos: [...], resumo: {...} }. Usadas por `npm run validar`, pelo build e pelos testes.
import { separarFrontMatter, blocos } from './markdown.mjs';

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
/** Faixa aceita para a fatia de cada posição da resposta correta, em arquivos com 12+ questões. */
export const FAIXA_POSICAO = [0.15, 0.35];
export const MIN_PARA_DISTRIBUICAO = 12;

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
const TEM_HTML = /<\s*[a-zA-Z\/!?]|&#|javascript:/i;
const TEM_CONTROLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/;
const BASE_ACEITA = /(CTB|Resolução|Portaria|Lei n|Decreto|Constituição)/;

/**
 * bancos: [{ arquivo: 'sinalizacao.json', questoes: [...] }]
 * modulos: conteudo/modulos.json; prova: conteudo/prova.json; codigosPlacas: Set de códigos válidos.
 */
export function validarBanco({ bancos, modulos, prova, codigosPlacas }) {
  const erros = [];
  const avisos = [];
  const ids = new Map();
  const enunciados = new Map();
  const porModulo = {};
  const posicoesGerais = new Array(prova.alternativas).fill(0);
  let total = 0;
  const moduloPorId = new Map(modulos.map(m => [m.id, m]));

  for (const m of modulos) {
    if (!/^[a-z]{3}$/.test(m.prefixo || ''))
      erros.push(`modulos.json: módulo "${m.id}" precisa de prefixo com 3 letras.`);
    if (!Array.isArray(m.temas) || !m.temas.length) erros.push(`modulos.json: módulo "${m.id}" sem temas.`);
    if (!(m.id in prova.distribuicao)) erros.push(`prova.json: falta o módulo "${m.id}" na distribuição.`);
  }
  const somaDistribuicao = Object.values(prova.distribuicao).reduce((s, n) => s + n, 0);
  if (somaDistribuicao !== prova.questoes)
    erros.push(`prova.json: a distribuição soma ${somaDistribuicao}, mas a prova tem ${prova.questoes} questões.`);
  for (const id of Object.keys(prova.distribuicao)) {
    if (!moduloPorId.has(id)) erros.push(`prova.json: módulo desconhecido na distribuição: "${id}".`);
  }

  for (const { arquivo, questoes } of bancos) {
    const idModulo = arquivo.replace(/\.json$/, '');
    const modulo = moduloPorId.get(idModulo);
    if (!modulo) {
      erros.push(`${arquivo}: não existe módulo "${idModulo}" em modulos.json.`);
      continue;
    }
    if (!Array.isArray(questoes)) {
      erros.push(`${arquivo}: o arquivo deve ser uma lista de questões.`);
      continue;
    }
    const temas = new Set((modulo.temas || []).map(t => t.id));
    const posicoes = new Array(prova.alternativas).fill(0);
    let corretaMaisLonga = 0;
    porModulo[idModulo] = questoes.length;

    questoes.forEach((q, i) => {
      const onde = `${arquivo} [${q && q.id ? q.id : `posição ${i}`}]`;
      const erro = msg => erros.push(`${onde}: ${msg}`);
      // Texto puro: nada de HTML, de caracteres de controle nem de campos gigantes. O site
      // escapa tudo o que exibe, mas o banco já deve chegar limpo.
      if (q && typeof q === 'object') {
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
      if (!q || typeof q !== 'object' || Array.isArray(q)) return erro('a questão deve ser um objeto.');
      total++;
      for (const campo of CAMPOS) if (!(campo in q)) erro(`falta o campo "${campo}".`);
      for (const campo of Object.keys(q)) if (!CAMPOS.includes(campo)) erro(`campo desconhecido "${campo}".`);

      if (typeof q.id !== 'string' || !new RegExp(`^${modulo.prefixo}-\\d{3}$`).test(q.id)) {
        erro(`id deve ter o formato "${modulo.prefixo}-000".`);
      } else if (ids.has(q.id)) {
        erro(`id repetido (já usado em ${ids.get(q.id)}).`);
      } else {
        ids.set(q.id, arquivo);
      }
      if (q.modulo !== idModulo) erro(`campo "modulo" deve ser "${idModulo}".`);
      if (!temas.has(q.tema)) erro(`tema "${q.tema}" não existe no módulo (veja modulos.json).`);

      if (typeof q.enunciado !== 'string' || q.enunciado.trim().length < MIN_ENUNCIADO) {
        erro('enunciado ausente ou curto demais.');
      } else {
        if (q.enunciado !== q.enunciado.trim()) erro('enunciado com espaço sobrando no início ou no fim.');
        if (!/[?:.]$/.test(q.enunciado)) erro('enunciado deve terminar com "?", ":" ou ".".');
        const chave = normalizar(q.enunciado) + '|' + (q.placa || '');
        if (enunciados.has(chave)) erro(`enunciado igual ao de ${enunciados.get(chave)}.`);
        else enunciados.set(chave, q.id);
      }

      const alts = q.alternativas;
      let altsOk = Array.isArray(alts) && alts.length === prova.alternativas;
      if (!altsOk) {
        erro(`deve ter exatamente ${prova.alternativas} alternativas.`);
      } else {
        const vistas = new Map();
        alts.forEach((a, j) => {
          if (typeof a !== 'string' || !a.trim()) {
            erro(`alternativa ${j} vazia.`);
            altsOk = false;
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
      }

      if (!Number.isInteger(q.correta) || q.correta < 0 || q.correta >= prova.alternativas) {
        erro(`"correta" deve ser um índice inteiro de 0 a ${prova.alternativas - 1}.`);
      } else if (altsOk) {
        posicoes[q.correta]++;
        posicoesGerais[q.correta]++;
        const tamanhos = alts.map(a => a.length);
        const maior = Math.max(...tamanhos);
        if (tamanhos[q.correta] === maior && tamanhos.filter(t => t === maior).length === 1) corretaMaisLonga++;
      }

      if (typeof q.explicacao !== 'string' || q.explicacao.trim().length < MIN_EXPLICACAO) {
        erro(`explicação ausente ou com menos de ${MIN_EXPLICACAO} caracteres.`);
      }
      if (typeof q.base !== 'string' || !q.base.trim()) erro('base legal ausente.');
      else if (!BASE_ACEITA.test(q.base)) erro(`base legal "${q.base}" deve citar CTB, Resolução, Portaria ou Lei.`);

      if (q.placa !== null) {
        if (typeof q.placa !== 'string' || !codigosPlacas.has(q.placa))
          erro(`placa "${q.placa}" não existe no catálogo de placas.`);
        else if (typeof q.enunciado === 'string' && !/placa/i.test(q.enunciado))
          avisos.push(`${onde}: tem placa, mas o enunciado não fala em "placa".`);
      } else if (typeof q.enunciado === 'string' && /placa (abaixo|acima|ao lado|a seguir)/i.test(q.enunciado)) {
        erro('o enunciado fala em "placa abaixo", mas o campo "placa" está vazio.');
      }
      if (![1, 2, 3].includes(q.dificuldade)) erro('"dificuldade" deve ser 1, 2 ou 3.');
    });

    if (questoes.length >= MIN_PARA_DISTRIBUICAO) {
      posicoes.forEach((n, pos) => {
        const fatia = n / questoes.length;
        if (fatia < FAIXA_POSICAO[0] || fatia > FAIXA_POSICAO[1]) {
          erros.push(
            `${arquivo}: a resposta correta cai na posição ${pos} em ${Math.round(fatia * 100)}% das questões (aceito: ${FAIXA_POSICAO[0] * 100}% a ${FAIXA_POSICAO[1] * 100}%). Redistribua.`
          );
        }
      });
      if (corretaMaisLonga / questoes.length > 0.5) {
        avisos.push(
          `${arquivo}: em ${corretaMaisLonga} de ${questoes.length} questões a alternativa correta é a mais longa. Isso entrega a resposta.`
        );
      }
    }
  }

  for (const m of modulos) {
    const tem = porModulo[m.id] || 0;
    const precisa = prova.distribuicao[m.id] || 0;
    if (tem < precisa) erros.push(`Módulo "${m.id}" tem ${tem} questões, mas o simulado precisa de ${precisa}.`);
    else if (tem < precisa * 2)
      avisos.push(
        `Módulo "${m.id}" tem só ${tem} questões para ${precisa} por simulado: os simulados vão se repetir muito.`
      );
  }
  if (total < prova.questoes) erros.push(`O banco tem ${total} questões; o simulado precisa de ${prova.questoes}.`);

  return { erros, avisos, resumo: { total, porModulo, posicoes: posicoesGerais } };
}

const CHAVES_GUIA = ['titulo', 'descricao', 'resumo', 'atualizado', 'ordem'];

/** guias: [{ slug, texto }]. rotasInternas: Set de caminhos válidos (ex.: "/simulado/"), opcional. */
export function validarGuias(guias, rotasInternas = null) {
  const erros = [];
  const avisos = [];
  for (const { slug, texto } of guias) {
    const erro = msg => erros.push(`guias/${slug}.md: ${msg}`);
    if (!/^[a-z0-9-]+$/.test(slug)) erro('o nome do arquivo deve ter só letras minúsculas, números e hífens.');
    const { dados, corpo } = separarFrontMatter(texto);
    for (const chave of CHAVES_GUIA) if (!dados[chave]) erro(`falta "${chave}" no cabeçalho.`);
    if (dados.atualizado && !/^\d{4}-\d{2}-\d{2}$/.test(dados.atualizado)) erro('"atualizado" deve ser AAAA-MM-DD.');
    if (dados.ordem && !/^\d+$/.test(dados.ordem)) erro('"ordem" deve ser um número.');
    if (dados.descricao && (dados.descricao.length < 80 || dados.descricao.length > 170))
      avisos.push(`guias/${slug}.md: descrição com ${dados.descricao.length} caracteres (ideal: 120 a 160).`);
    const lista = blocos(corpo);
    const h2 = lista.filter(b => b.tipo === 'h2').map(b => b.texto.toLowerCase());
    if (!h2.includes('perguntas frequentes')) erro('falta a seção "## Perguntas frequentes".');
    if (!h2.includes('fontes')) erro('falta a seção "## Fontes".');
    if (/<[a-z][^>]*>/i.test(corpo)) erro('não use HTML no guia.');
    for (const m of corpo.matchAll(/\]\(([^)\s]*)\)/g)) {
      if (!/^https:\/\/[^\s"'<>\\]+$/.test(m[1]) && !/^(?:\/(?!\/)|#)[^\s"'<>\\]*$/.test(m[1]))
        erro(`link não permitido: "${m[1]}". Use https:// ou um caminho interno começando com "/".`);
    }
    if (rotasInternas) {
      for (const m of corpo.matchAll(/\]\((\/[^)\s]*)\)/g)) {
        const caminho = m[1].split('#')[0].split('?')[0];
        if (!rotasInternas.has(caminho)) erro(`link interno para página que não existe: ${m[1]}`);
      }
    }
  }
  return { erros, avisos };
}
