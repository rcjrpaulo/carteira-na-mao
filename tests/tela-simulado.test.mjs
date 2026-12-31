// Tela do simulado: relógio, navegação, correção, retomada e revisão, na página real (jsdom).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrir, banco, responder, respirar } from './apoio/navegador.mjs';

const AGORA = Date.parse('2026-12-30T15:00:00Z');
const CHAVE = 'cnm:simulado';
const { prova } = banco;

async function abrirSimulado(t, opcoes) {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: AGORA });
  return abrir('/simulado/', opcoes);
}
const comecar = async (t, opcoes) => {
  const tela = await abrirSimulado(t, opcoes);
  tela.$('#comecar-simulado').click();
  return tela;
};
/** Responde tudo; `erradas` diz quantas das últimas questões são respondidas errado. */
function responderTudo(tela, erradas = 0) {
  for (let i = 0; i < prova.questoes; i++) {
    responder(tela, i < prova.questoes - erradas);
    if (i < prova.questoes - 1) tela.$('#proxima').click();
  }
}
const finalizar = tela => {
  tela.$('#finalizar').click();
  tela.$('#confirmar-finalizar').click();
};
const salvoValido = (mudancas = {}) => {
  const questoes = banco.questoes.slice(0, 3);
  return {
    ids: questoes.map(q => q.id),
    ordens: Object.fromEntries(questoes.map(q => [q.id, [3, 2, 1, 0]])),
    respostas: { [questoes[0].id]: questoes[0].correta },
    inicio: AGORA - 60_000,
    fim: AGORA + 600_000,
    limite: 3600,
    atual: 1,
    ...mudancas,
  };
};

test('tela inicial apresenta o formato da prova e carrega o banco uma vez só, do próprio site', async t => {
  const tela = await abrirSimulado(t);
  assert.equal(tela.texto('#app-simulado h2'), 'Pronto para começar?');
  assert.doesNotMatch(tela.texto('#app-simulado'), /null|undefined|false/);
  assert.ok(
    tela
      .texto('#app-simulado')
      .includes(`${prova.questoes} questões, ${prova.minutos} minutos, ${prova.acertos} acertos para passar`)
  );
  assert.equal(tela.$('#continuar-simulado'), null);
  assert.equal(tela.chamadas.fetch.length, 1);
  assert.match(tela.chamadas.fetch[0], /^\/carteira-na-mao\/dados\/banco\.json\?v=/);
});

test('começar mostra a primeira questão, o relógio cheio e guarda o simulado no navegador', async t => {
  const tela = await comecar(t);
  assert.equal(tela.texto('.relogio'), '1:00:00');
  assert.equal(tela.texto('.barra-prova > span'), `Questão 1 de ${prova.questoes} · 0 respondidas`);
  assert.equal(
    tela.texto('.questao-meta'),
    `Questão 1 de ${prova.questoes}`,
    'sem assunto nem dificuldade, como na prova'
  );
  assert.equal(tela.$$('.mapa button').length, prova.questoes);
  assert.equal(tela.$('#anterior').disabled, true);
  const salvo = tela.guardado(CHAVE);
  assert.equal(salvo.ids.length, prova.questoes);
  assert.equal(salvo.fim, AGORA + prova.minutos * 60_000);
});

test('tempo em dobro dá o dobro de minutos', async t => {
  const tela = await abrirSimulado(t);
  tela.$('#tempo-dobro').checked = true;
  tela.$('#comecar-simulado').click();
  assert.equal(tela.texto('.relogio'), '2:00:00');
  assert.equal(tela.guardado(CHAVE).limite, prova.minutos * 120);
});

