import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as nucleo from '../src/js/nucleo.mjs';
import * as dadosExternos from '../src/js/dados-externos.mjs';

const n = { ...nucleo, ...dadosExternos };

const MODULOS = ['a', 'b', 'c'];
function banco(porModulo = 10) {
  return MODULOS.flatMap(m =>
    Array.from({ length: porModulo }, (_, i) => ({
      id: `${m.repeat(3)}-${String(i + 1).padStart(3, '0')}`,
      modulo: m,
      alternativas: ['w', 'x', 'y', 'z'],
      correta: i % 4,
    }))
  );
}
const PROVA = { questoes: 30, acertos: 20, minutos: 60, alternativas: 4 };

test('hashTexto é determinístico e distingue textos', () => {
  assert.equal(n.hashTexto('abc'), n.hashTexto('abc'));
  assert.notEqual(n.hashTexto('abc'), n.hashTexto('abd'));
  assert.ok(Number.isInteger(n.hashTexto('x')) && n.hashTexto('x') >= 0);
});

test('criarRng com a mesma semente repete a sequência e fica em [0, 1)', () => {
  const a = n.criarRng('semente');
  const b = n.criarRng('semente');
  const c = n.criarRng('outra');
  const sa = Array.from({ length: 50 }, a);
  const sb = Array.from({ length: 50 }, b);
  const sc = Array.from({ length: 50 }, c);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  assert.ok(sa.every(x => x >= 0 && x < 1));
});

test('embaralhar devolve uma permutação e não altera a lista original', () => {
  const original = [1, 2, 3, 4, 5, 6, 7, 8];
  const copia = original.slice();
  const saida = n.embaralhar(original, n.criarRng(7));
  assert.deepEqual(original, copia);
  assert.deepEqual(
    saida.slice().sort((x, y) => x - y),
    original
  );
  assert.notDeepEqual(saida, original);
});

test('ordemAlternativas é uma permutação dos índices e muda a posição da correta ao longo de várias questões', () => {
  const q = { alternativas: ['a', 'b', 'c', 'd'], correta: 0 };
  const rng = n.criarRng(1);
  const posicoes = new Set();
  for (let i = 0; i < 60; i++) {
    const ordem = n.ordemAlternativas(q, rng);
    assert.deepEqual(ordem.slice().sort(), [0, 1, 2, 3]);
    posicoes.add(ordem.indexOf(q.correta));
  }
  assert.equal(posicoes.size, 4);
});

test('sortearSimulado respeita a distribuição por módulo e não repete questão', () => {
  const dist = { a: 5, b: 3, c: 2 };
  const s = n.sortearSimulado(banco(), dist, n.criarRng(3));
  assert.equal(s.length, 10);
  assert.equal(new Set(s.map(q => q.id)).size, 10);
  for (const [m, qtd] of Object.entries(dist)) assert.equal(s.filter(q => q.modulo === m).length, qtd);
});

test('sortearSimulado completa com outros módulos quando falta questão em um deles', () => {
  const qs = banco(10).filter(q => q.modulo !== 'c' || q.id <= 'ccc-002');
  const s = n.sortearSimulado(qs, { a: 4, b: 4, c: 6 }, n.criarRng(9));
  assert.equal(s.length, 14);
  assert.equal(new Set(s.map(q => q.id)).size, 14);
  assert.equal(s.filter(q => q.modulo === 'c').length, 2);
});

test('sortearSimulado com sementes diferentes gera provas diferentes', () => {
  const dist = { a: 5, b: 5, c: 5 };
  const s1 = n.sortearSimulado(banco(), dist, n.criarRng(1)).map(q => q.id);
  const s2 = n.sortearSimulado(banco(), dist, n.criarRng(2)).map(q => q.id);
  const s1b = n.sortearSimulado(banco(), dist, n.criarRng(1)).map(q => q.id);
  assert.deepEqual(s1, s1b);
  assert.notDeepEqual(s1, s2);
});

test('corrigir: 20 de 30 aprova, 19 reprova, em branco conta como erro', () => {
  const qs = banco(10);
  const respostas = {};
  qs.slice(0, 20).forEach(q => (respostas[q.id] = q.correta));
  qs.slice(20, 25).forEach(q => (respostas[q.id] = (q.correta + 1) % 4));
  const r = n.corrigir(qs, respostas, 20);
  assert.equal(r.acertos, 20);
  assert.equal(r.total, 30);
  assert.equal(r.emBranco, 5);
  assert.equal(r.aprovado, true);
  assert.equal(r.erradas.length, 10);
  assert.equal(r.certas.length, 20);
  assert.deepEqual(r.porModulo, {
    a: { acertos: 10, total: 10 },
    b: { acertos: 10, total: 10 },
    c: { acertos: 0, total: 10 },
  });
  delete respostas[qs[0].id];
  const r2 = n.corrigir(qs, respostas, 20);
  assert.equal(r2.acertos, 19);
  assert.equal(r2.aprovado, false);
});

