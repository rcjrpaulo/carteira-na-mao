import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBank, validateGuides } from '../scripts/lib/validation.mjs';
import { normalize } from '../scripts/lib/question-validation.mjs';

const MODULES = [{ id: 'sample', prefix: 'smp', name: 'Teste', topics: [{ id: 'topic-one', name: 'Tema um' }] }];
const EXAM = { questionCount: 4, passingScore: 3, optionCount: 4, distribution: { sample: 4 } };
const SIGNS = new Set(['R-1']);

function question(i, extra = {}) {
  return {
    id: `smp-${String(i).padStart(3, '0')}`,
    module: 'sample',
    topic: 'topic-one',
    statement: `Qual é a resposta certa da questão número ${i}?`,
    options: [`Opção primeira ${i}.`, `Opção segunda ${i}.`, `Opção terceira ${i}.`, `Opção quarta ${i}.`],
    correctOption: i % 4,
    explanation: 'Uma explicação comprida o bastante para passar no validador, com o motivo da resposta.',
    legalBasis: 'CTB, art. 1º',
    sign: null,
    difficulty: 1,
    ...extra,
  };
}
function validate(questions, options = {}) {
  return validateBank({
    banks: [{ file: 'sample.json', questions }],
    modules: options.modules || MODULES,
    exam: options.exam || EXAM,
    signCodes: SIGNS,
  });
}
const base = () => Array.from({ length: 12 }, (_, i) => question(i + 1));
const hasError = (r, snippet) => r.errors.some(e => e.includes(snippet));

test('a valid bank passes without errors', () => {
  const r = validate(base());
  assert.deepEqual(r.errors, []);
  assert.equal(r.summary.total, 12);
  assert.deepEqual(r.summary.positions, [3, 3, 3, 3]);
});

test('detects a repeated id and an id outside the format', () => {
  const qs = base();
  qs[1].id = qs[0].id;
  assert.ok(hasError(validate(qs), 'repeated id'));
  const qs2 = base();
  qs2[0].id = 'xyz-001';
  assert.ok(hasError(validate(qs2), 'id must have the format "smp-000"'));
});

test('detects an invalid index of the correct option', () => {
  for (const bad of [4, -1, 1.5, '1', null]) {
    const qs = base();
    qs[0].correctOption = bad;
    assert.ok(hasError(validate(qs), '"correctOption" must be an integer index'), `correctOption = ${bad}`);
  }
});

test('detects the wrong number of options, an empty option and a duplicate one', () => {
  const a = base();
  a[0].options = ['Um.', 'Dois.', 'Três.'];
  assert.ok(hasError(validate(a), 'exactly 4 options'));
  const b = base();
  b[0].options[2] = '  ';
  assert.ok(hasError(validate(b), 'option 2 is empty'));
  const c = base();
  c[0].options[3] = 'OPÇÃO primeira 1';
  assert.ok(hasError(validate(c), 'options 0 and 3 are equal'), 'compares without accents, case and punctuation');
});

test('forbids options that depend on the order of the others', () => {
  for (const text of [
    'Todas as alternativas anteriores.',
    'Nenhuma das anteriores.',
    'As alternativas A e B estão corretas.',
    'Todas as respostas acima.',
  ]) {
    const qs = base();
    qs[0].options[3] = text;
    assert.ok(hasError(validate(qs), 'depends on the order'), text);
  }
});