test('navegar entre questões mantém a resposta marcada, o mapa e o foco no enunciado', async t => {
  const tela = await comecar(t);
  const q = responder(tela, true);
  assert.equal(tela.guardado(CHAVE).respostas[q.id], q.correta);
  assert.ok(tela.texto('.barra-prova > span').endsWith('1 respondidas'));
  assert.equal(tela.$('.mapa button').getAttribute('aria-label'), 'Questão 1, respondida');
  tela.$('#proxima').click();
  assert.equal(tela.$$('.mapa button')[1].getAttribute('aria-current'), 'true');
  assert.equal(tela.$$('.mapa button')[0].getAttribute('aria-current'), null);
  assert.equal(tela.document.activeElement, tela.$('.enunciado'));
  tela.$('#anterior').click();
  assert.equal(tela.$('.questao').dataset.id, q.id);
  assert.equal(tela.$('.questao input:checked').value, String(q.correta));
  tela.$$('.mapa button')[prova.questoes - 1].click();
  assert.equal(tela.texto('.questao-meta'), `Questão ${prova.questoes} de ${prova.questoes}`);
  assert.equal(tela.texto('#proxima'), 'Finalizar simulado');
});

test('finalizar pede confirmação, conta as em branco e deixa voltar', async t => {
  const tela = await comecar(t);
  tela.$('#finalizar').click();
  assert.ok(tela.texto('#confirmar-fim').includes(`Você deixou ${prova.questoes} questões em branco`));
  tela.botao('Voltar para as questões').click();
  assert.equal(tela.$('#confirmar-fim').hidden, true);
  assert.equal(tela.$('#resultado'), null, 'voltar não encerra');
  for (let i = 1; i < prova.questoes; i++) {
    responder(tela, true);
    tela.$('#proxima').click();
  }
  tela.$('#proxima').click();
  assert.ok(tela.texto('#confirmar-fim').includes('Você deixou 1 questão em branco'));
  responder(tela, true);
  tela.$('#proxima').click();
  assert.ok(tela.texto('#confirmar-fim').includes('Você respondeu todas as questões.'));
});

test('gabaritar aprova, registra no histórico e apaga o simulado em andamento', async t => {
  const tela = await comecar(t);
  responderTudo(tela);
  t.mock.timers.setTime(AGORA + 125_000);
  finalizar(tela);
  assert.equal(tela.$('#resultado').dataset.aprovado, 'sim');
  assert.equal(tela.texto('#resultado-selo'), 'Aprovado');
  assert.equal(tela.texto('#resultado-acertos'), String(prova.questoes));
  assert.ok(tela.texto('#resultado').includes('Tempo usado: 2:05. Em branco: 0.'));
  assert.equal(tela.botao('Treinar minhas erradas'), undefined);
  assert.equal(tela.$$('#revisao-lista .questao').length, prova.questoes);
  tela.$('#filtro-erradas').click();
  assert.equal(tela.texto('#revisao-lista'), 'Nenhuma questão errada. Parabéns.');
  assert.equal(tela.guardado(CHAVE), null);
  const estado = tela.guardado('cnm:v1');
  assert.deepEqual(
    { acertos: estado.simulados[0].acertos, aprovado: estado.simulados[0].aprovado, seg: estado.simulados[0].seg },
    { acertos: prova.questoes, aprovado: true, seg: 125 }
  );
  assert.equal(Object.keys(estado.q).length, prova.questoes);
  tela.$('#novo-simulado').click();
  assert.equal(tela.texto('#app-simulado h2'), 'Pronto para começar?');
});

test('um acerto abaixo do mínimo reprova; o filtro mostra só as erradas, com a resposta dada', async t => {
  const tela = await comecar(t);
  const erros = prova.questoes - prova.acertos + 1;
  responderTudo(tela, erros);
  finalizar(tela);
  assert.equal(tela.texto('#resultado-selo'), 'Reprovado');
  assert.equal(tela.texto('#resultado-acertos'), String(prova.acertos - 1));
  tela.$('#filtro-erradas').click();
  assert.equal(tela.$('#filtro-erradas').getAttribute('aria-pressed'), 'true');
  const revisao = tela.$$('#revisao-lista .questao');
  assert.equal(revisao.length, erros);
  for (const cartao of revisao)
    assert.ok(
      cartao.querySelector('.alt-errada').textContent.includes('Sua resposta') && cartao.querySelector('.alt-certa')
    );
  tela.botao(`Todas (${prova.questoes})`).click();
  assert.equal(tela.$$('#revisao-lista .questao').length, prova.questoes);
  assert.equal(Object.keys(tela.guardado('cnm:v1').erradas).length, erros, 'as erradas vão para a revisão espaçada');
  assert.ok(tela.botao('Treinar minhas erradas').href.endsWith('/minhas-erradas/'));
});