test('corrigir usa o índice original da alternativa, não a posição na tela', () => {
  const q = { id: 'aaa-001', modulo: 'a', alternativas: ['w', 'x', 'y', 'z'], correta: 2 };
  const ordem = [3, 2, 0, 1]; // na tela, a correta está na posição 1
  const marcadaNaTela = 1;
  assert.equal(n.corrigir([q], { 'aaa-001': ordem[marcadaNaTela] }, 1).acertos, 1);
  assert.equal(n.corrigir([q], { 'aaa-001': marcadaNaTela }, 1).acertos, 0);
});

test('dataBrasilISO usa o fuso de Brasília', () => {
  assert.equal(n.dataBrasilISO(new Date('2026-12-31T02:30:00Z')), '2026-12-30');
  assert.equal(n.dataBrasilISO(new Date('2026-12-31T03:00:00Z')), '2026-12-31');
});

test('questaoDoDia é a mesma no mesmo dia, independe da ordem do banco e varia entre dias', () => {
  const qs = banco(20);
  const hoje = n.questaoDoDia(qs, '2026-12-30');
  assert.equal(n.questaoDoDia(qs.slice().reverse(), '2026-12-30').id, hoje.id);
  const ids = new Set();
  for (let d = 1; d <= 28; d++) ids.add(n.questaoDoDia(qs, `2027-02-${String(d).padStart(2, '0')}`).id);
  assert.ok(ids.size >= 15, `esperava variedade, veio ${ids.size}`);
  assert.equal(n.questaoDoDia([], '2026-12-30'), null);
});

test('normalizarEstado devolve estado válido para qualquer entrada', () => {
  assert.deepEqual(n.normalizarEstado(null), n.estadoInicial());
  assert.deepEqual(n.normalizarEstado('lixo'), n.estadoInicial());
  assert.deepEqual(n.normalizarEstado({ v: 99, q: { x: 1 } }), n.estadoInicial());
  const ok = n.normalizarEstado({
    v: 1,
    q: { 'aaa-001': { r: 1, a: 1 } },
    erradas: null,
    simulados: 'x',
    placas: { r: 3, a: 2 },
  });
  assert.deepEqual(ok.erradas, {});
  assert.deepEqual(ok.simulados, []);
  assert.deepEqual(ok.placas, { r: 3, a: 2 });
  assert.equal(ok.q['aaa-001'].r, 1);
});

test('registrarResposta: errar coloca na caixa, três acertos seguidos tiram', () => {
  const t0 = 1_800_000_000_000;
  const e = n.estadoInicial();
  const congelado = JSON.stringify(e);
  let e1 = n.registrarResposta(e, 'aaa-001', false, t0);
  assert.equal(JSON.stringify(e), congelado, 'não deve alterar o estado recebido');
  assert.deepEqual(e1.erradas['aaa-001'], { s: 0, d: t0, e: 1 });
  assert.deepEqual(n.erradasDevidas(e1, t0), ['aaa-001']);

  e1 = n.registrarResposta(e1, 'aaa-001', true, t0);
  assert.equal(e1.erradas['aaa-001'].s, 1);
  assert.equal(e1.erradas['aaa-001'].d, t0 + 1 * n.DIA_MS);
  assert.deepEqual(n.erradasDevidas(e1, t0), [], 'depois do primeiro acerto só volta no dia seguinte');
  assert.deepEqual(n.erradasDevidas(e1, t0 + n.DIA_MS), ['aaa-001']);

  e1 = n.registrarResposta(e1, 'aaa-001', true, t0 + n.DIA_MS);
  assert.equal(e1.erradas['aaa-001'].s, 2);
  assert.equal(e1.erradas['aaa-001'].d, t0 + n.DIA_MS + 3 * n.DIA_MS);

  e1 = n.registrarResposta(e1, 'aaa-001', true, t0 + 4 * n.DIA_MS);
  assert.equal(e1.erradas['aaa-001'], undefined, 'no terceiro acerto seguido sai da caixa');
  assert.deepEqual(e1.q['aaa-001'], { r: 4, a: 3, u: t0 + 4 * n.DIA_MS });
});

