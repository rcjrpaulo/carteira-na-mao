// Núcleo de lógica do Carteira na Mão.
// Funções puras, usadas no navegador e nos testes (node --test).
// Nada aqui toca em DOM nem em localStorage.

export const VERSAO_ESTADO = 1;
/** Acertos seguidos para uma questão sair de "Minhas erradas". */
export const ACERTOS_PARA_DOMINAR = 3;
/** Espera, em dias, antes da próxima revisão, conforme os acertos seguidos já feitos. */
export const INTERVALOS_DIAS = [0, 1, 3];
export const DIA_MS = 24 * 60 * 60 * 1000;
export const MAX_HISTORICO = 60;
/** Formato dos ids de questão ("sin-001"). */
export const ID_QUESTAO = /^[a-z]{3}-\d{3,5}$/;

/** Hash FNV-1a de 32 bits de um texto. */
export function hashTexto(texto) {
  let h = 0x811c9dc5;
  const s = String(texto);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Gerador pseudoaleatório determinístico (mulberry32). Aceita número ou texto como semente. */
export function criarRng(semente) {
  let a = typeof semente === 'number' ? semente >>> 0 : hashTexto(semente);
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates. Devolve uma cópia embaralhada. */
export function embaralhar(lista, rng = Math.random) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Ordem de exibição das alternativas de uma questão.
 * Devolve um vetor em que cada posição da tela guarda o índice original da alternativa.
 */
export function ordemAlternativas(questao, rng = Math.random) {
  return embaralhar(
    questao.alternativas.map((_, i) => i),
    rng
  );
}

/**
 * Sorteia um simulado equilibrado por módulo.
 * distribuicao: { modulo: quantidade }. Se um módulo não tiver questões suficientes,
 * o que faltar é completado com questões dos outros módulos, sem repetir.
 */
export function sortearSimulado(questoes, distribuicao, rng = Math.random) {
  const total = Object.values(distribuicao).reduce((s, n) => s + n, 0);
  const escolhidas = [];
  const usadas = new Set();
  for (const [modulo, quantidade] of Object.entries(distribuicao)) {
    const doModulo = embaralhar(
      questoes.filter(q => q.modulo === modulo),
      rng
    );
    for (const q of doModulo.slice(0, quantidade)) {
      escolhidas.push(q);
      usadas.add(q.id);
    }
  }
  if (escolhidas.length < total) {
    const resto = embaralhar(
      questoes.filter(q => !usadas.has(q.id)),
      rng
    );
    for (const q of resto) {
      if (escolhidas.length >= total) break;
      escolhidas.push(q);
      usadas.add(q.id);
    }
  }
  return embaralhar(escolhidas, rng);
}

/**
 * Corrige um conjunto de questões.
 * respostas: { idDaQuestao: índice ORIGINAL da alternativa marcada }. Sem resposta conta como erro.
 */
export function corrigir(questoes, respostas, acertosMinimos) {
  const porModulo = {};
  const erradas = [];
  const certas = [];
  let acertos = 0;
  let emBranco = 0;
  for (const q of questoes) {
    const marcada = respostas[q.id];
    const respondeu = Number.isInteger(marcada);
    const acertou = respondeu && marcada === q.correta;
    if (!porModulo[q.modulo]) porModulo[q.modulo] = { acertos: 0, total: 0 };
    porModulo[q.modulo].total++;
    if (!respondeu) emBranco++;
    if (acertou) {
      acertos++;
      porModulo[q.modulo].acertos++;
      certas.push(q.id);
    } else {
      erradas.push(q.id);
    }
  }
  return {
    acertos,
    total: questoes.length,
    emBranco,
    aprovado: acertos >= acertosMinimos,
    acertosMinimos,
    porModulo,
    erradas,
    certas,
  };
}

/** Data (AAAA-MM-DD) no fuso de Brasília, para a questão do dia ser a mesma para todo mundo. */
export function dataBrasilISO(data = new Date()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(data);
  const p = Object.fromEntries(partes.map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/** Questão do dia: escolha determinística pela data, sem depender de build. */
export function questaoDoDia(questoes, dataISO) {
  if (!questoes.length) return null;
  const ordenadas = questoes.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const indice = hashTexto(`questao-do-dia:${dataISO}`) % ordenadas.length;
  return ordenadas[indice];
}

/** Estado inicial guardado no navegador. */
export function estadoInicial() {
  return { v: VERSAO_ESTADO, q: {}, erradas: {}, simulados: [], placas: { r: 0, a: 0 } };
}

/**
 * Registra uma resposta: atualiza as estatísticas da questão e a caixa "Minhas erradas".
 * Errou: entra (ou volta) para a caixa com zero acertos seguidos.
 * Acertou e está na caixa: soma um acerto seguido; com ACERTOS_PARA_DOMINAR, sai da caixa.
 * Devolve um novo estado (não altera o recebido).
 */
export function registrarResposta(estado, id, acertou, agora = Date.now()) {
  if (typeof id !== 'string' || !ID_QUESTAO.test(id)) return estado;
  const novo = { ...estado, q: { ...estado.q }, erradas: { ...estado.erradas } };
  const anterior = novo.q[id] || { r: 0, a: 0 };
  novo.q[id] = { r: anterior.r + 1, a: anterior.a + (acertou ? 1 : 0), u: agora };
  const item = novo.erradas[id];
  if (!acertou) {
    novo.erradas[id] = { s: 0, d: agora, e: (item ? item.e : 0) + 1 };
  } else if (item) {
    const seguidos = item.s + 1;
    if (seguidos >= ACERTOS_PARA_DOMINAR) {
      delete novo.erradas[id];
    } else {
      const dias = INTERVALOS_DIAS[Math.min(seguidos, INTERVALOS_DIAS.length - 1)];
      novo.erradas[id] = { s: seguidos, d: agora + dias * DIA_MS, e: item.e };
    }
  }
  return novo;
}

/** Ids da caixa de erradas que já podem ser revisados, dos mais antigos para os mais novos. */
export function erradasDevidas(estado, agora = Date.now()) {
  return Object.entries(estado.erradas)
    .filter(([, item]) => item.d <= agora)
    .sort((a, b) => a[1].d - b[1].d || (a[0] < b[0] ? -1 : 1))
    .map(([id]) => id);
}

/** Próxima data (ms) em que alguma errada fica disponível; null se a caixa está vazia. */
export function proximaRevisao(estado) {
  const datas = Object.values(estado.erradas).map(i => i.d);
  return datas.length ? Math.min(...datas) : null;
}

/** Guarda o resultado de um simulado no histórico (mantém os últimos MAX_HISTORICO). */
export function registrarSimulado(estado, resultado, segundos, agora = Date.now()) {
  const registro = {
    t: agora,
    acertos: resultado.acertos,
    total: resultado.total,
    aprovado: resultado.aprovado,
    seg: segundos,
    porModulo: resultado.porModulo,
  };
  return { ...estado, simulados: [...estado.simulados, registro].slice(-MAX_HISTORICO) };
}

/** Acertos por módulo, somando tudo o que a pessoa já respondeu no site. */
export function desempenhoPorModulo(estado, questoes) {
  const moduloDe = new Map(questoes.map(q => [q.id, q.modulo]));
  const saida = {};
  for (const [id, s] of Object.entries(estado.q)) {
    const modulo = moduloDe.get(id);
    if (!modulo) continue;
    if (!saida[modulo]) saida[modulo] = { respondidas: 0, acertos: 0, vistas: 0 };
    saida[modulo].respondidas += s.r;
    saida[modulo].acertos += s.a;
    saida[modulo].vistas += 1;
  }
  return saida;
}

/**
 * "Pronto para a prova?" com base no desempenho real. Não é previsão nem promessa.
 * - sem-dados: menos de 3 simulados completos.
 * - verde: os 3 últimos simulados com folga (margem de 4 acertos acima do mínimo)
 *   e nenhum módulo com pelo menos 10 respostas abaixo de 70% de acerto.
 * - amarelo: média dos 3 últimos simulados igual ou acima do mínimo.
 * - vermelho: média dos 3 últimos abaixo do mínimo.
 */
export function prontidao(estado, questoes, prova) {
  const completos = estado.simulados.filter(s => s.total === prova.questoes);
  const ultimos = completos.slice(-3);
  const modulos = desempenhoPorModulo(estado, questoes);
  const fracos = Object.entries(modulos)
    .filter(([, m]) => m.respondidas >= 10 && m.acertos / m.respondidas < 0.7)
    .map(([modulo, m]) => ({ modulo, taxa: m.acertos / m.respondidas }))
    .sort((a, b) => a.taxa - b.taxa);
  if (ultimos.length < 3) {
    return { nivel: 'sem-dados', faltam: 3 - ultimos.length, fracos, media: null, ultimos };
  }
  const media = ultimos.reduce((s, x) => s + x.acertos, 0) / ultimos.length;
  const folga = prova.acertos + 4;
  let nivel;
  if (ultimos.every(s => s.acertos >= folga) && fracos.length === 0) nivel = 'verde';
  else if (media >= prova.acertos) nivel = 'amarelo';
  else nivel = 'vermelho';
  return { nivel, faltam: 0, fracos, media, ultimos };
}

/** 3725 -> "1:02:05"; 125 -> "2:05". */
export function formatarTempo(segundos) {
  const s = Math.max(0, Math.floor(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return (h ? `${h}:` : '') + `${mm}:${String(r).padStart(2, '0')}`;
}

/** Data em ms -> "31/12/2026". */
export function dataCurta(ms) {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms));
}

/** Percentual inteiro, seguro contra divisão por zero. */
export function percentual(parte, todo) {
  return todo ? Math.round((parte / todo) * 100) : 0;
}

/**
 * Monta as 4 opções de uma pergunta do quiz de placas:
 * a placa certa e 3 distratores, de preferência do mesmo tipo.
 */
export function opcoesQuizPlaca(placa, todas, rng = Math.random) {
  const outrasMesmoTipo = todas.filter(
    p => p.codigo !== placa.codigo && p.tipo === placa.tipo && p.nome !== placa.nome
  );
  const outras = todas.filter(p => p.codigo !== placa.codigo && p.tipo !== placa.tipo && p.nome !== placa.nome);
  const distratores = [...embaralhar(outrasMesmoTipo, rng), ...embaralhar(outras, rng)].slice(0, 3);
  return embaralhar([placa, ...distratores], rng);
}

/**
 * Ordem das questões no treino: primeiro as nunca respondidas, depois as de pior aproveitamento.
 * Entre questões na mesma situação, a ordem é sorteada.
 */
export function ordenarParaTreino(questoes, estado, rng = Math.random) {
  const nota = q => {
    const s = estado.q[q.id];
    return s && s.r ? 1 + s.a / s.r : 0;
  };
  return embaralhar(questoes, rng).sort((a, b) => nota(a) - nota(b));
}

/** Sorteia as placas de uma rodada do quiz (sem os exemplos ilustrativos). */
export function sortearPlacasQuiz(placas, quantidade, rng = Math.random) {
  return embaralhar(
    placas.filter(p => !p.exemplo),
    rng
  ).slice(0, quantidade);
}
