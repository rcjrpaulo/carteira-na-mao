// Telas de estudo na página real (jsdom): treino, minhas erradas, questão do dia, página da
// questão, quiz de placas, progresso, impressão e "continue de onde parou".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrir, banco, conteudo, htmlDe, responder, BASE } from './apoio/navegador.mjs';
import { DIA_MS, estadoInicial, questaoDoDia } from '../src/js/nucleo.mjs';

const AGORA = Date.parse('2026-12-30T15:00:00Z');
const XSS = '<img src=x onerror=alert(1)>';
const q0 = banco.questoes[0];
const q1 = banco.questoes[1];
const { prova } = banco;
const estado = (mudancas = {}) => ({ ...estadoInicial(), ...mudancas });
const relogio = t => t.mock.timers.enable({ apis: ['Date'], now: AGORA });
const confirmar = tela => tela.$('[data-acao="confirmar"]').click();
const proxima = tela => tela.$('[data-acao="proxima"]').click();
const simulado = (acertos, mudancas = {}) => ({
  t: AGORA - DIA_MS,
  acertos,
  total: prova.questoes,
  aprovado: acertos >= prova.acertos,
  seg: 1800,
  porModulo: {},
  ...mudancas,
});

// ------------------------------------------------------------------ treino
test('treino: lista os assuntos com o total e quantas a pessoa já viu', async () => {
  const tela = await abrir('/treino/', { guardado: { 'cnm:v1': estado({ q: { [q0.id]: { r: 1, a: 1, u: 1 } } }) } });
  assert.equal(tela.$$('.cartao').length >= banco.modulos.length + 1, true);
  const cartao = tela.$(`[data-modulo="${q0.modulo}"]`);
  assert.ok(
    cartao.textContent.includes(`${banco.questoes.filter(q => q.modulo === q0.modulo).length} questões · você já viu 1`)
  );
});

test('treino: rodada de 10 questões corrige na hora, guarda e resume as erradas', async () => {
  const tela = await abrir('/treino/');
  tela.$('#app-treino [data-modulo=""]').click();
  assert.equal(tela.texto('.sobretitulo'), 'Treino · Todos os assuntos');
  const confirmarBotao = tela.$('[data-acao="confirmar"]');
  assert.equal(confirmarBotao.disabled, true, 'só confirma depois de escolher');
  let errada;
  for (let i = 0; i < 10; i++) {
    const q = responder(tela, i !== 3);
    if (i === 3) errada = q;
    confirmar(tela);
    assert.equal(tela.texto('.veredito'), i === 3 ? 'Você errou.' : 'Você acertou.');
    assert.ok(tela.texto('.gabarito').includes(q.explicacao.replace(/\s+/g, ' ')));
    assert.equal(tela.document.activeElement, tela.$('.veredito'));
    assert.equal(tela.texto('[data-acao="proxima"]'), i === 9 ? 'Ver o resumo' : 'Próxima questão');
    proxima(tela);
  }
  assert.ok(tela.texto('#resumo-treino').includes('9 de 10 acertos (90%)'));
  assert.ok(tela.$(`#resumo-treino a[href="${BASE}/questoes/${errada.id}/"]`));
  assert.ok(tela.botao('Revisar minhas erradas'));
  assert.deepEqual(Object.keys(tela.guardado('cnm:v1').erradas), [errada.id]);
  tela.botao('Mais uma rodada').click();
  assert.ok(tela.texto('.questao-meta').startsWith('Questão 1 de 10'));
});

test('treino: assunto, tema e quantidade pela URL; valor inválido é ignorado', async () => {
  const modulo = banco.modulos.find(m => m.id === q0.modulo);
  const tema = modulo.temas.find(x => x.id === q0.tema);
  const tela = await abrir('/treino/', { busca: `?m=${modulo.id}&t=${tema.id}&n=1` });
  assert.equal(tela.texto('.sobretitulo'), `Treino · ${modulo.nome} · ${tema.nome}`);
  responder(tela, true);
  confirmar(tela);
  proxima(tela);
  assert.ok(tela.texto('#resumo-treino').includes('Nenhum erro nesta rodada.'));
  assert.equal(tela.botao('Revisar minhas erradas'), undefined);

  const todas = await abrir('/treino/', { busca: `?m=${modulo.id}&n=0` });
  assert.ok(
    todas
      .texto('.questao-meta')
      .startsWith(`Questão 1 de ${banco.questoes.filter(q => q.modulo === modulo.id).length} `)
  );
  const padrao = await abrir('/treino/', { busca: `?m=${modulo.id}&t=${encodeURIComponent(XSS)}` });
  assert.ok(padrao.texto('.questao-meta').startsWith('Questão 1 de 10 '));
  const malicioso = await abrir('/treino/', { busca: `?m=${encodeURIComponent(XSS)}` });
  assert.ok(malicioso.$('#treino-quantidade'), 'assunto desconhecido cai na escolha');
  assert.equal(malicioso.$('#app-treino img'), null);
});

