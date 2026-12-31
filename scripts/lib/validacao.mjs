// Validação do banco de questões e dos guias. Funções puras: recebem dados, devolvem
// { erros: [...], avisos: [...], resumo: {...} }. Usadas por `npm run validar`, pelo build e pelos testes.
import { separarFrontMatter, blocos } from './markdown.mjs';
import { conferirQuestao, corretaEhAMaisLonga } from './validacao-questao.mjs';

/** Faixa aceita para a fatia de cada posição da resposta correta, em arquivos com 12+ questões. */
export const FAIXA_POSICAO = [0.15, 0.35];
export const MIN_PARA_DISTRIBUICAO = 12;

/** Módulos bem formados e distribuição do simulado batendo com a prova. */
function errosDosModulos(modulos, prova) {
  const erros = [];
  for (const m of modulos) {
    if (!/^[a-z]{3}$/.test(m.prefixo || ''))
      erros.push(`modulos.json: módulo "${m.id}" precisa de prefixo com 3 letras.`);
    if (!Array.isArray(m.temas) || !m.temas.length) erros.push(`modulos.json: módulo "${m.id}" sem temas.`);
    if (!(m.id in prova.distribuicao)) erros.push(`prova.json: falta o módulo "${m.id}" na distribuição.`);
  }
  const soma = Object.values(prova.distribuicao).reduce((s, n) => s + n, 0);
  if (soma !== prova.questoes)
    erros.push(`prova.json: a distribuição soma ${soma}, mas a prova tem ${prova.questoes} questões.`);
  for (const id of Object.keys(prova.distribuicao)) {
    if (!modulos.some(m => m.id === id)) erros.push(`prova.json: módulo desconhecido na distribuição: "${id}".`);
  }
  return erros;
}

/** A resposta certa não pode cair quase sempre na mesma posição nem ser sempre a mais longa. */
function conferirVicios(arquivo, total, posicoes, corretaMaisLonga, { erros, avisos }) {
  if (total < MIN_PARA_DISTRIBUICAO) return;
  const [minimo, maximo] = FAIXA_POSICAO;
  posicoes.forEach((n, pos) => {
    const fatia = n / total;
    if (fatia < minimo || fatia > maximo) {
      erros.push(
        `${arquivo}: a resposta correta cai na posição ${pos} em ${Math.round(fatia * 100)}% das questões (aceito: ${minimo * 100}% a ${maximo * 100}%). Redistribua.`
      );
    }
  });
  if (corretaMaisLonga / total > 0.5) {
    avisos.push(
      `${arquivo}: em ${corretaMaisLonga} de ${total} questões a alternativa correta é a mais longa. Isso entrega a resposta.`
    );
  }
}

/** Há questões suficientes em cada módulo para montar os simulados? */
function conferirQuantidades(modulos, prova, { total, porModulo }, { erros, avisos }) {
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
}

/**
 * bancos: [{ arquivo: 'sinalizacao.json', questoes: [...] }]
 * modulos: conteudo/modulos.json; prova: conteudo/prova.json; codigosPlacas: Set de códigos válidos.
 */
export function validarBanco({ bancos, modulos, prova, codigosPlacas }) {
  const erros = errosDosModulos(modulos, prova);
  const avisos = [];
  const ids = new Map();
  const enunciados = new Map();
  const resumo = { total: 0, porModulo: {}, posicoes: new Array(prova.alternativas).fill(0) };

  for (const { arquivo, questoes } of bancos) {
    const idModulo = arquivo.replace(/\.json$/, '');
    const modulo = modulos.find(m => m.id === idModulo);
    if (!modulo) {
      erros.push(`${arquivo}: não existe módulo "${idModulo}" em modulos.json.`);
      continue;
    }
    if (!Array.isArray(questoes)) {
      erros.push(`${arquivo}: o arquivo deve ser uma lista de questões.`);
      continue;
    }
    const temas = new Set((modulo.temas || []).map(t => t.id));
    const contexto = { arquivo, idModulo, modulo, temas, ids, enunciados, prova, codigosPlacas };
    const posicoes = new Array(prova.alternativas).fill(0);
    let corretaMaisLonga = 0;
    resumo.porModulo[idModulo] = questoes.length;

    questoes.forEach((q, i) => {
      const onde = `${arquivo} [${q && q.id ? q.id : `posição ${i}`}]`;
      const relato = { erro: msg => erros.push(`${onde}: ${msg}`), aviso: msg => avisos.push(`${onde}: ${msg}`) };
      const { ehQuestao, corretaValida } = conferirQuestao(q, relato, contexto);
      if (ehQuestao) resumo.total++;
      if (!corretaValida) return;
      posicoes[q.correta]++;
      resumo.posicoes[q.correta]++;
      if (corretaEhAMaisLonga(q)) corretaMaisLonga++;
    });
    conferirVicios(arquivo, questoes.length, posicoes, corretaMaisLonga, { erros, avisos });
  }

  conferirQuantidades(modulos, prova, resumo, { erros, avisos });
  return { erros, avisos, resumo };
}

const CHAVES_GUIA = ['titulo', 'descricao', 'resumo', 'atualizado', 'ordem'];

function conferirCabecalho(dados, erro, aviso) {
  for (const chave of CHAVES_GUIA) if (!dados[chave]) erro(`falta "${chave}" no cabeçalho.`);
  if (dados.atualizado && !/^\d{4}-\d{2}-\d{2}$/.test(dados.atualizado)) erro('"atualizado" deve ser AAAA-MM-DD.');
  if (dados.ordem && !/^\d+$/.test(dados.ordem)) erro('"ordem" deve ser um número.');
  if (dados.descricao && (dados.descricao.length < 80 || dados.descricao.length > 170))
    aviso(`descrição com ${dados.descricao.length} caracteres (ideal: 120 a 160).`);
}

function conferirLinks(corpo, rotasInternas, erro) {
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

/** guias: [{ slug, texto }]. rotasInternas: Set de caminhos válidos (ex.: "/simulado/"), opcional. */
export function validarGuias(guias, rotasInternas = null) {
  const erros = [];
  const avisos = [];
  for (const { slug, texto } of guias) {
    const erro = msg => erros.push(`guias/${slug}.md: ${msg}`);
    if (!/^[a-z0-9-]+$/.test(slug)) erro('o nome do arquivo deve ter só letras minúsculas, números e hífens.');
    const { dados, corpo } = separarFrontMatter(texto);
    conferirCabecalho(dados, erro, msg => avisos.push(`guias/${slug}.md: ${msg}`));
    const lista = blocos(corpo);
    const h2 = lista.filter(b => b.tipo === 'h2').map(b => b.texto.toLowerCase());
    if (!h2.includes('perguntas frequentes')) erro('falta a seção "## Perguntas frequentes".');
    if (!h2.includes('fontes')) erro('falta a seção "## Fontes".');
    if (/<[a-z][^>]*>/i.test(corpo)) erro('não use HTML no guia.');
    conferirLinks(corpo, rotasInternas, erro);
  }
  return { erros, avisos };
}
