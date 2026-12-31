// Dados de fora (localStorage, URL) nunca são usados sem passar por estas funções puras.
// Tudo o que não tiver o formato esperado é descartado.
import { ACERTOS_PARA_DOMINAR, DIA_MS, ID_QUESTAO, MAX_HISTORICO, VERSAO_ESTADO, estadoInicial } from './nucleo.mjs';

export const VALIDADE_CONSENTIMENTO_DIAS = 365;
const ID_MODULO = /^[a-z0-9]+(?:-[a-z0-9]+){0,7}$/;
const MAX_ITENS = 5000;
const MAX_CONTAGEM = 1e6;
const MAX_DATA_MS = 8.64e15; // maior data aceita pelo JavaScript

const ehObjeto = v => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Inteiro dentro da faixa; fora dela, ou não numérico, devolve o padrão. */
export function inteiroEntre(valor, minimo, maximo, padrao) {
  const n = typeof valor === 'string' && /^-?\d{1,9}$/.test(valor.trim()) ? Number(valor) : valor;
  return Number.isInteger(n) && n >= minimo && n <= maximo ? n : padrao;
}
const contagem = v => (typeof v === 'number' ? inteiroEntre(v, 0, MAX_CONTAGEM, 0) : 0);
const dataMs = v => (Number.isFinite(v) && v >= 0 && v <= MAX_DATA_MS ? Math.floor(v) : 0);
/** Pares [chave, valor] próprios do objeto cujas chaves casam com o padrão (ignora __proto__ e afins). */
function entradasValidas(obj, padrao) {
  if (!ehObjeto(obj)) return [];
  return Object.keys(obj)
    .filter(k => padrao.test(k))
    .slice(0, MAX_ITENS)
    .map(k => [k, obj[k]]);
}

/** Aceita qualquer coisa lida do localStorage e devolve um estado válido. */
export function normalizarEstado(bruto) {
  const base = estadoInicial();
  if (!ehObjeto(bruto) || bruto.v !== VERSAO_ESTADO) return base;
  for (const [id, item] of entradasValidas(bruto.q, ID_QUESTAO)) {
    if (!ehObjeto(item)) continue;
    const r = contagem(item.r);
    if (r > 0) base.q[id] = { r, a: Math.min(r, contagem(item.a)), u: dataMs(item.u) };
  }
  for (const [id, item] of entradasValidas(bruto.erradas, ID_QUESTAO)) {
    if (!ehObjeto(item)) continue;
    base.erradas[id] = {
      s: inteiroEntre(item.s, 0, ACERTOS_PARA_DOMINAR - 1, 0),
      d: dataMs(item.d),
      e: Math.max(1, contagem(item.e)),
    };
  }
  if (Array.isArray(bruto.simulados)) {
    for (const s of bruto.simulados.slice(-MAX_HISTORICO)) {
      if (!ehObjeto(s)) continue;
      const total = inteiroEntre(s.total, 1, 200, 0);
      if (!total) continue;
      const porModulo = {};
      for (const [m, v] of entradasValidas(s.porModulo, ID_MODULO).slice(0, 40)) {
        if (!ehObjeto(v)) continue;
        const t = inteiroEntre(v.total, 0, 200, 0);
        porModulo[m] = { acertos: inteiroEntre(v.acertos, 0, t, 0), total: t };
      }
      base.simulados.push({
        t: dataMs(s.t),
        acertos: inteiroEntre(s.acertos, 0, total, 0),
        total,
        aprovado: s.aprovado === true,
        seg: inteiroEntre(s.seg, 0, 86400, 0),
        porModulo,
      });
    }
  }
  if (ehObjeto(bruto.placas)) {
    const r = contagem(bruto.placas.r);
    base.placas = { r, a: Math.min(r, contagem(bruto.placas.a)) };
  }
  return base;
}

/** Ordem das alternativas guardada, se for uma permutação de 0 a n - 1; senão, a ordem do arquivo. */
function ordemGuardada(ordem, n) {
  const permutacao =
    Array.isArray(ordem) &&
    ordem.length === n &&
    ordem.every(x => Number.isInteger(x) && x >= 0 && x < n) &&
    new Set(ordem).size === n;
  return permutacao ? ordem.slice() : Array.from({ length: n }, (_, i) => i);
}

const proprio = (obj, chave) => (ehObjeto(obj) && Object.hasOwn(obj, chave) ? obj[chave] : null);

/** Lista de ids sem repetição, todos de questões que existem no banco? */
function idsValidos(ids, alternativasPorId) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || new Set(ids).size !== ids.length) return false;
  return ids.every(id => typeof id === 'string' && ID_QUESTAO.test(id) && alternativasPorId.has(id));
}

