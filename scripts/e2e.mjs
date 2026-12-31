// npm run e2e: testes de ponta a ponta no navegador (Chrome instalado na máquina, via puppeteer-core).
// Sobe o servidor local sob o basePath, faz um simulado inteiro e confere nota, revisão,
// minhas erradas, treino, questão do dia, quiz de placas, progresso, impressão e responsividade.
// Segurança e privacidade: toda requisição é interceptada e o teste falha se alguma sair da
// origem do site; entradas maliciosas (URL e localStorage) não podem virar HTML; e uma segunda
// versão do site, gerada com AdSense e GA4 de teste, prova que nada do Google é pedido antes do
// consentimento (os endereços do Google são respondidos aqui mesmo, sem sair da máquina).
// Requer "npm run build" antes. Porta: PORTA (padrão 8102).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { criarServidor } from './servir.mjs';
import { carregarConfig, RAIZ } from './lib/conteudo.mjs';
import { caminhoDoChrome } from './lib/chrome.mjs';

const PORTA = Number(process.env.PORTA || 8102);
const config = carregarConfig();
const base = (config.basePath || '').replace(/\/$/, '');
const ORIGEM = `http://localhost:${PORTA}`;
const URL_BASE = `http://localhost:${PORTA}${base}`;
let verificacoes = 0;
const falhas = [];
function confere(condicao, descricao) {
  verificacoes++;
  if (!condicao) {
    falhas.push(descricao);
    console.error(`  FALHOU: ${descricao}`);
  }
}
const igual = (obtido, esperado, descricao) =>
  confere(obtido === esperado, `${descricao} (esperado ${JSON.stringify(esperado)}, veio ${JSON.stringify(obtido)})`);
const etapa = nome => console.log(`- ${nome}`);

const escutar = srv => new Promise((ok, erro) => srv.once('error', erro).listen(PORTA, '127.0.0.1', ok));
const fechar = srv => new Promise(ok => srv.close(ok));
let servidor = criarServidor();
await escutar(servidor);
const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  userDataDir: mkdtempSync(join(tmpdir(), 'cnm-e2e-')),
  args: ['--disable-gpu', '--no-first-run', '--no-default-browser-check'],
});

