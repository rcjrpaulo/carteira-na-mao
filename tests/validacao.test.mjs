import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarBanco, validarGuias } from '../scripts/lib/validacao.mjs';
import { normalizar } from '../scripts/lib/validacao-questao.mjs';

const MODULOS = [{ id: 'teste', prefixo: 'tes', nome: 'Teste', temas: [{ id: 'tema-um', nome: 'Tema um' }] }];
const PROVA = { questoes: 4, acertos: 3, alternativas: 4, distribuicao: { teste: 4 } };
const PLACAS = new Set(['R-1']);

function questao(i, extra = {}) {
  return {
    id: `tes-${String(i).padStart(3, '0')}`,
    modulo: 'teste',
    tema: 'tema-um',
    enunciado: `Qual é a resposta certa da questão número ${i}?`,
    alternativas: [`Opção primeira ${i}.`, `Opção segunda ${i}.`, `Opção terceira ${i}.`, `Opção quarta ${i}.`],
    correta: i % 4,
    explicacao: 'Uma explicação comprida o bastante para passar no validador, com o motivo da resposta.',
    base: 'CTB, art. 1º',
    placa: null,
    dificuldade: 1,
    ...extra,
  };
}
function validar(questoes, opcoes = {}) {
  return validarBanco({
    bancos: [{ arquivo: 'teste.json', questoes }],
    modulos: opcoes.modulos || MODULOS,
    prova: opcoes.prova || PROVA,
    codigosPlacas: PLACAS,
  });
}
const base = () => Array.from({ length: 12 }, (_, i) => questao(i + 1));
const temErro = (r, trecho) => r.erros.some(e => e.includes(trecho));

test('banco válido passa sem erros', () => {
  const r = validar(base());
  assert.deepEqual(r.erros, []);
  assert.equal(r.resumo.total, 12);
  assert.deepEqual(r.resumo.posicoes, [3, 3, 3, 3]);
});

test('detecta id repetido e id fora do formato', () => {
  const qs = base();
  qs[1].id = qs[0].id;
  assert.ok(temErro(validar(qs), 'id repetido'));
  const qs2 = base();
  qs2[0].id = 'xyz-001';
  assert.ok(temErro(validar(qs2), 'id deve ter o formato "tes-000"'));
});

test('detecta índice da correta inválido', () => {
  for (const ruim of [4, -1, 1.5, '1', null]) {
    const qs = base();
    qs[0].correta = ruim;
    assert.ok(temErro(validar(qs), '"correta" deve ser um índice inteiro'), `correta = ${ruim}`);
  }
});

test('detecta número errado de alternativas, alternativa vazia e duplicada', () => {
  const a = base();
  a[0].alternativas = ['Um.', 'Dois.', 'Três.'];
  assert.ok(temErro(validar(a), 'exatamente 4 alternativas'));
  const b = base();
  b[0].alternativas[2] = '  ';
  assert.ok(temErro(validar(b), 'alternativa 2 vazia'));
  const c = base();
  c[0].alternativas[3] = 'OPÇÃO primeira 1';
  assert.ok(temErro(validar(c), 'alternativas 0 e 3 são iguais'), 'compara sem acento, caixa e pontuação');
});

test('proíbe alternativas que dependem da ordem das outras', () => {
  for (const texto of [
    'Todas as alternativas anteriores.',
    'Nenhuma das anteriores.',
    'As alternativas A e B estão corretas.',
    'Todas as respostas acima.',
  ]) {
    const qs = base();
    qs[0].alternativas[3] = texto;
    assert.ok(temErro(validar(qs), 'depende da ordem'), texto);
  }
});