test('treino: assunto sem questões avisa em vez de quebrar', async () => {
  const tela = await abrir('/treino/', {
    busca: `?m=${q0.modulo}`,
    dados: { ...banco, questoes: banco.questoes.filter(q => q.modulo !== q0.modulo) },
  });
  assert.equal(tela.texto('#app-treino .aviso'), 'Ainda não há questões para esta escolha.');
});

test('confirmar sem alternativa marcada não registra resposta', async () => {
  const tela = await abrir('/treino/', { busca: `?m=${q0.modulo}` });
  const botao = tela.$('[data-acao="confirmar"]');
  botao.disabled = false; // alguém mexeu na página
  botao.click();
  assert.equal(tela.$('.gabarito').hidden, true);
  assert.equal(tela.guardado('cnm:v1'), null);
});

// ------------------------------------------------------------------ minhas erradas
test('minhas erradas: lista vazia convida a estudar; id que saiu do banco não conta', async () => {
  const tela = await abrir('/minhas-erradas/', {
    guardado: { 'cnm:v1': estado({ erradas: { 'zzz-001': { s: 0, d: 0, e: 1 } } }) },
  });
  assert.equal(tela.texto('#erradas-vazia h2'), 'Sua lista está vazia');
});

test('minhas erradas: três acertos seguidos tiram a questão; errar zera a contagem', async t => {
  relogio(t);
  const tela = await abrir('/minhas-erradas/', {
    guardado: {
      'cnm:v1': estado({ erradas: { [q0.id]: { s: 2, d: AGORA - 2, e: 1 }, [q1.id]: { s: 1, d: AGORA - 1, e: 1 } } }),
    },
  });
  assert.equal(tela.texto('#erradas-total'), '2');
  assert.equal(tela.texto('#revisar-erradas'), 'Revisar 2 questões');
  tela.$('#revisar-erradas').click();
  assert.ok(tela.texto('#app-erradas').includes('Acertos seguidos nesta questão: 2 de 3.'));
  responder(tela, true);
  confirmar(tela);
  assert.ok(tela.texto('#app-erradas').includes('3 acertos seguidos: esta questão saiu da sua lista.'));
  proxima(tela);
  responder(tela, false);
  confirmar(tela);
  assert.ok(tela.texto('#app-erradas').includes('voltou para zero'));
  assert.equal(tela.texto('[data-acao="proxima"]'), 'Concluir revisão');
  proxima(tela);
  assert.ok(tela.texto('#erradas-fim').includes('Você acertou 1 de 2. 1 questão saiu da lista.'));
  tela.botao('Ver minha lista').click();
  assert.equal(tela.texto('#erradas-total'), '1');
  assert.equal(tela.texto('#revisar-erradas'), 'Revisar 1 questão');
});

test('minhas erradas: nada devido mostra quando volta e permite revisar mesmo assim', async t => {
  relogio(t);
  const em = dias => ({ s: 1, d: AGORA + dias * DIA_MS, e: 1 });
  const amanha = await abrir('/minhas-erradas/', {
    guardado: { 'cnm:v1': estado({ erradas: { [q0.id]: em(1), [q1.id]: em(3) } }) },
  });
  assert.equal(amanha.texto('#erradas-devidas'), '0');
  assert.ok(amanha.texto('#erradas-resumo').includes('fica disponível amanhã.'));
  assert.ok(amanha.texto('.lista-questoes').includes('próxima revisão em 3 dias (02/01/2027)'));
  amanha.$('#revisar-mesmo-assim').click();
  responder(amanha, true);
  confirmar(amanha);
  assert.ok(amanha.texto('#app-erradas').includes('Acertos seguidos: 2 de 3. Ela volta em 3 dias'));
  proxima(amanha);
  responder(amanha, true);
  confirmar(amanha);
  proxima(amanha);
  assert.ok(amanha.texto('#erradas-fim').includes('Você acertou 2 de 2. 0 questões saíram da lista.'));
});