try {
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 1100, height: 900 });
  const errosConsole = [];
  const respostasRuins = [];
  pagina.on('console', m => m.type() === 'error' && errosConsole.push(`${pagina.url()}: ${m.text()}`));
  pagina.on('pageerror', e => errosConsole.push(`${pagina.url()}: ${e.message}`));
  pagina.on('response', r => r.status() >= 400 && respostasRuins.push(`${r.status()} ${r.url()}`));
  pagina.on('requestfailed', r => respostasRuins.push(`falhou ${r.url()}`));
  // Sem animação de rolagem, para os cliques caírem no lugar certo.
  const MIDIA = [{ name: 'prefers-reduced-motion', value: 'reduce' }];
  await pagina.emulateMediaFeatures(MIDIA);
  // Toda requisição passa por aqui. Fora da origem do site: bloqueia e registra (o teste falha).
  const foraDaOrigem = [];
  const pedidosGoogle = [];
  let simularGoogle = false;
  await pagina.setRequestInterception(true);
  pagina.on('request', r => {
    const url = r.url();
    if (url.startsWith(`${ORIGEM}/`)) return r.continue();
    if (simularGoogle && /^https:\/\/(www\.googletagmanager\.com|pagead2\.googlesyndication\.com)\//.test(url)) {
      pedidosGoogle.push(url);
      return r.respond({
        status: 200,
        contentType: 'text/javascript',
        headers: { 'access-control-allow-origin': '*' },
        body: '/* resposta simulada pelo teste */',
      });
    }
    foraDaOrigem.push(url);
    return r.abort();
  });
  const dialogos = [];
  pagina.on('dialog', async d => {
    dialogos.push(d.message());
    await d.dismiss();
  });
  const ir = caminho => pagina.goto(`${URL_BASE}${caminho}`, { waitUntil: 'networkidle0' });
  const texto = seletor => pagina.$eval(seletor, e => e.textContent.trim());
  const existe = async seletor => (await pagina.$(seletor)) !== null;
  const estado = () => pagina.evaluate(() => JSON.parse(localStorage.getItem('cnm:v1') || 'null'));

  const banco = await (await fetch(`${URL_BASE}/dados/banco.json`)).json();
  const questao = id => banco.questoes.find(q => q.id === id);
  const { prova } = banco;

  // ------------------------------------------------------------ Início
  etapa('Página inicial sob o basePath');
  const resposta = await ir('/');
  igual(resposta.status(), 200, 'início responde 200');
  confere((await texto('h1')).length > 10, 'início tem título');
  igual(await pagina.$eval('html', e => e.lang), 'pt-BR', 'lang da página');
  confere(
    !(await pagina.$eval('#retomar', e => !e.hidden)),
    'sem dados guardados, a caixa "continue de onde parou" fica escondida'
  );
  confere(
    (await pagina.$eval('.rodape', r => r.textContent)).includes('Preferências de privacidade'),
    'rodapé tem o link permanente de preferências de privacidade'
  );
  igual(
    await pagina.$eval(
      'meta[http-equiv="Content-Security-Policy"]',
      m => m.content.includes("script-src 'self';") && !m.content.includes('unsafe') && !m.content.includes('http')
    ),
    true,
    'CSP restritiva na página'
  );
  await pagina.keyboard.press('Tab');
  igual(
    await pagina.evaluate(() => document.activeElement.className),
    'pular',
    'primeiro Tab leva ao link de pular para o conteúdo'
  );
  igual((await pagina.goto(`${URL_BASE}/nao-existe/`)).status(), 404, 'endereço inexistente responde 404');
  confere((await texto('h1')).includes('não encontrada'), 'página 404 própria');
  respostasRuins.length = 0;
  errosConsole.length = 0;

  // ------------------------------------------------------------ Simulado completo
  /** Faz um simulado: acerta `certas`, erra `erradas` e deixa o resto em branco. */
  async function fazerSimulado(certas, erradas) {
    await ir('/simulado/');
    await pagina.waitForSelector('#comecar-simulado');
    await pagina.click('#comecar-simulado');
    await pagina.waitForSelector('.questao[data-id]');
    const marcadas = {};
    const ids = [];
    let embaralhadas = 0;
    for (let i = 0; i < prova.questoes; i++) {
      await pagina.waitForFunction(
        n => document.querySelector('.questao-meta')?.textContent.startsWith(`Questão ${n} de`),
        {},
        i + 1
      );
      const id = await pagina.$eval('.questao', e => e.dataset.id);
      ids.push(id);
      const q = questao(id);
      const ordem = await pagina.$$eval('.questao .alt', ls => ls.map(l => Number(l.dataset.original)));
      if (ordem.join() !== '0,1,2,3') embaralhadas++;
      const textos = await pagina.$$eval('.questao .alt', ls =>
        ls.map(l => l.querySelector('.alt-texto').lastChild.textContent)
      );
      confere(
        ordem.every((orig, pos) => textos[pos] === q.alternativas[orig]),
        `texto das alternativas confere com o índice original (${id})`
      );
      let escolha = null;
      if (i < certas) escolha = q.correta;
      else if (i < certas + erradas) escolha = (q.correta + 1) % prova.alternativas;
      if (escolha !== null) {
        await pagina.click(`.questao .alt[data-original="${escolha}"]`);
        marcadas[id] = escolha;
      }
      if (i < prova.questoes - 1) await pagina.click('#proxima');
    }
    return { ids, marcadas, embaralhadas };
  }

  etapa('Simulado completo: 22 certas, 6 erradas, 2 em branco');
  const s1 = await fazerSimulado(22, 6);
  igual(new Set(s1.ids).size, prova.questoes, 'simulado tem 30 questões diferentes');
  for (const [m, qtd] of Object.entries(prova.distribuicao))
    igual(s1.ids.filter(id => questao(id).modulo === m).length, qtd, `distribuição do módulo ${m}`);
  confere(s1.embaralhadas >= 20, `alternativas embaralhadas na tela (${s1.embaralhadas} de 30 fora da ordem original)`);
  // O teste pode terminar as questões antes do primeiro segundo, com o relógio ainda em 1:00:00.
  const relogio = await texto('.relogio');
  confere(/^(1:00:00|5\d:\d{2})$/.test(relogio), `relógio conta a partir de 60 minutos (veio ${relogio})`);
  confere(/28 respondidas/.test(await texto('.barra-prova')), 'barra mostra 28 respondidas');
  igual((await pagina.$$('.mapa button.respondida')).length, 28, 'mapa marca 28 respondidas');
  await pagina.click('#proxima'); // na última questão, o botão vira "Finalizar simulado"
  await pagina.waitForSelector('#confirmar-fim:not([hidden])');
  confere((await texto('#confirmar-fim')).includes('2 questões em branco'), 'confirmação avisa das 2 em branco');
  await pagina.click('#confirmar-finalizar');
  await pagina.waitForSelector('#resultado');
  igual(await texto('#resultado-acertos'), '22', 'nota do simulado');
  igual(await texto('#resultado-selo'), 'Aprovado', 'resultado aprovado com 22');
  igual(await pagina.$eval('#resultado', e => e.dataset.aprovado), 'sim', 'marcação de aprovado');
  confere((await texto('#resultado')).includes('Em branco: 2'), 'resultado mostra 2 em branco');
  const linhasModulo = await pagina.$$eval('#resultado tbody tr', trs =>
    trs.map(tr => [...tr.children].map(td => td.textContent))
  );
  igual(linhasModulo.length, Object.keys(prova.distribuicao).length, 'tabela de acertos por assunto tem os 6 assuntos');
  igual(
    linhasModulo.reduce((s, l) => s + Number(l[1].split(' de ')[0]), 0),
    22,
    'acertos por assunto somam a nota'
  );

  etapa('Revisão questão a questão');
  const revisao = await pagina.$$eval('#revisao-lista .questao', cs =>
    cs.map(c => ({
      id: c.dataset.id,
      acertou: c.dataset.acertou,
      certa: c.querySelector('.alt-certa')?.dataset.original,
      errada: c.querySelector('.alt-errada')?.dataset.original ?? null,
      gabarito: c.querySelector('.gabarito').hidden ? '' : c.querySelector('.gabarito').textContent,
      travada: [...c.querySelectorAll('input')].every(i => i.disabled),
    }))
  );
  igual(revisao.length, 30, 'revisão lista as 30 questões');
  igual(revisao.filter(r => r.acertou === 'sim').length, 22, 'revisão marca 22 acertos');
  igual(revisao.map(r => r.id).join(), s1.ids.join(), 'revisão segue a ordem da prova');
  for (const r of revisao) {
    const q = questao(r.id);
    const marcada = s1.marcadas[r.id];
    confere(Number(r.certa) === q.correta, `revisão destaca a alternativa correta (${r.id})`);
    confere(
      r.gabarito.includes(q.explicacao) && r.gabarito.includes(`Base legal: ${q.base}`),
      `revisão traz explicação e base legal (${r.id})`
    );
    confere(r.travada, `alternativas travadas na revisão (${r.id})`);
    if (marcada === undefined)
      confere(r.gabarito.includes('Você deixou em branco') && r.errada === null, `em branco indicado (${r.id})`);
    else if (marcada === q.correta)
      confere(r.gabarito.includes('Você acertou') && r.errada === null, `acerto indicado (${r.id})`);
    else
      confere(
        r.gabarito.includes('Você errou') && Number(r.errada) === marcada,
        `erro indicado com a alternativa marcada (${r.id})`
      );
  }
  await pagina.click('#filtro-erradas');
  igual((await pagina.$$('#revisao-lista .questao')).length, 8, 'filtro "só as que errei" mostra 8');
  let e = await estado();
  igual(e.simulados.length, 1, 'simulado guardado no histórico');
  igual(e.simulados[0].acertos, 22, 'histórico guarda a nota');
  igual(Object.keys(e.erradas).length, 8, '8 questões foram para Minhas erradas');
  igual(Object.keys(e.q).length, 30, 'estatística das 30 questões registrada');
  igual(
    await pagina.evaluate(() => localStorage.getItem('cnm:simulado')),
    null,
    'simulado em andamento é limpo ao finalizar'
  );

  etapa('Simulado reprovado: 19 certas');
  await fazerSimulado(19, 11);
  await pagina.click('#proxima');
  await pagina.waitForSelector('#confirmar-fim:not([hidden])');
  confere((await texto('#confirmar-fim')).includes('respondeu todas'), 'confirmação sem questões em branco');
  await pagina.click('#confirmar-finalizar');
  await pagina.waitForSelector('#resultado');
  igual(await texto('#resultado-acertos'), '19', 'nota do segundo simulado');
  igual(await texto('#resultado-selo'), 'Reprovado', 'reprovado com 19 (mínimo é 20)');

  etapa('Simulado em andamento: recarregar, continuar, tempo em dobro e fim do tempo');
  await ir('/simulado/');
  await pagina.click('#tempo-dobro');
  await pagina.click('#comecar-simulado');
  await pagina.waitForSelector('.questao[data-id]');
  confere(
    /^(2:00:00|1:59:5\d)$/.test(await texto('.relogio')),
    `tempo em dobro começa em 120 minutos (veio ${await texto('.relogio')})`
  );
  const primeiraId = await pagina.$eval('.questao', el => el.dataset.id);
  await pagina.click(`.questao .alt[data-original="${questao(primeiraId).correta}"]`);
  await pagina.click('#proxima');
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('#continuar-simulado');
  await pagina.click('#continuar-simulado');
  await pagina.waitForSelector('.questao[data-id]');
  confere(
    /Questão 2 de 30 · 1 respondidas/.test(await texto('.barra-prova')),
    'depois de recarregar, continua na questão 2 com 1 respondida'
  );
  await pagina.click('#anterior');
  igual(
    await pagina.$eval('.questao input:checked', i => Number(i.value)),
    questao(primeiraId).correta,
    'resposta marcada é restaurada'
  );
  await pagina.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('cnm:simulado'));
    s.fim = Date.now() + 2500;
    localStorage.setItem('cnm:simulado', JSON.stringify(s));
  });
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.click('#continuar-simulado');
  await pagina.waitForSelector('#resultado', { timeout: 10000 });
  confere((await texto('#resultado')).includes('O tempo acabou'), 'simulado encerra sozinho quando o tempo acaba');
  igual(await texto('#resultado-acertos'), '1', 'nota do simulado encerrado por tempo');
  e = await estado();
  igual(e.simulados.length, 3, 'três simulados no histórico');

  // ------------------------------------------------------------ Minhas erradas
  etapa('Minhas erradas');
  const totalErradas = Object.keys(e.erradas).length;
  await ir('/minhas-erradas/');
  await pagina.waitForSelector('#erradas-total');
  igual(Number(await texto('#erradas-total')), totalErradas, 'total da lista de erradas');
  // Quem errou em um simulado e acertou a mesma questão no seguinte já tem 1 acerto seguido,
  // com revisão só amanhã: por isso "para revisar agora" pode ser menor que o total.
  const devidasAgora = Object.values(e.erradas).filter(item => item.d <= Date.now()).length;
  igual(Number(await texto('#erradas-devidas')), devidasAgora, 'contagem do que está disponível para revisar agora');
  confere(devidasAgora > 0 && devidasAgora <= totalErradas, 'há erradas para revisar agora');
  await pagina.click('#revisar-erradas');
  await pagina.waitForSelector('.questao[data-id]');
  const idE1 = await pagina.$eval('.questao', el => el.dataset.id);
  confere(await pagina.$eval('[data-acao="confirmar"]', b => b.disabled), 'confirmar fica desativado até escolher');
  await pagina.click(`.questao .alt[data-original="${questao(idE1).correta}"]`);
  await pagina.click('[data-acao="confirmar"]');
  confere((await texto('.veredito')).includes('Você acertou'), 'acerto na revisão');
  confere((await texto('#app-erradas')).includes('Acertos seguidos: 1 de 3'), 'conta 1 de 3 acertos seguidos');
  e = await estado();
  igual(e.erradas[idE1].s, 1, 'acerto seguido gravado');
  confere(e.erradas[idE1].d > Date.now() + 23 * 3600 * 1000, 'próxima revisão fica para o dia seguinte');
  await pagina.click('[data-acao="proxima"]');
  await pagina.waitForFunction(anterior => document.querySelector('.questao')?.dataset.id !== anterior, {}, idE1);
  const idE2 = await pagina.$eval('.questao', el => el.dataset.id);
  await pagina.click(`.questao .alt[data-original="${(questao(idE2).correta + 2) % 4}"]`);
  await pagina.click('[data-acao="confirmar"]');
  confere((await texto('.veredito')).includes('Você errou'), 'erro na revisão');
  confere((await texto('#app-erradas')).includes('voltou para zero'), 'erro zera a contagem');
  // Três acertos seguidos tiram a questão da lista (simulando a passagem dos dias no armazenamento).
  await pagina.evaluate(id => {
    const s = JSON.parse(localStorage.getItem('cnm:v1'));
    s.erradas = { [id]: { s: 2, d: Date.now() - 1000, e: 1 } };
    localStorage.setItem('cnm:v1', JSON.stringify(s));
  }, idE1);
  await ir('/minhas-erradas/');
  await pagina.click('#revisar-erradas');
  await pagina.waitForSelector('.questao[data-id]');
  await pagina.click(`.questao .alt[data-original="${questao(idE1).correta}"]`);
  await pagina.click('[data-acao="confirmar"]');
  confere(
    (await texto('#app-erradas')).includes('saiu da sua lista'),
    'terceiro acerto seguido tira a questão da lista'
  );
  await pagina.click('[data-acao="proxima"]');
  await pagina.waitForSelector('#erradas-fim');
  await ir('/minhas-erradas/');
  confere(await existe('#erradas-vazia'), 'lista vazia mostra orientação');

  // ------------------------------------------------------------ Treino
  etapa('Treino por assunto');
  await ir('/treino/?m=sinalizacao&n=3');
  await pagina.waitForSelector('.questao[data-id]');
  for (let i = 0; i < 3; i++) {
    const id = await pagina.$eval('.questao', el => el.dataset.id);
    igual(questao(id).modulo, 'sinalizacao', 'treino só traz o assunto pedido');
    const q = questao(id);
    await pagina.click(`.questao .alt[data-original="${i === 0 ? (q.correta + 1) % 4 : q.correta}"]`);
    await pagina.click('[data-acao="confirmar"]');
    confere(
      (await texto('.veredito')).includes(i === 0 ? 'Você errou' : 'Você acertou'),
      `correção na hora (questão ${i + 1})`
    );
    confere((await texto('.gabarito')).includes(q.explicacao), 'explicação aparece depois de responder');
    await pagina.click('[data-acao="proxima"]');
    if (i < 2)
      await pagina.waitForFunction(anterior => document.querySelector('.questao')?.dataset.id !== anterior, {}, id);
  }
  await pagina.waitForSelector('#resumo-treino');
  confere((await texto('#resumo-treino')).includes('2 de 3 acertos'), 'resumo do treino');
  await ir('/treino/');
  await pagina.waitForSelector('button.cartao');
  igual((await pagina.$$('button.cartao')).length, banco.modulos.length + 1, 'tela de escolha lista os assuntos');
  await pagina.click('button.cartao[data-modulo="primeiros-socorros"]');
  await pagina.waitForSelector('.questao[data-id]');
  igual(
    questao(await pagina.$eval('.questao', el => el.dataset.id)).modulo,
    'primeiros-socorros',
    'escolha de assunto pela tela'
  );

  // ------------------------------------------------------------ Questão do dia
  etapa('Questão do dia');
  await ir('/questao-do-dia/');
  await pagina.waitForSelector('.questao[data-id]');
  const idDia = await pagina.$eval('.questao', el => el.dataset.id);
  await pagina.click(`.questao .alt[data-original="${questao(idDia).correta}"]`);
  await pagina.click('[data-acao="confirmar"]');
  confere((await texto('.veredito')).includes('Você acertou'), 'questão do dia corrigida');
  await pagina.reload({ waitUntil: 'networkidle0' });
  await pagina.waitForSelector('.questao[data-revelada="sim"]');
  igual(await pagina.$eval('.questao', el => el.dataset.id), idDia, 'mesma questão ao recarregar no mesmo dia');
  confere(
    (await texto('#app-qdd')).includes('já respondeu a questão de hoje'),
    'não deixa responder duas vezes no dia'
  );

  // ------------------------------------------------------------ Página de questão
  etapa('Página de uma questão');
  const qPlaca = banco.questoes.find(q => q.placa);
  await ir(`/questoes/${qPlaca.id}/`);
  await pagina.waitForSelector('#questao-interativa .questao');
  igual(await texto('h1'), qPlaca.enunciado, 'título da página é o enunciado');
  confere(await existe('#questao-interativa img'), 'questão com placa mostra a imagem');
  const largura = await pagina.$eval('#questao-interativa img', i => i.naturalWidth);
  confere(largura > 0, 'imagem da placa carregou');
  await pagina.click(`#questao-interativa .alt[data-original="${qPlaca.correta}"]`);
  await pagina.click('[data-acao="confirmar"]');
  confere((await texto('.veredito')).includes('Você acertou'), 'questão da página corrigida');
  await pagina.setJavaScriptEnabled(false);
  await ir(`/questoes/${qPlaca.id}/`);
  igual((await pagina.$$('.alternativas-estaticas li')).length, 4, 'sem JavaScript, a página mostra as 4 alternativas');
  confere((await texto('.resposta')).includes(qPlaca.explicacao), 'sem JavaScript, a explicação está no HTML');
  await pagina.setJavaScriptEnabled(true);

  // ------------------------------------------------------------ Quiz de placas
  etapa('Quiz de placas');
  await ir('/placas/quiz/');
  await pagina.click('#comecar-quiz');
  for (let i = 0; i < 10; i++) {
    await pagina.waitForFunction(
      n => document.querySelector('.questao-meta')?.textContent.startsWith(`Placa ${n} de`),
      {},
      i + 1
    );
    const codigo = await pagina.$eval('.questao', el => el.dataset.codigo);
    igual((await pagina.$$('.quiz-opcoes button')).length, 4, 'quiz mostra 4 opções');
    const carregou = await pagina
      .waitForFunction(
        () => {
          const img = document.querySelector('.quiz-placa img');
          return img && img.complete && img.naturalWidth > 0;
        },
        { timeout: 5000 }
      )
      .then(
        () => true,
        () => false
      );
    confere(carregou, `imagem da placa ${codigo} carregou`);
    const escolha =
      i === 0
        ? await pagina.$$eval(
            '.quiz-opcoes button',
            (bs, c) => bs.find(b => b.dataset.codigo !== c).dataset.codigo,
            codigo
          )
        : codigo;
    await pagina.click(`.quiz-opcoes button[data-codigo="${escolha}"]`);
    confere(
      (await texto('.veredito')).includes(i === 0 ? 'Você errou' : 'Você acertou'),
      `quiz corrige a placa ${i + 1}`
    );
    await pagina.click('#quiz-proxima');
  }
  await pagina.waitForSelector('#quiz-fim');
  igual(await texto('#quiz-acertos'), '9', 'placar do quiz');
  e = await estado();
  igual(`${e.placas.a}/${e.placas.r}`, '9/10', 'placar do quiz gravado');

  // ------------------------------------------------------------ Placas e tabelas
  etapa('Catálogo de placas');
  await ir('/placas/');
  const imagens = await pagina.$$eval('.grade-placas img', is => is.map(i => i.getAttribute('src')));
  igual(imagens.length, banco.placas.length, 'catálogo mostra todas as placas');
  const quebradas = [];
  for (const src of imagens) {
    const r = await fetch(`http://localhost:${PORTA}${src}`);
    const corpo = await r.text();
    if (!r.ok || !corpo.includes('<svg')) quebradas.push(src);
  }
  igual(quebradas.length, 0, `todas as imagens de placa existem e são SVG (${quebradas.join(', ')})`);
  // Arquivo existir não basta: o navegador precisa conseguir desenhar cada um.
  await pagina.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('.grade-placas img')].map(img => {
        img.loading = 'eager';
        return img.decode().catch(() => {});
      })
    )
  );
  const naoDesenhadas = await pagina.$$eval('.grade-placas img', is =>
    is.filter(i => !(i.complete && i.naturalWidth > 0)).map(i => i.getAttribute('src').split('/').pop())
  );
  igual(naoDesenhadas.length, 0, `o navegador desenha todas as placas do catálogo (${naoDesenhadas.join(', ')})`);

  // ------------------------------------------------------------ Progresso
  etapa('Progresso');
  await ir('/progresso/');
  await pagina.waitForSelector('#prontidao');
  igual(await texto('#n-simulados'), '3', 'progresso conta os simulados');
  igual(
    await pagina.$eval('#prontidao', el => el.dataset.nivel),
    'vermelho',
    'indicador vermelho com média 14 nos 3 últimos (22, 19 e 1)'
  );
  igual((await pagina.$$('#tabela-simulados tbody tr')).length, 3, 'histórico lista os 3 simulados');
  const textoProntidao = await texto('#prontidao');
  confere(
    !textoProntidao.includes('http') && !textoProntidao.includes('[object'),
    'indicador de prontidão sem texto técnico vazado'
  );
  if (textoProntidao.includes('Assuntos para reforçar'))
    confere(
      (await pagina.$$('#prontidao a[href*="/treino/?m="]')).length > 0,
      'assuntos para reforçar viram links de treino'
    );
  igual((await pagina.$$('.barras li')).length, banco.modulos.length, 'uma barra por assunto');
  await ir('/');
  confere(
    await pagina.$eval('#retomar', el => !el.hidden && el.textContent.includes('Último simulado')),
    'início mostra "continue de onde parou"'
  );
  await ir('/progresso/');
  await pagina.click('#apagar-dados');
  await pagina.click('#confirmar-apagar');
  await pagina.waitForSelector('#progresso-vazio');
  igual(
    await pagina.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    0,
    'apagar meus dados limpa o armazenamento'
  );

  // ------------------------------------------------------------ Imprimir
  etapa('Simulado para imprimir');
  const idsImpressos = async n => {
    await ir(`/simulado-para-imprimir/?n=${n}`);
    await pagina.waitForSelector('#folha');
    return pagina.$$eval('.q-impressa', qs =>
      qs.map(q => q.dataset.id + ':' + [...q.querySelectorAll('ol li')].map(li => li.textContent).join('|'))
    );
  };
  const imp7 = await idsImpressos(7);
  igual(imp7.length, 30, 'folha impressa tem 30 questões');
  igual((await pagina.$$('#gabarito-impresso ol li')).length, 30, 'gabarito comentado tem 30 itens');
  const gabaritoOk = await pagina.$$eval('#gabarito-impresso ol li', lis =>
    lis.every(li => li.textContent.includes('Base legal:'))
  );
  confere(gabaritoOk, 'gabarito traz a base legal de cada questão');
  const imp8 = await idsImpressos(8);
  const imp7b = await idsImpressos(7);
  igual(imp7b.join('#'), imp7.join('#'), 'mesmo número gera a mesma prova');
  confere(imp8.join('#') !== imp7.join('#'), 'números diferentes geram provas diferentes');
  // O gabarito impresso bate com o banco: a letra indicada corresponde à alternativa correta.
  const letras = await pagina.$$eval('#gabarito-impresso ol li strong', ss => ss.map(s => s.textContent.trim()));
  const idsFolha = imp7b.map(x => x.split(':')[0]);
  confere(
    letras.every((t, i) => t.slice(3) === questao(idsFolha[i]).alternativas[questao(idsFolha[i]).correta]),
    'gabarito impresso aponta a alternativa correta'
  );
  const alternativasNaFolha = imp7b.map(x => x.slice(x.indexOf(':') + 1).split('|'));
  confere(
    letras.every((t, i) => alternativasNaFolha[i]['ABCD'.indexOf(t[0])] === t.slice(3)),
    'letra do gabarito corresponde à posição impressa'
  );
  await pagina.emulateMediaType('print');
  igual(await pagina.$eval('.topo', el => getComputedStyle(el).display), 'none', 'na impressão o menu some');
  igual(await pagina.$eval('.rodape', el => getComputedStyle(el).display), 'none', 'na impressão o rodapé some');
  igual(
    await pagina.$eval('#imprimir', el => getComputedStyle(el.closest('.nao-imprimir')).display),
    'none',
    'na impressão os botões somem'
  );
  await pagina.emulateMediaType('screen');

  // ------------------------------------------------------------ Entradas maliciosas
  etapa('Entradas maliciosas na URL e no armazenamento');
  const payload = '<img src=x onerror="window.__xss=1">';
  const semInjecao = async descricao => {
    const r = await pagina.evaluate(() => ({
      xss: window.__xss === 1,
      injetados: document.querySelectorAll(
        'img[src="x"], script:not([src]):not([type]), [onerror], [onclick], [onload]'
      ).length,
      poluido: {}.poluido,
    }));
    confere(
      !r.xss && r.injetados === 0 && r.poluido === undefined,
      `${descricao} (xss=${r.xss}, injetados=${r.injetados})`
    );
  };
  await ir(
    `/treino/?m=${encodeURIComponent(payload)}&t=${encodeURIComponent('"><script>window.__xss=1</script>')}&n=${encodeURIComponent('1;alert(1)')}`
  );
  await pagina.waitForSelector('button.cartao');
  await semInjecao('treino com assunto malicioso na URL cai na tela de escolha');
  await ir(`/treino/?m=sinalizacao&t=${encodeURIComponent(payload)}&n=${encodeURIComponent('-5<script>')}`);
  await pagina.waitForSelector('.questao[data-id]');
  await semInjecao('treino ignora tema e quantidade maliciosos');
  confere((await texto('.questao-meta')).includes('de 10'), 'quantidade inválida volta para o padrão de 10 questões');
  await ir(`/simulado-para-imprimir/?n=${encodeURIComponent(payload)}`);
  await pagina.waitForSelector('#folha');
  await semInjecao('simulado para imprimir ignora número malicioso');
  confere(
    /^[1-9]\d{0,3}$/.test(await pagina.$eval('#folha', f => f.dataset.numero)),
    'número do simulado impresso é sempre um inteiro de 1 a 9999'
  );
  confere(/\?n=\d{1,4}$/.test(pagina.url()), 'endereço é corrigido para um número válido');
  await ir(`/questoes/${qPlaca.id}/?x=${encodeURIComponent(payload)}#${encodeURIComponent(payload)}`);
  await semInjecao('página de questão ignora parâmetro e âncora desconhecidos');
  await ir(
    `/?next=${encodeURIComponent('https://evil.example/')}&url=${encodeURIComponent('//evil.example')}&redirect=${encodeURIComponent('javascript:alert(1)')}`
  );
  await new Promise(ok => setTimeout(ok, 300));
  confere(pagina.url().startsWith(`${URL_BASE}/?next=`), 'nenhum parâmetro de URL redireciona a página');
  // Armazenamento adulterado: chaves com HTML, __proto__, tipos errados e JSON quebrado.
  await pagina.evaluate(p => {
    const estado = {
      v: 1,
      q: { [p]: { r: 1, a: 1, u: 1 }, 'sin-001': { r: 2, a: 1, u: Date.now() } },
      erradas: { [p]: { s: 0, d: 0, e: 1 }, 'sin-001': { s: 0, d: 0, e: 1 }, 'zzz-999': { s: 0, d: 0, e: 1 } },
      simulados: [
        { t: p, acertos: p, total: 30, aprovado: true, seg: p, porModulo: { [p]: { acertos: 1, total: 1 } } },
        { t: Date.now(), acertos: 21, total: 30, aprovado: true, seg: 100, porModulo: {} },
        p,
      ],
      placas: { r: p, a: p },
    };
    localStorage.setItem('cnm:v1', JSON.stringify(estado).replace('{"v":1,', '{"v":1,"__proto__":{"poluido":1},'));
    localStorage.setItem(
      'cnm:simulado',
      JSON.stringify({
        ids: [p, '__proto__'],
        ordens: { [p]: [p] },
        respostas: { [p]: p },
        fim: Date.now() + 1e6,
        limite: 3600,
        atual: p,
      })
    );
    localStorage.setItem('cnm:qdd', JSON.stringify({ data: p, id: p, marcada: p }));
    localStorage.setItem('cnm:consentimento', JSON.stringify({ v: 1, ads: true, ga: true, em: Date.now() }));
  }, payload);
  for (const caminho of [
    '/',
    '/progresso/',
    '/minhas-erradas/',
    '/simulado/',
    '/questao-do-dia/',
    '/treino/',
    '/placas/quiz/',
    '/privacidade/',
  ]) {
    await ir(caminho);
    await semInjecao(`${caminho} com armazenamento adulterado`);
  }
  await ir('/progresso/');
  await pagina.waitForSelector('#prontidao');
  igual(await texto('#n-simulados'), '2', 'progresso só conta os registros de simulado com formato válido');
  confere(!(await texto('#conteudo')).includes('<img'), 'nenhum texto adulterado aparece no progresso');
  await ir('/minhas-erradas/');
  igual(Number(await texto('#erradas-total')), 1, 'minhas erradas só lista ids que existem no banco');
  await ir('/simulado/');
  await pagina.waitForSelector('#comecar-simulado');
  confere(!(await existe('#continuar-simulado')), 'simulado em andamento adulterado é descartado');
  igual(await pagina.evaluate(() => localStorage.getItem('cnm:simulado')), null, 'e removido do armazenamento');
  await pagina.evaluate(() => {
    for (const chave of ['cnm:v1', 'cnm:simulado', 'cnm:qdd', 'cnm:consentimento'])
      localStorage.setItem(chave, '{isto não é json');
  });
  for (const caminho of ['/', '/progresso/', '/simulado/', '/questao-do-dia/']) {
    await ir(caminho);
    await semInjecao(`${caminho} com JSON quebrado no armazenamento`);
  }
  await pagina.waitForSelector('.questao[data-id]');

  etapa('Apagar meus dados deste aparelho (política de privacidade)');
  await pagina.evaluate(() => {
    localStorage.setItem(
      'cnm:v1',
      JSON.stringify({
        v: 1,
        q: { 'sin-001': { r: 1, a: 1, u: 1 } },
        erradas: {},
        simulados: [],
        placas: { r: 0, a: 0 },
      })
    );
    localStorage.setItem('outro-site:chave', 'não é deste site');
  });
  await ir('/privacidade/');
  confere(
    (await texto('h1')) === 'Política de privacidade' && (await existe('#preferencias')),
    'política de privacidade com a seção de preferências'
  );
  await pagina.click('[data-apagar-dados]');
  igual(
    await pagina.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    4,
    'o primeiro clique só pede confirmação'
  );
  await pagina.click('[data-apagar-dados]');
  igual(
    await pagina.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('cnm:')).length),
    0,
    'o segundo clique apaga tudo o que é do site'
  );
  igual(
    await pagina.evaluate(() => localStorage.getItem('outro-site:chave')),
    'não é deste site',
    'chaves de outros sites do mesmo domínio não são tocadas'
  );
  confere((await texto('#apagar-aviso')).includes('foi apagado'), 'a página confirma que apagou');
  await pagina.evaluate(() => localStorage.clear());

  // ------------------------------------------------------------ Responsivo, tema escuro e monetização desligada
  etapa('Responsivo em 320 px e 390 px, tema escuro');
  const semRolagemLateral = async (caminho, largura) => {
    await pagina.setViewport({ width: largura, height: 700, isMobile: true });
    await ir(caminho);
    const sobra = await pagina.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    confere(sobra <= 0, `${caminho} em ${largura}px sem rolagem lateral (sobra ${sobra}px)`);
  };
  const guiaExemplo = '/guias/como-e-a-prova-teorica/';
  for (const caminho of [
    '/',
    '/simulado/',
    '/treino/',
    '/placas/',
    '/placas/r-1/',
    '/tabelas/infracoes-e-pontos/',
    '/tabelas/limites-de-velocidade/',
    guiaExemplo,
    '/detran/',
    '/detran/sp/',
    `/questoes/${qPlaca.id}/`,
    '/progresso/',
    '/simulado-para-imprimir/?n=3',
    '/privacidade/',
  ]) {
    await semRolagemLateral(caminho, 320);
  }
  await semRolagemLateral('/', 390);
  await ir('/simulado/');
  await pagina.click('#comecar-simulado');
  await pagina.waitForSelector('.questao[data-id]');
  confere(
    (await pagina.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) <= 0,
    'simulado em andamento cabe em 320px'
  );
  await pagina.evaluate(() => localStorage.clear());
  await pagina.setViewport({ width: 1100, height: 900 });
  await pagina.emulateMediaFeatures([...MIDIA, { name: 'prefers-color-scheme', value: 'light' }]);
  await ir('/');
  const claro = await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await pagina.emulateMediaFeatures([...MIDIA, { name: 'prefers-color-scheme', value: 'dark' }]);
  const escuro = await pagina.evaluate(() => getComputedStyle(document.body).backgroundColor);
  confere(claro !== escuro, `tema escuro muda o fundo (${claro} x ${escuro})`);
  await pagina.emulateMediaFeatures([...MIDIA, { name: 'prefers-color-scheme', value: 'light' }]);
  igual((await pagina.$$('.ad-slot')).length, 0, 'sem AdSense configurado não há espaço de anúncio');
  confere(!(await existe('#consentimento')), 'sem AdSense nem GA4 não há aviso de cookies');
  const terceiros = await pagina.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter(r => !r.name.startsWith(location.origin))
      .map(r => r.name)
  );
  igual(terceiros.length, 0, 'nenhum recurso de outro domínio é carregado');

  igual(
    errosConsole.length,
    0,
    `sem erros no console, inclusive de Content-Security-Policy (${errosConsole.slice(0, 3).join(' | ')})`
  );
  igual(respostasRuins.length, 0, `sem requisições com erro (${respostasRuins.slice(0, 3).join(' | ')})`);
  igual(
    foraDaOrigem.length,
    0,
    `configuração padrão: nenhuma requisição sai da origem do site em todo o teste (${foraDaOrigem.slice(0, 3).join(' | ')})`
  );
  igual(dialogos.length, 0, `nenhum alert/confirm foi aberto (${dialogos.join(' | ')})`);
  igual((await pagina.cookies()).length, 0, 'configuração padrão: o site não grava nenhum cookie');

  // ------------------------------------------------------------ Consentimento (site gerado com AdSense e GA4 de teste)
  etapa('Consentimento: versão com AdSense e GA4 de teste');
  const pastaTeste = mkdtempSync(join(tmpdir(), 'cnm-consentimento-'));
  writeFileSync(
    join(pastaTeste, 'config.json'),
    JSON.stringify({
      ...config,
      adsenseClient: 'ca-pub-0000000000000000',
      ga4Id: 'G-TESTE12345',
      emailContato: 'contato@exemplo.com.br',
    })
  );
  execFileSync(process.execPath, [join(RAIZ, 'scripts', 'build.mjs')], {
    env: { ...process.env, CNM_CONFIG: join(pastaTeste, 'config.json'), CNM_DIST: join(pastaTeste, 'dist') },
    stdio: 'pipe',
  });
  await fechar(servidor);
  servidor = criarServidor({ dist: join(pastaTeste, 'dist') });
  await escutar(servidor);
  simularGoogle = true;
  const zerar = () => {
    pedidosGoogle.length = 0;
  };
  const camadas = () =>
    pagina.evaluate(() =>
      window.dataLayer
        ? Array.from(window.dataLayer).map(a => Array.from(a).map(x => (x instanceof Date ? 'data' : x)))
        : null
    );
  const escolhaGuardada = () => pagina.evaluate(() => JSON.parse(localStorage.getItem('cnm:consentimento') || 'null'));
  const avisoVisivel = () => pagina.$eval('#consentimento', c => !c.hidden);
  const NEGADO = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  };
  const doAds = () => pedidosGoogle.filter(u => u.includes('pagead2.googlesyndication.com')).length;
  const doGa = () => pedidosGoogle.filter(u => u.includes('googletagmanager.com')).length;

  await ir('/');
  confere(await avisoVisivel(), 'primeira visita: o aviso de privacidade aparece');
  igual(pedidosGoogle.length, 0, 'antes da escolha, nenhuma requisição ao Google');
  igual(await camadas(), null, 'antes da escolha, nem o dataLayer existe');
  igual((await pagina.cookies()).length, 0, 'antes da escolha, nenhum cookie');
  igual(
    await pagina.$$eval('#consentimento input[type=checkbox]', cs => cs.filter(c => c.checked).length),
    0,
    'nenhuma caixa pré-marcada'
  );
  igual(
    await pagina.$$eval('.ad-slot', vs => vs.filter(v => v.getBoundingClientRect().height > 0).length),
    0,
    'sem consentimento, o espaço de anúncio não ocupa lugar'
  );
  const botoes = await pagina.$$eval(
    '#consentimento [data-consentir="tudo"], #consentimento [data-consentir="nada"]',
    bs =>
      bs.map(b => ({
        classe: b.className,
        altura: Math.round(b.getBoundingClientRect().height),
        fonte: getComputedStyle(b).fontSize,
        fundo: getComputedStyle(b).backgroundColor,
      }))
  );
  confere(
    botoes.length === 2 &&
      botoes[0].classe === botoes[1].classe &&
      botoes[0].altura === botoes[1].altura &&
      botoes[0].fundo === botoes[1].fundo,
    'aceitar e recusar têm o mesmo destaque visual'
  );
  await ir('/simulado/');
  confere(
    (await avisoVisivel()) && pedidosGoogle.length === 0,
    'navegar sem escolher não carrega nada e o aviso continua'
  );
  await pagina.click('#comecar-simulado');
  await pagina.waitForSelector('.questao[data-id]');
  confere(pedidosGoogle.length === 0, 'usar o site sem responder ao aviso não carrega nada');
  await pagina.evaluate(() => localStorage.removeItem('cnm:simulado'));

  await pagina.click('[data-consentir="nada"]');
  confere(!(await avisoVisivel()), 'recusar fecha o aviso com um clique');
  let escolha = await escolhaGuardada();
  confere(escolha && escolha.ads === false && escolha.ga === false, 'a recusa fica guardada só no navegador');
  await ir('/');
  confere(
    !(await avisoVisivel()) && pedidosGoogle.length === 0 && (await camadas()) === null,
    'depois de recusar: sem aviso, sem requisição ao Google, sem dataLayer'
  );
  igual((await pagina.cookies()).length, 0, 'depois de recusar, nenhum cookie');

  await ir('/privacidade/');
  confere((await texto('#preferencias-estado')).includes('Anúncios: recusado'), 'a política mostra a escolha atual');
  await pagina.click('[data-abrir-preferencias]');
  confere(await pagina.$eval('#consentimento-opcoes', o => !o.hidden), 'preferências abrem com as opções separadas');
  igual(
    await pagina.$$eval('#consentimento input[type=checkbox]', cs => cs.filter(c => c.checked).length),
    0,
    'depois de recusar, as caixas continuam desmarcadas'
  );
  zerar();
  await pagina.click('#consentir-ads');
  await pagina.click('[data-consentir="salvar"]');
  await pagina.waitForFunction(() => document.querySelector('.ad-slot.ativo'));
  await new Promise(ok => setTimeout(ok, 300));
  confere(doAds() === 1 && doGa() === 0, `aceitar só anúncios carrega só o AdSense (ads=${doAds()}, ga=${doGa()})`);
  let dl = await camadas();
  igual(
    JSON.stringify(dl[0]),
    JSON.stringify(['consent', 'default', NEGADO]),
    'Consent Mode v2: o primeiro comando é o padrão com tudo negado'
  );
  igual(
    JSON.stringify(dl[1]),
    JSON.stringify([
      'consent',
      'update',
      { ...NEGADO, ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' },
    ]),
    'depois, a atualização só com o que foi aceito'
  );
  zerar();
  await ir('/');
  confere(doAds() === 1 && doGa() === 0, 'na visita seguinte a escolha é lembrada: só AdSense');
  confere(
    (await pagina.$eval('.ad-slot.ativo .ad-rotulo', r => r.textContent)) === 'Publicidade',
    'o anúncio aparece identificado como publicidade'
  );

  await ir('/privacidade/');
  await pagina.click('[data-abrir-preferencias]');
  igual(await pagina.$eval('#consentir-ads', c => c.checked), true, 'as preferências mostram o que a pessoa aceitou');
  zerar();
  await pagina.click('#consentir-ga');
  await pagina.click('[data-consentir="salvar"]');
  await new Promise(ok => setTimeout(ok, 400));
  confere(doGa() === 1, 'aceitar estatísticas carrega o GA4');
  dl = await camadas();
  confere(
    dl.some(a => a[0] === 'consent' && a[1] === 'update' && a[2].analytics_storage === 'granted') &&
      dl.some(a => a[0] === 'config' && a[1] === 'G-TESTE12345'),
    'GA4 é configurado só depois do consentimento'
  );

  // Revogar: apaga os cookies de terceiros gravados no site e recarrega sem os scripts.
  await pagina.evaluate(() => {
    document.cookie = '_ga=GA1.1.teste; path=/';
    document.cookie = '__gads=ID=teste; path=/';
    document.cookie = 'outro=fica; path=/';
  });
  await pagina.click('[data-abrir-preferencias]');
  await pagina.click('#consentir-ads');
  await pagina.click('#consentir-ga');
  zerar();
  await Promise.all([
    pagina.waitForNavigation({ waitUntil: 'networkidle0' }),
    pagina.click('[data-consentir="salvar"]'),
  ]);
  escolha = await escolhaGuardada();
  confere(escolha.ads === false && escolha.ga === false, 'revogar grava a recusa');
  confere(
    pedidosGoogle.length === 0 && (await camadas()) === null,
    'depois de revogar, a página recarrega sem nada do Google'
  );
  const cookies = (await pagina.cookies()).map(ck => ck.name);
  confere(
    !cookies.includes('_ga') && !cookies.includes('__gads') && cookies.includes('outro'),
    `revogar apaga os cookies de anúncios e estatísticas (ficaram: ${cookies.join(', ')})`
  );
  await pagina.deleteCookie({ name: 'outro', url: `${URL_BASE}/` });

  await pagina.click('[data-abrir-preferencias]');
  zerar();
  await pagina.click('[data-consentir="tudo"]');
  await new Promise(ok => setTimeout(ok, 400));
  confere(doAds() === 1 && doGa() === 1, 'aceitar tudo carrega os dois serviços');
  // Escolha vencida (mais de 12 meses) ou adulterada: volta a perguntar e não carrega nada.
  for (const [descricao, valor] of [
    ['vencida', { v: 1, ads: true, ga: true, em: Date.now() - 400 * 86400000 }],
    ['adulterada', { v: 1, ads: 'true', ga: 1, em: Date.now() }],
    ['no formato antigo', 'sim'],
  ]) {
    await pagina.evaluate(v => localStorage.setItem('cnm:consentimento', JSON.stringify(v)), valor);
    zerar();
    await ir('/');
    confere(
      (await avisoVisivel()) && pedidosGoogle.length === 0,
      `escolha ${descricao}: pergunta de novo e não carrega nada`
    );
  }
  await pagina.click('[data-consentir="tudo"]');
  await ir('/privacidade/');
  await pagina.click('[data-apagar-dados]');
  await pagina.click('[data-apagar-dados]');
  igual(await escolhaGuardada(), null, 'apagar meus dados também apaga a escolha de privacidade');
  zerar();
  await ir('/');
  confere(
    (await avisoVisivel()) && pedidosGoogle.length === 0,
    'depois de apagar, o site volta ao estado inicial: pergunta e não carrega nada'
  );
  igual(
    foraDaOrigem.length,
    0,
    `com AdSense e GA4, só os dois endereços esperados do Google foram pedidos (${foraDaOrigem.slice(0, 3).join(' | ')})`
  );
  igual(
    errosConsole.length,
    0,
    `versão com anúncios: sem erros no console nem bloqueio da CSP (${errosConsole.slice(0, 3).join(' | ')})`
  );
} catch (erro) {
  falhas.push(`exceção: ${erro.message}`);
  console.error(erro);
} finally {
  await navegador.close();
  await fechar(servidor);
}

console.log(`\nE2E: ${verificacoes} verificações, ${falhas.length} falha(s).`);
if (falhas.length) {
  for (const f of falhas) console.error(`FALHOU ${f}`);
  process.exit(1);
}