test('registrarResposta: errar no meio zera a contagem e soma os erros', () => {
  let e = n.registrarResposta(n.estadoInicial(), 'aaa-001', false, 1000);
  e = n.registrarResposta(e, 'aaa-001', true, 2000);
  e = n.registrarResposta(e, 'aaa-001', false, 3000);
  assert.deepEqual(e.erradas['aaa-001'], { s: 0, d: 3000, e: 2 });
});

test('registrarResposta: acertar questão que não está na caixa não cria entrada', () => {
  const e = n.registrarResposta(n.estadoInicial(), 'aaa-001', true, 1000);
  assert.deepEqual(e.erradas, {});
  assert.equal(e.q['aaa-001'].a, 1);
});

test('erradasDevidas ordena da mais antiga para a mais nova; proximaRevisao devolve a menor data', () => {
  let e = n.estadoInicial();
  e = n.registrarResposta(e, 'bbb-001', false, 5000);
  e = n.registrarResposta(e, 'aaa-001', false, 3000);
  e = n.registrarResposta(e, 'ccc-001', false, 9000);
  assert.deepEqual(n.erradasDevidas(e, 6000), ['aaa-001', 'bbb-001']);
  assert.equal(n.proximaRevisao(e), 3000);
  assert.equal(n.proximaRevisao(n.estadoInicial()), null);
});

test('registrarSimulado guarda o resultado e limita o histórico', () => {
  let e = n.estadoInicial();
  const r = { acertos: 22, total: 30, aprovado: true, porModulo: { a: { acertos: 22, total: 30 } } };
  for (let i = 0; i < n.MAX_HISTORICO + 5; i++) e = n.registrarSimulado(e, { ...r, acertos: i % 31 }, 100 + i, i);
  assert.equal(e.simulados.length, n.MAX_HISTORICO);
  assert.equal(e.simulados.at(-1).t, n.MAX_HISTORICO + 4);
  assert.equal(e.simulados.at(-1).seg, 100 + n.MAX_HISTORICO + 4);
});

test('desempenhoPorModulo soma respostas e ignora ids que saíram do banco', () => {
  let e = n.estadoInicial();
  e = n.registrarResposta(e, 'aaa-001', true, 1);
  e = n.registrarResposta(e, 'aaa-001', false, 2);
  e = n.registrarResposta(e, 'aaa-002', true, 3);
  e = n.registrarResposta(e, 'zzz-999', true, 4);
  const d = n.desempenhoPorModulo(e, banco());
  assert.deepEqual(d, { a: { respondidas: 3, acertos: 2, vistas: 2 } });
});

function estadoComSimulados(notas) {
  let e = n.estadoInicial();
  notas.forEach(
    (acertos, i) => (e = n.registrarSimulado(e, { acertos, total: 30, aprovado: acertos >= 20, porModulo: {} }, 600, i))
  );
  return e;
}

test('prontidao: sem dados com menos de 3 simulados completos', () => {
  const p = n.prontidao(estadoComSimulados([30, 30]), banco(), PROVA);
  assert.equal(p.nivel, 'sem-dados');
  assert.equal(p.faltam, 1);
  const parcial = n.registrarSimulado(
    estadoComSimulados([30, 30]),
    { acertos: 10, total: 10, aprovado: true, porModulo: {} },
    1,
    9
  );
  assert.equal(n.prontidao(parcial, banco(), PROVA).nivel, 'sem-dados', 'simulado incompleto não conta');
});

test('prontidao: verde só com folga nos 3 últimos e sem assunto fraco', () => {
  assert.equal(n.prontidao(estadoComSimulados([10, 24, 25, 26]), banco(), PROVA).nivel, 'verde');
  assert.equal(n.prontidao(estadoComSimulados([24, 25, 23]), banco(), PROVA).nivel, 'amarelo');
  let fraco = estadoComSimulados([24, 25, 26]);
  for (let i = 0; i < 10; i++) fraco = n.registrarResposta(fraco, 'aaa-001', i < 5, i);
  const p = n.prontidao(fraco, banco(), PROVA);
  assert.equal(p.nivel, 'amarelo');
  assert.equal(p.fracos[0].modulo, 'a');
});

test('prontidao: amarelo com média no mínimo, vermelho abaixo', () => {
  assert.equal(n.prontidao(estadoComSimulados([20, 20, 20]), banco(), PROVA).nivel, 'amarelo');
  assert.equal(n.prontidao(estadoComSimulados([19, 20, 20]), banco(), PROVA).nivel, 'vermelho');
  assert.equal(
    n.prontidao(estadoComSimulados([30, 30, 30, 10, 12, 15]), banco(), PROVA).nivel,
    'vermelho',
    'vale só os 3 últimos'
  );
});