test('exige explicação, base legal, tema existente, dificuldade e campos conhecidos', () => {
  const sem = (campo, valor, trecho) => {
    const qs = base();
    qs[0][campo] = valor;
    assert.ok(temErro(validar(qs), trecho), `${campo} -> ${trecho}`);
  };
  sem('explicacao', 'curta', 'explicação ausente');
  sem('explicacao', undefined, 'explicação ausente');
  sem('base', '', 'base legal ausente');
  sem('base', 'porque sim', 'deve citar CTB');
  sem('tema', 'nao-existe', 'não existe no módulo');
  sem('dificuldade', 4, '"dificuldade" deve ser 1, 2 ou 3');
  sem('modulo', 'outro', 'campo "modulo" deve ser "teste"');
  sem('enunciado', 'Curto?', 'enunciado ausente ou curto');
  sem('enunciado', 'Enunciado sem pontuação no fim', 'deve terminar com');
  const extra = base();
  extra[0].comentario = 'x';
  assert.ok(temErro(validar(extra), 'campo desconhecido "comentario"'));
  const falta = base();
  delete falta[0].placa;
  assert.ok(temErro(validar(falta), 'falta o campo "placa"'));
});

test('confere a placa: código inexistente e enunciado que cita placa sem ter', () => {
  const a = base();
  a[0].placa = 'R-999';
  assert.ok(temErro(validar(a), 'não existe no catálogo'));
  const b = base();
  b[0].enunciado = 'O que a placa abaixo determina ao condutor?';
  assert.ok(temErro(validar(b), 'o campo "placa" está vazio'));
  const c = base();
  c[0].placa = 'R-1';
  c[0].enunciado = 'O que a placa abaixo determina ao condutor?';
  assert.deepEqual(validar(c).erros, []);
});

test('detecta enunciado repetido', () => {
  const qs = base();
  qs[5].enunciado = qs[0].enunciado.toUpperCase();
  assert.ok(temErro(validar(qs), 'enunciado igual ao de tes-001'));
});

test('reprova distribuição viciada da posição correta', () => {
  const qs = base().map(q => ({ ...q, correta: 0 }));
  const r = validar(qs);
  assert.ok(temErro(r, 'cai na posição 0 em 100%'));
  assert.ok(temErro(r, 'cai na posição 1 em 0%'));
  const poucas = base()
    .slice(0, 5)
    .map(q => ({ ...q, correta: 0 }));
  assert.ok(!temErro(validar(poucas), 'cai na posição'), 'com menos de 12 questões a regra não se aplica');
});

test('avisa quando a correta é quase sempre a mais longa', () => {
  const qs = base().map(q => {
    const alternativas = q.alternativas.slice();
    alternativas[q.correta] += ' Esta alternativa é propositalmente muito mais longa do que as outras.';
    return { ...q, alternativas };
  });
  const r = validar(qs);
  assert.deepEqual(r.erros, []);
  assert.ok(r.avisos.some(a => a.includes('alternativa correta é a mais longa')));
});

test('confere se o banco cobre a distribuição do simulado', () => {
  const r = validar(base().slice(0, 3));
  assert.ok(temErro(r, 'o simulado precisa de 4'));
  const soma = validar(base(), { prova: { ...PROVA, questoes: 5 } });
  assert.ok(temErro(soma, 'a distribuição soma 4'));
});

test('arquivo sem módulo correspondente é erro', () => {
  const r = validarBanco({
    bancos: [{ arquivo: 'fantasma.json', questoes: [] }],
    modulos: MODULOS,
    prova: PROVA,
    codigosPlacas: PLACAS,
  });
  assert.ok(temErro(r, 'não existe módulo "fantasma"'));
});

test('normalizar tira acento, caixa e pontuação', () => {
  assert.equal(normalizar('  Não é INFRAÇÃO!  '), 'nao e infracao');
});

const GUIA_OK = `---
titulo: Um guia
descricao: Descrição com tamanho razoável para passar na regra de tamanho do validador de guias do site.
resumo: Resumo.
atualizado: 2026-12-30
ordem: 1
---
Texto com [link](/simulado/).

## Perguntas frequentes
### Pergunta?
Resposta.

## Fontes
- [Fonte](https://www.gov.br/)
`;