test('minhas erradas: questão removida da lista em outra aba durante a revisão não quebra a tela', async t => {
  relogio(t);
  const tela = await abrir('/minhas-erradas/', {
    guardado: { 'cnm:v1': estado({ erradas: { [q0.id]: { s: 0, d: 0, e: 1 } } }) },
  });
  tela.window.localStorage.clear();
  tela.$('#revisar-erradas').click();
  assert.ok(!tela.texto('#app-erradas').includes('Acertos seguidos'));
  assert.equal(tela.$('.questao').dataset.id, q0.id);
});

// ------------------------------------------------------------------ questão do dia
test('questão do dia: segue a data de Brasília, guarda a resposta e não deixa responder de novo', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T01:00:00Z') });
  const esperada = questaoDoDia(banco.questoes, '2026-12-30');
  const tela = await abrir('/questao-do-dia/');
  assert.equal(tela.texto('#qdd-data'), 'Questão de 30/12/2026');
  assert.doesNotMatch(tela.document.querySelector('main').textContent, /null|undefined/);
  assert.equal(tela.$('#qdd-data').dataset.id, esperada.id);
  responder(tela, true);
  confirmar(tela);
  assert.equal(tela.$('[data-acao="proxima"]'), null);
  assert.deepEqual(tela.guardado('cnm:qdd'), { data: '2026-12-30', id: esperada.id, marcada: esperada.correta });

  const volta = await abrir('/questao-do-dia/', {
    guardado: { 'cnm:qdd': { data: '2026-12-30', id: esperada.id, marcada: esperada.correta } },
  });
  assert.ok(volta.texto('#app-qdd').includes('Você já respondeu a questão de hoje.'));
  assert.equal(volta.texto('.veredito'), 'Você acertou.');
  assert.equal(volta.guardado('cnm:v1'), null, 'rever não conta como nova resposta');

  const outroDia = await abrir('/questao-do-dia/', {
    guardado: { 'cnm:qdd': { data: '2026-12-29', id: esperada.id, marcada: 0 } },
  });
  assert.ok(outroDia.$('[data-acao="confirmar"]'));
  const adulterada = await abrir('/questao-do-dia/', {
    guardado: { 'cnm:qdd': { data: '2026-12-30', id: esperada.id, marcada: 9 } },
  });
  assert.ok(adulterada.$('[data-acao="confirmar"]'), 'alternativa que não existe é ignorada');
});

// ------------------------------------------------------------------ página da questão
test('página da questão: vira interativa, com e sem placa', async () => {
  for (const q of [banco.questoes.find(x => x.placa), banco.questoes.find(x => !x.placa)]) {
    const tela = await abrir(`/questoes/${q.id}/`);
    assert.equal(tela.texto('#questao-interativa .questao-meta'), 'Responda antes de ver a explicação');
    assert.equal(tela.$$('#questao-interativa .alt').length, q.alternativas.length);
    assert.equal(Boolean(tela.$('#questao-interativa .questao-placa')), Boolean(q.placa));
    tela.$(`#questao-interativa .alt[data-original="${q.correta}"] input`).click();
    confirmar(tela);
    assert.ok(tela.texto('#questao-interativa .gabarito').includes('Você acertou.'));
    assert.equal(tela.botao(`Página da questão ${q.id}`), undefined, 'não aponta para a própria página');
  }
});

test('página da questão sem os dados embutidos mantém a versão estática', async () => {
  const html = htmlDe(`/questoes/${q0.id}/`).replace('id="dados-questao"', 'id="outro"');
  const tela = await abrir(`/questoes/${q0.id}/`, { html });
  assert.ok(!tela.texto('#questao-interativa').includes('Responda antes de ver a explicação'));
  assert.ok(tela.texto('main').includes('Resposta correta:'));
});