test('requires explanation, legal basis, existing topic, difficulty and known fields', () => {
  const expectError = (field, value, snippet) => {
    const qs = base();
    qs[0][field] = value;
    assert.ok(hasError(validate(qs), snippet), `${field} -> ${snippet}`);
  };
  expectError('explanation', 'curta', 'explanation missing');
  expectError('explanation', undefined, 'explanation missing');
  expectError('legalBasis', '', 'legal basis missing');
  expectError('legalBasis', 'porque sim', 'must cite CTB');
  expectError('topic', 'does-not-exist', 'does not exist in the module');
  expectError('difficulty', 4, '"difficulty" must be 1, 2 or 3');
  expectError('module', 'other', 'field "module" must be "sample"');
  expectError('statement', 'Curto?', 'statement missing or too short');
  expectError('statement', 'Enunciado sem pontuação no fim', 'must end with');
  const extra = base();
  extra[0].comment = 'x';
  assert.ok(hasError(validate(extra), 'unknown field "comment"'));
  const missing = base();
  delete missing[0].sign;
  assert.ok(hasError(validate(missing), 'missing field "sign"'));
});

test('checks the sign: missing code and a statement that mentions a sign without having one', () => {
  const a = base();
  a[0].sign = 'R-999';
  assert.ok(hasError(validate(a), 'does not exist in the signs catalog'));
  const b = base();
  b[0].statement = 'O que a placa abaixo determina ao condutor?';
  assert.ok(hasError(validate(b), 'the "sign" field is empty'));
  const c = base();
  c[0].sign = 'R-1';
  c[0].statement = 'O que a placa abaixo determina ao condutor?';
  assert.deepEqual(validate(c).errors, []);
});

test('detects a repeated statement', () => {
  const qs = base();
  qs[5].statement = qs[0].statement.toUpperCase();
  assert.ok(hasError(validate(qs), 'statement equal to that of smp-001'));
});

test('rejects a biased distribution of the correct position', () => {
  const qs = base().map(q => ({ ...q, correctOption: 0 }));
  const r = validate(qs);
  assert.ok(hasError(r, 'falls at position 0 in 100%'));
  assert.ok(hasError(r, 'falls at position 1 in 0%'));
  const few = base()
    .slice(0, 5)
    .map(q => ({ ...q, correctOption: 0 }));
  assert.ok(!hasError(validate(few), 'falls at position'), 'with fewer than 12 questions the rule does not apply');
});

test('warns when the correct option is almost always the longest', () => {
  const qs = base().map(q => {
    const options = q.options.slice();
    options[q.correctOption] += ' Esta alternativa é propositalmente muito mais longa do que as outras.';
    return { ...q, options };
  });
  const r = validate(qs);
  assert.deepEqual(r.errors, []);
  assert.ok(r.warnings.some(a => a.includes('the correct option is the longest')));
});

test('checks that the bank covers the distribution of the mock exam', () => {
  const r = validate(base().slice(0, 3));
  assert.ok(hasError(r, 'the mock exam needs 4'));
  const sum = validate(base(), { exam: { ...EXAM, questionCount: 5 } });
  assert.ok(hasError(sum, 'the distribution adds up to 4'));
});

test('a file without a matching module is an error', () => {
  const r = validateBank({
    banks: [{ file: 'ghost.json', questions: [] }],
    modules: MODULES,
    exam: EXAM,
    signCodes: SIGNS,
  });
  assert.ok(hasError(r, 'there is no module "ghost"'));
});

test('normalize removes accents, case and punctuation', () => {
  assert.equal(normalize('  Não é INFRAÇÃO!  '), 'nao e infracao');
});

const VALID_GUIDE = `---
title: Um guia
description: Descrição com tamanho razoável para passar na regra de tamanho do validador de guias do site.
summary: Resumo.
updated: 2026-12-30
order: 1
---
Texto com [link](/simulado/).

## Perguntas frequentes
### Pergunta?
Resposta.

## Fontes
- [Fonte](https://www.gov.br/)
`;