/**
 * Simulado em andamento lido do localStorage. `alternativasPorId` é um Map id -> número de
 * alternativas das questões que existem no banco. Devolve null se algo não conferir.
 */
export function normalizarSimulado(bruto, alternativasPorId, agora = Date.now()) {
  if (!ehObjeto(bruto) || !idsValidos(bruto.ids, alternativasPorId)) return null;
  const { ids } = bruto;
  const limite = inteiroEntre(bruto.limite, 60, 6 * 3600, 0);
  if (!limite || !Number.isFinite(bruto.fim) || bruto.fim <= agora || bruto.fim > agora + limite * 1000) return null;
  const ordens = {};
  const respostas = {};
  for (const id of ids) {
    const n = alternativasPorId.get(id);
    ordens[id] = ordemGuardada(proprio(bruto.ordens, id), n);
    const marcada = inteiroEntre(proprio(bruto.respostas, id), 0, n - 1, null);
    if (marcada !== null) respostas[id] = marcada;
  }
  const fim = Math.floor(bruto.fim);
  const comeco = fim - limite * 1000;
  const inicioConfere = Number.isFinite(bruto.inicio) && bruto.inicio <= agora && bruto.inicio >= comeco - 1000;
  return {
    ids: ids.slice(),
    ordens,
    respostas,
    inicio: inicioConfere ? Math.floor(bruto.inicio) : comeco,
    fim,
    limite,
    atual: inteiroEntre(bruto.atual, 0, ids.length - 1, 0),
  };
}

/** Resposta guardada da questão do dia: { data, id, marcada } ou null. */
export function normalizarQuestaoDoDia(bruto) {
  if (!ehObjeto(bruto) || typeof bruto.data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(bruto.data)) return null;
  if (typeof bruto.id !== 'string' || !ID_QUESTAO.test(bruto.id)) return null;
  const marcada = inteiroEntre(bruto.marcada, 0, 9, null);
  return marcada === null ? null : { data: bruto.data, id: bruto.id, marcada };
}

/**
 * Escolha de privacidade guardada no navegador. Só vale se cada categoria for exatamente
 * true ou false: qualquer outra coisa é tratada como "ainda não escolheu" (nada é carregado).
 */
export function normalizarConsentimento(bruto, agora = Date.now()) {
  if (!ehObjeto(bruto) || bruto.v !== 1 || typeof bruto.ads !== 'boolean' || typeof bruto.ga !== 'boolean') return null;
  // A escolha vale por 12 meses; depois disso (ou com data impossível) o site pergunta de novo.
  if (
    !Number.isFinite(bruto.em) ||
    bruto.em > agora + DIA_MS ||
    agora - bruto.em > VALIDADE_CONSENTIMENTO_DIAS * DIA_MS
  )
    return null;
  return { v: 1, ads: bruto.ads, ga: bruto.ga, em: Math.floor(bruto.em) };
}

/** Sinais do Consent Mode v2 do Google para uma escolha (sem escolha: tudo negado). */
export function sinaisDeConsentimento(escolha) {
  const ads = escolha?.ads === true ? 'granted' : 'denied';
  return {
    ad_storage: ads,
    ad_user_data: ads,
    ad_personalization: ads,
    analytics_storage: escolha?.ga === true ? 'granted' : 'denied',
  };
}

/**
 * Endereço interno do site: começa com o basePath, não tem esquema, "//", barra invertida nem
 * caractere de controle. É o único tipo de endereço que o código do navegador põe em href e src.
 */
export function urlInternaSegura(valor, base = '') {
  if (typeof valor !== 'string' || valor.length > 2000) return false;
  // eslint-disable-next-line no-control-regex -- recusar caractere de controle é o objetivo
  if (/[\u0000-\u0020\u007f\\]/.test(valor)) return false;
  if (!valor.startsWith(`${base}/`) || valor.startsWith('//')) return false;
  return !valor.slice(base.length).startsWith('//');
}

const ATRIBUTOS_PERMITIDOS = new Set([
  'id',
  'type',
  'name',
  'value',
  'for',
  'role',
  'tabindex',
  'min',
  'max',
  'alt',
  'width',
  'height',
  'scope',
  'title',
  'lang',
  'hidden',
  'disabled',
  'checked',
  'open',
  'href',
  'src',
]);
/** Diz se o código do navegador pode gravar este atributo em um elemento criado por ele. */
export function atributoSeguro(nome, valor, base = '') {
  const n = String(nome).toLowerCase();
  if (n === 'href' || n === 'src') return urlInternaSegura(valor, base);
  if (ATRIBUTOS_PERMITIDOS.has(n)) return true;
  return /^aria-[a-z]+$/.test(n);
}