// ------------------------------------------------------------------ quiz de placas
test('quiz de placas: dez rodadas, placar guardado e lista do que rever', async () => {
  const tela = await abrir('/placas/quiz/', { guardado: { 'cnm:v1': estado({ placas: { r: 4, a: 3 } }) } });
  assert.equal(tela.texto('#placas-historico'), 'Seu histórico no quiz: 3 acertos em 4 placas (75%).');
  tela.$('#comecar-quiz').click();
  let errada;
  for (let i = 0; i < 10; i++) {
    const codigo = tela.$('.questao').dataset.codigo;
    const botoes = tela.$$('.quiz-opcoes button');
    assert.equal(botoes.length, 4);
    const certa = botoes.find(b => b.dataset.codigo === codigo);
    const outra = botoes.find(b => b.dataset.codigo !== codigo);
    (i === 0 ? outra : certa).click();
    if (i === 0) {
      errada = banco.placas.find(p => p.codigo === codigo);
      assert.ok(outra.classList.contains('errada'));
    }
    assert.ok(certa.classList.contains('certa'));
    assert.ok(
      botoes.every(b => b.disabled),
      'não dá para responder duas vezes'
    );
    assert.equal(tela.texto('.veredito'), i === 0 ? 'Você errou.' : 'Você acertou.');
    if (i === 1) {
      tela.$('#quiz-proxima').click();
      assert.ok(tela.texto('.questao-meta').endsWith('· 1 acerto'));
    } else tela.$('#quiz-proxima').click();
  }
  assert.equal(tela.texto('#quiz-acertos'), '9');
  assert.ok(tela.$(`#quiz-fim a[href="${BASE}/placas/${errada.slug}/"]`));
  assert.deepEqual(tela.guardado('cnm:v1').placas, { r: 14, a: 12 });
});

test('quiz de placas: acertar tudo dá parabéns e permite jogar de novo', async () => {
  const tela = await abrir('/placas/quiz/');
  assert.equal(tela.$('#placas-historico'), null);
  tela.$('#comecar-quiz').click();
  while (!tela.$('#quiz-fim')) {
    tela.$(`.quiz-opcoes [data-codigo="${tela.$('.questao').dataset.codigo}"]`).click();
    tela.$('#quiz-proxima').click();
  }
  assert.ok(tela.texto('#quiz-fim').includes('Você reconheceu todas.'));
  tela.botao('Jogar de novo').click();
  assert.ok(tela.texto('.questao-meta').startsWith('Placa 1 de 10'));
});

// ------------------------------------------------------------------ progresso
test('progresso: sem respostas mostra o convite, inclusive com armazenamento corrompido', async () => {
  for (const bruto of ['{quebrado', JSON.stringify({ v: 99 }), JSON.stringify(XSS), 'x'.repeat(2_000_001)]) {
    const tela = await abrir('/progresso/', { guardado: { 'cnm:v1': bruto } });
    assert.equal(tela.texto('#progresso-vazio h2'), 'Você ainda não respondeu nenhuma questão');
  }
});

test('progresso: sem simulados suficientes diz quantos faltam', async () => {
  const doModulo = (id, r, a) => ({ [banco.questoes.find(q => q.modulo === id).id]: { r, a, u: 1 } });
  const [m1, m2, m3] = banco.modulos;
  const tela = await abrir('/progresso/', {
    guardado: {
      'cnm:v1': estado({
        q: { ...doModulo(m1.id, 10, 5), ...doModulo(m2.id, 10, 9), ...doModulo(m3.id, 4, 3) },
        simulados: [simulado(20), simulado(10)],
      }),
    },
  });
  assert.equal(tela.$('#prontidao').dataset.nivel, 'sem-dados');
  assert.ok(tela.texto('#prontidao').includes('Faça mais 1 simulado completo '));
  assert.ok(tela.texto('#prontidao').includes(`Assuntos para reforçar: ${m1.nome} (50%)`));
  assert.equal(tela.texto('#n-respostas'), '24');
  const barras = tela.$$('.barras .barra');
  assert.ok(barras[0].classList.contains('fraca'));
  assert.ok(barras[1].classList.contains('boa'));
  assert.equal(barras[2].className, 'barra', 'poucas respostas não marcam assunto como fraco');
  assert.equal(barras[3].getAttribute('aria-label'), `Sem respostas em ${banco.modulos[3].nome}`);
  assert.equal(barras[0].firstChild.style.width, '50%');
  assert.deepEqual(
    tela.$$('#tabela-simulados tbody tr').map(tr => tr.children[2].textContent),
    ['Reprovado', 'Aprovado']
  );
  const nenhum = await abrir('/progresso/', { guardado: { 'cnm:v1': estado({ q: doModulo(m3.id, 1, 1) }) } });
  assert.ok(nenhum.texto('#prontidao').includes('Faça mais 3 simulados completos'));
  assert.equal(nenhum.$('#tabela-simulados'), null);
});