test('quando o tempo acaba, o simulado encerra sozinho com o que foi respondido', async t => {
  const tela = await comecar(t);
  responder(tela, true);
  t.mock.timers.setTime(AGORA + prova.minutos * 60_000 - 301_000);
  t.mock.timers.tick(1000);
  assert.equal(tela.texto('.relogio'), '5:00');
  assert.ok(tela.$('.relogio').classList.contains('acabando'));
  t.mock.timers.setTime(AGORA + prova.minutos * 60_000);
  t.mock.timers.tick(1000);
  assert.ok(tela.texto('#resultado').includes('O tempo acabou.'));
  assert.ok(tela.texto('#resultado').includes(`Em branco: ${prova.questoes - 1}.`));
  assert.ok(tela.texto('#revisao-lista').includes('Você deixou em branco.'));
  assert.equal(tela.guardado('cnm:v1').simulados[0].seg, prova.minutos * 60, 'o tempo usado nunca passa do limite');
});

test('simulado em andamento pode ser retomado de onde parou', async t => {
  const tela = await abrirSimulado(t, { guardado: { [CHAVE]: salvoValido() } });
  assert.ok(tela.texto('#app-simulado').includes('1 de 3 questões respondidas. Restam 10:00.'));
  assert.ok(tela.texto('#app-simulado').includes('Ou comece um novo'));
  tela.$('#continuar-simulado').click();
  assert.equal(tela.texto('.questao-meta'), 'Questão 2 de 3');
  assert.deepEqual(
    tela.$$('.alt').map(a => a.dataset.original),
    ['3', '2', '1', '0'],
    'a ordem das alternativas é a mesma de antes'
  );
});

test('descartar apaga o simulado em andamento', async t => {
  const tela = await abrirSimulado(t, { guardado: { [CHAVE]: salvoValido() } });
  tela.botao('Descartar e começar outro').click();
  assert.equal(tela.guardado(CHAVE), null);
  assert.equal(tela.$('#continuar-simulado'), null);
});

test('simulado guardado adulterado é descartado, sem levar HTML para a tela', async () => {
  for (const ruim of [
    salvoValido({ ids: ['<img src=x onerror=alert(1)>'] }),
    salvoValido({ fim: AGORA - 1 }),
    salvoValido({ ids: ['sin-999'] }),
  ]) {
    const tela = await abrir('/simulado/', { guardado: { [CHAVE]: ruim } });
    assert.equal(tela.$('#continuar-simulado'), null);
    assert.equal(tela.$('#app-simulado img'), null);
    assert.equal(tela.window.localStorage.getItem(CHAVE), null);
  }
});

test('módulo fora da lista aparece pelo id na tabela do resultado', async t => {
  const tela = await comecar(t, { dados: { ...banco, modulos: banco.modulos.slice(1) } });
  finalizar(tela);
  assert.equal(tela.texto('#resultado tbody td').length > 0, true);
  assert.ok(tela.$$('#resultado tbody tr').some(tr => tr.firstChild.textContent === banco.modulos[0].id));
});

test('sem armazenamento (cookies bloqueados) o simulado funciona do começo ao fim', async t => {
  const tela = await comecar(t, { semArmazenamento: true });
  responder(tela, true);
  finalizar(tela);
  assert.equal(tela.texto('#resultado-acertos'), '1');
});

test('falha de rede ou resposta de erro mostra aviso em vez da tela vazia', async t => {
  const registro = t.mock.method(console, 'error', () => {});
  for (const fetch of [
    async () => ({ ok: false, status: 503 }),
    async () => {
      throw new TypeError('sem rede');
    },
  ]) {
    const tela = await abrir('/simulado/', { fetch });
    await respirar();
    assert.ok(tela.texto('#app-simulado').startsWith('Não foi possível carregar as questões.'));
  }
  assert.match(registro.mock.calls[0].arguments[0].message, /503/);
});