test('validarGuias: aceita guia correto e aponta o que falta', () => {
  assert.deepEqual(validarGuias([{ slug: 'um-guia', texto: GUIA_OK }]).erros, []);
  const semFaq = GUIA_OK.replace('## Perguntas frequentes', '## Outra coisa');
  assert.ok(validarGuias([{ slug: 'um-guia', texto: semFaq }]).erros.some(e => e.includes('Perguntas frequentes')));
  const semData = GUIA_OK.replace('atualizado: 2026-12-30', 'atualizado: ontem');
  assert.ok(validarGuias([{ slug: 'um-guia', texto: semData }]).erros.some(e => e.includes('AAAA-MM-DD')));
  const comHtml = GUIA_OK.replace('Texto com', '<div>Texto</div> com');
  assert.ok(validarGuias([{ slug: 'um-guia', texto: comHtml }]).erros.some(e => e.includes('HTML')));
  assert.ok(validarGuias([{ slug: 'Um Guia', texto: GUIA_OK }]).erros.some(e => e.includes('nome do arquivo')));
});

test('validarGuias: link interno precisa apontar para página existente', () => {
  const rotas = new Set(['/simulado/']);
  assert.deepEqual(validarGuias([{ slug: 'um-guia', texto: GUIA_OK }], rotas).erros, []);
  const quebrado = GUIA_OK.replace('(/simulado/)', '(/nao-existe/)');
  assert.ok(validarGuias([{ slug: 'um-guia', texto: quebrado }], rotas).erros.some(e => e.includes('/nao-existe/')));
});

test('configuração de módulos: prefixo, temas e distribuição precisam conferir', () => {
  const quebrado = [
    { id: 'teste', nome: 'Teste' },
    { id: 'extra', prefixo: 'ext', nome: 'Extra', temas: [{ id: 'a' }] },
  ];
  const r = validar(base(), { modulos: quebrado, prova: { ...PROVA, distribuicao: { teste: 3, fantasma: 1 } } });
  assert.ok(temErro(r, 'módulo "teste" precisa de prefixo com 3 letras'));
  assert.ok(temErro(r, 'módulo "teste" sem temas'));
  assert.ok(temErro(r, 'falta o módulo "extra" na distribuição'));
  assert.ok(temErro(r, 'módulo desconhecido na distribuição: "fantasma"'));
});

test('arquivo que não é lista e item que não é questão são apontados sem derrubar o validador', () => {
  assert.ok(temErro(validar({ id: 'x' }), 'deve ser uma lista de questões'));
  const lista = [null, 'texto', [], questao(4, { alternativas: 'A, B' }), ...base().slice(4)];
  const r = validar(lista);
  assert.ok(temErro(r, 'teste.json [posição 0]: a questão deve ser um objeto'));
  assert.ok(temErro(r, 'teste.json [posição 2]: a questão deve ser um objeto'));
  assert.ok(temErro(r, 'teste.json [tes-004]: deve ter exatamente 4 alternativas'));
});

test('espaço sobrando é erro; placa sem citação no enunciado é só aviso', () => {
  const a = base();
  a[0].enunciado = ` ${a[0].enunciado}`;
  a[1].alternativas[2] += ' ';
  a[2].placa = 'R-1';
  const r = validar(a);
  assert.ok(temErro(r, 'enunciado com espaço sobrando'));
  assert.ok(temErro(r, 'alternativa 2 com espaço sobrando'));
  assert.equal(r.erros.length, 2);
  assert.ok(r.avisos.some(x => x.includes('não fala em "placa"')));
});

test('validarGuias: cabeçalho incompleto, ordem não numérica e falta de fontes', () => {
  const erros = texto => validarGuias([{ slug: 'um-guia', texto }]).erros.join('\n');
  assert.match(erros(GUIA_OK.replace('resumo: Resumo.\n', '')), /falta "resumo" no cabeçalho/);
  assert.match(erros(GUIA_OK.replace('ordem: 1', 'ordem: primeiro')), /"ordem" deve ser um número/);
  assert.match(erros(GUIA_OK.replace('## Fontes', '## Links')), /falta a seção "## Fontes"/);
});

test('questão com placa e sem enunciado em texto aponta o enunciado, sem derrubar o validador', () => {
  const qs = base();
  qs[0] = questao(1, { enunciado: 5, placa: 'R-1' });
  const r = validar(qs);
  assert.ok(temErro(r, 'enunciado ausente ou curto demais'));
  assert.ok(!r.avisos.some(a => a.includes('não fala em "placa"')));
});