test('progresso: semáforo verde, amarelo e vermelho conforme os três últimos simulados', async () => {
  const casos = [
    [prova.questoes, 'verde', 'Sinal verde'],
    [prova.acertos, 'amarelo', 'Sinal amarelo'],
    [prova.acertos - 5, 'vermelho', 'Sinal vermelho'],
  ];
  for (const [acertos, nivel, titulo] of casos) {
    const tela = await abrir('/progresso/', {
      guardado: { 'cnm:v1': estado({ simulados: [simulado(acertos), simulado(acertos), simulado(acertos)] }) },
    });
    assert.equal(tela.$('#prontidao').dataset.nivel, nivel);
    assert.ok(tela.texto('#prontidao').includes(titulo));
    assert.ok(tela.texto('#prontidao').includes(`${acertos},0 acertos em ${prova.questoes}`));
  }
});

test('progresso: dois assuntos fracos saem separados por vírgula; módulo desconhecido aparece pelo id', async () => {
  const [m1, m2] = banco.modulos;
  const ids = [m1, m2].map(m => banco.questoes.find(q => q.modulo === m.id).id);
  const tela = await abrir('/progresso/', {
    dados: { ...banco, modulos: banco.modulos.slice(1) },
    guardado: { 'cnm:v1': estado({ q: { [ids[0]]: { r: 10, a: 1, u: 1 }, [ids[1]]: { r: 10, a: 2, u: 1 } } }) },
  });
  assert.ok(tela.texto('#prontidao').includes(`Assuntos para reforçar: ${m1.id} (10%), ${m2.nome} (20%)`));
});

test('progresso: link para revisar e apagar os dados só depois de confirmar', async () => {
  const erradas = { [q0.id]: { s: 0, d: 0, e: 1 } };
  const q = { [q0.id]: { r: 1, a: 0, u: 1 } };
  const duas = await abrir('/progresso/', {
    guardado: { 'cnm:v1': estado({ q, erradas: { ...erradas, [q1.id]: { s: 0, d: 0, e: 1 } } }) },
  });
  assert.ok(duas.botao('Revisar 2 erradas'));
  const tela = await abrir('/progresso/', { guardado: { 'cnm:v1': estado({ q, erradas }), 'outro-site': 'fica' } });
  assert.ok(tela.botao('Revisar 1 errada'));
  tela.$('#apagar-dados').click();
  tela.botao('Cancelar').click();
  assert.ok(tela.guardado('cnm:v1'), 'cancelar não apaga');
  tela.$('#apagar-dados').click();
  tela.$('#confirmar-apagar').click();
  assert.equal(tela.guardado('cnm:v1'), null);
  assert.equal(tela.window.localStorage.getItem('outro-site'), 'fica', 'só as chaves do próprio site');
  assert.ok(tela.$('#progresso-vazio'));
});

// ------------------------------------------------------------------ impressão
test('imprimir: o mesmo número gera a mesma prova, com gabarito coerente', async () => {
  const a = await abrir('/simulado-para-imprimir/', { busca: '?n=42' });
  const idsA = a.$$('.q-impressa').map(x => x.dataset.id);
  assert.equal(idsA.length, prova.questoes);
  const primeira = banco.questoes.find(q => q.id === idsA[0]);
  const posicao = a.$$('.q-impressa')[0].querySelectorAll('li');
  const letra = 'ABCD'[[...posicao].findIndex(li => li.textContent === primeira.alternativas[primeira.correta])];
  assert.ok(a.texto('#gabarito-impresso p').startsWith(`1-${letra} `));
  const comPlaca = idsA.filter(id => banco.questoes.find(q => q.id === id).placa).length;
  assert.equal(a.$$('.q-impressa img').length, comPlaca);
  const b = await abrir('/simulado-para-imprimir/', { busca: '?n=42' });
  assert.deepEqual(
    b.$$('.q-impressa').map(x => x.dataset.id),
    idsA
  );
  b.$('#imprimir').click();
  assert.equal(b.chamadas.impressoes, 1);
});

test('imprimir: publicar uma versão nova do site não troca a prova de quem já imprimiu', async () => {
  const provaCom = async versao => {
    const tela = await abrir('/simulado-para-imprimir/', { busca: '?n=1234', dados: { ...banco, versao } });
    return tela.texto('#folha');
  };
  assert.equal(await provaCom('versao-nova'), await provaCom('versao-antiga'));
});