test('validateGuides: accepts a correct guide and points out what is missing', () => {
  assert.deepEqual(validateGuides([{ slug: 'um-guia', text: VALID_GUIDE }]).errors, []);
  const withoutFaq = VALID_GUIDE.replace('## Perguntas frequentes', '## Outra coisa');
  assert.ok(
    validateGuides([{ slug: 'um-guia', text: withoutFaq }]).errors.some(e => e.includes('Perguntas frequentes'))
  );
  const withoutDate = VALID_GUIDE.replace('updated: 2026-12-30', 'updated: yesterday');
  assert.ok(validateGuides([{ slug: 'um-guia', text: withoutDate }]).errors.some(e => e.includes('YYYY-MM-DD')));
  const withHtml = VALID_GUIDE.replace('Texto com', '<div>Texto</div> com');
  assert.ok(validateGuides([{ slug: 'um-guia', text: withHtml }]).errors.some(e => e.includes('HTML')));
  assert.ok(validateGuides([{ slug: 'Um Guia', text: VALID_GUIDE }]).errors.some(e => e.includes('file name')));
});

test('validateGuides: an internal link needs to point to an existing page', () => {
  const routes = new Set(['/simulado/']);
  assert.deepEqual(validateGuides([{ slug: 'um-guia', text: VALID_GUIDE }], routes).errors, []);
  const broken = VALID_GUIDE.replace('(/simulado/)', '(/nao-existe/)');
  assert.ok(validateGuides([{ slug: 'um-guia', text: broken }], routes).errors.some(e => e.includes('/nao-existe/')));
});

test('module configuration: prefix, topics and distribution need to match', () => {
  const broken = [
    { id: 'sample', name: 'Teste' },
    { id: 'extra', prefix: 'ext', name: 'Extra', topics: [{ id: 'a' }] },
  ];
  const r = validate(base(), { modules: broken, exam: { ...EXAM, distribution: { sample: 3, ghost: 1 } } });
  assert.ok(hasError(r, 'module "sample" needs a prefix with 3 letters'));
  assert.ok(hasError(r, 'module "sample" without topics'));
  assert.ok(hasError(r, 'module "extra" missing from the distribution'));
  assert.ok(hasError(r, 'unknown module in the distribution: "ghost"'));
});

test('a file that is not a list and an item that is not a question are reported without crashing the validator', () => {
  assert.ok(hasError(validate({ id: 'x' }), 'must be a list of questions'));
  const list = [null, 'texto', [], question(4, { options: 'A, B' }), ...base().slice(4)];
  const r = validate(list);
  assert.ok(hasError(r, 'sample.json [position 0]: the question must be an object'));
  assert.ok(hasError(r, 'sample.json [position 2]: the question must be an object'));
  assert.ok(hasError(r, 'sample.json [smp-004]: must have exactly 4 options'));
});

test('extra space is an error; a sign not mentioned in the statement is only a warning', () => {
  const a = base();
  a[0].statement = ` ${a[0].statement}`;
  a[1].options[2] += ' ';
  a[2].sign = 'R-1';
  const r = validate(a);
  assert.ok(hasError(r, 'statement with extra space'));
  assert.ok(hasError(r, 'option 2 has extra space'));
  assert.equal(r.errors.length, 2);
  assert.ok(r.warnings.some(x => x.includes('does not mention "placa"')));
});

test('validateGuides: incomplete header, non-numeric order and missing sources', () => {
  const errors = text => validateGuides([{ slug: 'um-guia', text }]).errors.join('\n');
  assert.match(errors(VALID_GUIDE.replace('summary: Resumo.\n', '')), /missing "summary" in the front matter/);
  assert.match(errors(VALID_GUIDE.replace('order: 1', 'order: first')), /"order" must be a number/);
  assert.match(errors(VALID_GUIDE.replace('## Fontes', '## Links')), /missing the section "## Fontes"/);
});

test('a question with a sign and without a text statement reports the statement, without crashing the validator', () => {
  const qs = base();
  qs[0] = question(1, { statement: 5, sign: 'R-1' });
  const r = validate(qs);
  assert.ok(hasError(r, 'statement missing or too short'));
  assert.ok(!r.warnings.some(a => a.includes('does not mention "placa"')));
});