test('formatarTempo e percentual', () => {
  assert.equal(n.formatarTempo(0), '0:00');
  assert.equal(n.formatarTempo(125), '2:05');
  assert.equal(n.formatarTempo(3600), '1:00:00');
  assert.equal(n.formatarTempo(3725), '1:02:05');
  assert.equal(n.formatarTempo(-5), '0:00');
  assert.equal(n.percentual(1, 3), 33);
  assert.equal(n.percentual(0, 0), 0);
});

const PLACAS = [
  { codigo: 'R-1', nome: 'Parada obrigatória', tipo: 'regulamentacao' },
  { codigo: 'R-2', nome: 'Dê a preferência', tipo: 'regulamentacao' },
  { codigo: 'R-3', nome: 'Sentido proibido', tipo: 'regulamentacao' },
  { codigo: 'R-4a', nome: 'Proibido virar à esquerda', tipo: 'regulamentacao' },
  { codigo: 'A-1a', nome: 'Curva acentuada à esquerda', tipo: 'advertencia' },
  { codigo: 'A-18', nome: 'Saliência ou lombada', tipo: 'advertencia' },
  { codigo: 'IND-x', nome: 'Exemplo', tipo: 'indicacao', exemplo: true },
];

test('opcoesQuizPlaca: 4 opções distintas, com a placa certa, preferindo o mesmo tipo', () => {
  const rng = n.criarRng(5);
  for (const placa of PLACAS.slice(0, 6)) {
    const ops = n.opcoesQuizPlaca(placa, PLACAS, rng);
    assert.equal(ops.length, 4);
    assert.equal(new Set(ops.map(o => o.nome)).size, 4);
    assert.ok(ops.some(o => o.codigo === placa.codigo));
  }
  const ops = n.opcoesQuizPlaca(PLACAS[0], PLACAS, rng);
  assert.ok(
    ops.every(o => o.tipo === 'regulamentacao'),
    'havendo 3 do mesmo tipo, não mistura'
  );
});

test('sortearPlacasQuiz não inclui exemplos ilustrativos nem repete placa', () => {
  const s = n.sortearPlacasQuiz(PLACAS, 10, n.criarRng(2));
  assert.equal(s.length, 6);
  assert.ok(s.every(p => !p.exemplo));
  assert.equal(new Set(s.map(p => p.codigo)).size, 6);
});

test('ordenarParaTreino põe as nunca vistas na frente e depois as de pior aproveitamento', () => {
  const qs = banco(2).slice(0, 4); // a-001, a-002, b-001, b-002
  let e = n.estadoInicial();
  e = n.registrarResposta(e, 'aaa-001', true, 1); // 100%
  e = n.registrarResposta(e, 'aaa-002', false, 2); // 0%
  const ordem = n.ordenarParaTreino(qs, e, n.criarRng(4)).map(q => q.id);
  assert.deepEqual(ordem.slice(0, 2).sort(), ['bbb-001', 'bbb-002']);
  assert.deepEqual(ordem.slice(2), ['aaa-002', 'aaa-001']);
});

test('questaoDoDia: banco vazio devolve null; id repetido não muda a escolha', () => {
  assert.equal(n.questaoDoDia([], '2026-12-30'), null);
  assert.equal(n.questaoDoDia([{ id: 'aaa-001' }, { id: 'aaa-001' }], '2026-12-30').id, 'aaa-001');
});

test('erradasDevidas desempata pela ordem do id', () => {
  const erradas = { 'ccc-001': { s: 0, d: 5, e: 1 }, 'aaa-001': { s: 0, d: 5, e: 1 }, 'bbb-001': { s: 0, d: 5, e: 1 } };
  assert.deepEqual(n.erradasDevidas({ erradas }, 10), ['aaa-001', 'bbb-001', 'ccc-001']);
});

test('dados guardados com pedaços faltando são completados com valores seguros', () => {
  const e = n.normalizarEstado({
    v: 1,
    simulados: [{ t: 1, acertos: 3, total: 30, porModulo: { a: 'x', b: { acertos: 1, total: 2 } } }],
  });
  assert.deepEqual(e.simulados[0].porModulo, { b: { acertos: 1, total: 2 } });
  const s = n.normalizarSimulado({ ids: ['aaa-001'], limite: 3600, fim: 2000 }, new Map([['aaa-001', 4]]), 1000);
  assert.deepEqual(s.ordens, { 'aaa-001': [0, 1, 2, 3] }, 'sem ordem guardada, usa a do arquivo');
  assert.deepEqual(s.respostas, {});
});