test('imprimir: trocar o número atualiza a folha e a URL; número inválido vira 1', async () => {
  const tela = await abrir('/simulado-para-imprimir/', { busca: '?n=42' });
  tela.$('#numero-simulado').value = '7';
  tela.$('#gerar').click();
  assert.equal(tela.$('#folha').dataset.numero, '7');
  assert.equal(tela.window.location.search, '?n=7');
  tela.$('#numero-simulado').value = '123456';
  tela.$('#gerar').click();
  assert.equal(tela.$('#folha').dataset.numero, '1');
  tela.$('#sortear').click();
  const sorteado = Number(tela.$('#folha').dataset.numero);
  assert.ok(sorteado >= 1 && sorteado <= 9999);
});

test('imprimir: sem número, ou com número malicioso, sorteia um e grava na URL', async () => {
  for (const busca of ['', `?n=${encodeURIComponent(XSS)}`]) {
    const tela = await abrir('/simulado-para-imprimir/', { busca });
    assert.match(tela.window.location.search, /^\?n=\d{1,4}$/);
    assert.equal(tela.window.location.search, `?n=${tela.$('#folha').dataset.numero}`);
  }
});

// ------------------------------------------------------------------ início
test('início: sem nada guardado, "continue de onde parou" fica escondido', async () => {
  const tela = await abrir('/');
  assert.equal(tela.$('#retomar').hidden, true);
  assert.equal(tela.chamadas.fetch.length, 0, 'a página inicial não baixa o banco');
});

test('início: mostra simulado em andamento, erradas para revisar e o último resultado', async t => {
  relogio(t);
  const tela = await abrir('/', {
    guardado: {
      'cnm:simulado': { fim: AGORA + 1000 },
      'cnm:v1': estado({ erradas: { [q0.id]: { s: 0, d: 0, e: 1 } }, simulados: [simulado(25)] }),
    },
  });
  assert.equal(tela.$('#retomar').hidden, false);
  assert.deepEqual(
    tela.$$('#retomar li').map(li => li.textContent),
    [
      'Continuar o simulado em andamento',
      'Revisar 1 questão errada',
      `Último simulado: 25 de ${prova.questoes} (aprovado). Ver meu progresso`,
    ]
  );
  const outro = await abrir('/', {
    guardado: {
      'cnm:simulado': { fim: AGORA - 1 },
      'cnm:v1': estado({
        erradas: { [q0.id]: { s: 0, d: 0, e: 1 }, [q1.id]: { s: 0, d: 0, e: 1 } },
        simulados: [simulado(3)],
      }),
    },
  });
  assert.deepEqual(
    outro.$$('#retomar li').map(li => li.textContent),
    ['Revisar 2 questões erradas', `Último simulado: 3 de ${prova.questoes} (reprovado). Ver meu progresso`]
  );
});

test('início: página sem o bloco de retomada não dá erro', async () => {
  const tela = await abrir('/', {
    html: htmlDe('/').replace('id="retomar"', 'id="x"'),
    guardado: { 'cnm:v1': estado({ simulados: [simulado(3)] }) },
  });
  assert.equal(tela.document.getElementById('x').hidden, true);
  assert.deepEqual(tela.erros, []);
});

test('falha na carga do banco avisa em todas as telas que dependem dele', async t => {
  t.mock.method(console, 'error', () => {});
  for (const [caminho, app] of [
    ['/treino/', 'treino'],
    ['/minhas-erradas/', 'erradas'],
    ['/questao-do-dia/', 'qdd'],
    ['/placas/quiz/', 'placas'],
    ['/progresso/', 'progresso'],
    ['/simulado-para-imprimir/', 'imprimir'],
  ]) {
    const tela = await abrir(caminho, { fetch: async () => ({ ok: false, status: 500 }) });
    assert.ok(tela.texto(`#app-${app}`).startsWith('Não foi possível carregar as questões.'), caminho);
  }
});

test('questão com HTML no texto aparece como texto em todas as telas de questão', async () => {
  const maliciosa = { ...q0, enunciado: XSS, explicacao: XSS, base: XSS, alternativas: [XSS, 'b', 'c', 'd'] };
  const dados = { ...banco, questoes: [maliciosa] };
  const tela = await abrir('/treino/', { dados, busca: `?m=${q0.modulo}` });
  responder(tela, true, dados.questoes);
  confirmar(tela);
  assert.equal(tela.$('#app-treino img[src="x"]'), null);
  assert.ok(tela.texto('#app-treino').includes(XSS));
  assert.ok(conteudo.questoes.includes(q0), 'o banco real não foi alterado');
});
