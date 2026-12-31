// Segurança do site gerado: validação do site.config.json, Content-Security-Policy,
// arquivo _headers (Cloudflare Pages/Netlify) e security.txt.

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export const ADSENSE = /^ca-pub-\d{10,20}$/;
export const GA4 = /^G-[A-Z0-9]{4,20}$/;
const CAMPOS = ['nome', 'baseUrl', 'basePath', 'emailContato', 'adsenseClient', 'ga4Id', 'afiliados', 'pixChave'];
const texto = v => typeof v === 'string';
// eslint-disable-next-line no-control-regex -- recusar caractere de controle é o objetivo
const semControle = v => !/[\u0000-\u001f\u007f<>]/.test(v);

/** URL https válida, sem usuário/senha. Usada para links de afiliado e para o baseUrl. */
export function urlHttps(valor) {
  if (!texto(valor) || valor.length > 500 || /[\s"'<>\\]/.test(valor)) return false;
  try {
    const u = new URL(valor);
    return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Nome e endereço do site. */
function errosDeEndereco({ nome = '', baseUrl = '', basePath = '' }) {
  const erros = [];
  if (!nome.trim() || nome.length > 60 || !semControle(nome))
    erros.push('site.config.json: "nome" é obrigatório (até 60 caracteres, sem < ou >).');
  if (!urlHttps(baseUrl) || baseUrl.endsWith('/') || /[?#]/.test(baseUrl))
    erros.push(
      'site.config.json: "baseUrl" deve ser um endereço https completo, sem barra no fim (ex.: https://usuario.github.io/repositorio).'
    );
  if (basePath !== '' && !/^(?:\/[A-Za-z0-9._~-]+)+$/.test(basePath))
    erros.push(
      'site.config.json: "basePath" deve ser vazio ou começar com "/" e não terminar com "/" (ex.: /repositorio).'
    );
  else if (urlHttps(baseUrl) && new URL(baseUrl).pathname.replace(/\/$/, '') !== basePath)
    erros.push(
      `site.config.json: "basePath" ("${basePath}") deve ser igual ao caminho do "baseUrl" ("${new URL(baseUrl).pathname.replace(/\/$/, '')}").`
    );
  return erros;
}

/** Contato, anúncios, estatísticas e Pix: vazios valem; preenchidos, só no formato exato. */
function errosDeServicos({ emailContato = '', adsenseClient = '', ga4Id = '', pixChave = '' }) {
  const erros = [];
  if (emailContato && !EMAIL.test(emailContato)) erros.push('site.config.json: "emailContato" não é um e-mail válido.');
  if (adsenseClient && !ADSENSE.test(adsenseClient))
    erros.push('site.config.json: "adsenseClient" deve ter o formato ca-pub-0000000000000000.');
  if (ga4Id && !GA4.test(ga4Id)) erros.push('site.config.json: "ga4Id" deve ter o formato G-XXXXXXXXXX.');
  if (pixChave && (pixChave.length > 200 || !semControle(pixChave)))
    erros.push('site.config.json: "pixChave" inválida (até 200 caracteres, sem < ou >).');
  return erros;
}

function errosDoAfiliado(chave, a) {
  if (!a || typeof a !== 'object')
    return [`site.config.json: afiliado "${chave}" deve ser um objeto { rotulo, url, descricao }.`];
  const erros = [];
  if (!urlHttps(a.url))
    erros.push(
      `site.config.json: afiliado "${chave}": "url" deve começar com https:// (outros esquemas, como javascript:, são recusados).`
    );
  if (!texto(a.rotulo) || !a.rotulo.trim() || a.rotulo.length > 80)
    erros.push(`site.config.json: afiliado "${chave}": "rotulo" é obrigatório (até 80 caracteres).`);
  if (a.descricao !== undefined && (!texto(a.descricao) || a.descricao.length > 200))
    erros.push(`site.config.json: afiliado "${chave}": "descricao" deve ser texto de até 200 caracteres.`);
  return erros;
}

function errosDeAfiliados({ afiliados = {} }) {
  if (!afiliados || typeof afiliados !== 'object' || Array.isArray(afiliados))
    return ['site.config.json: "afiliados" deve ser um objeto.'];
  return Object.entries(afiliados).flatMap(([chave, a]) => errosDoAfiliado(chave, a));
}

/** Confere o site.config.json. Erro interrompe o build; aviso aparece em destaque. */
export function validarConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config))
    return { erros: ['site.config.json deve ser um objeto'], avisos: [] };
  const avisos = Object.keys(config)
    .filter(chave => !CAMPOS.includes(chave))
    .map(chave => `site.config.json: campo desconhecido "${chave}" (ignorado).`);
  const naoTexto = CAMPOS.filter(
    campo => campo !== 'afiliados' && config[campo] !== undefined && !texto(config[campo])
  ).map(campo => `site.config.json: "${campo}" deve ser texto.`);
  if (naoTexto.length) return { erros: naoTexto, avisos };

  const erros = [...errosDeEndereco(config), ...errosDeServicos(config), ...errosDeAfiliados(config)];
  if ((config.adsenseClient || config.ga4Id) && !config.emailContato)
    erros.push(
      'site.config.json: para ligar anúncios (adsenseClient) ou estatísticas (ga4Id) é obrigatório preencher "emailContato": a política de privacidade precisa informar o canal de contato do responsável pelos dados (LGPD, art. 9º e art. 41).'
    );
  else if (!config.emailContato)
    avisos.push(
      '"emailContato" está vazio em site.config.json. A política de privacidade e a página de contato ficam sem canal de atendimento. PREENCHA ANTES DE LIGAR ANÚNCIOS OU ESTATÍSTICAS (o build recusa ligar sem ele).'
    );
  return { erros, avisos };
}

/**
 * Diretivas da Content-Security-Policy. Sem AdSense e GA4, só o próprio site é permitido.
 * Os domínios do Google entram apenas quando o serviço correspondente está configurado.
 */
export function diretivasCsp(config = {}) {
  const ads = ADSENSE.test(config.adsenseClient || '');
  const ga = GA4.test(config.ga4Id || '');
  const d = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    'style-src': ["'self'"],
    'img-src': ["'self'"],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'worker-src': ["'none'"],
    'media-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  if (ga) {
    d['script-src'].push('https://*.googletagmanager.com');
    d['img-src'].push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
    d['connect-src'].push(
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://*.googletagmanager.com'
    );
  }
  if (ads) {
    d['script-src'].push(
      'https://pagead2.googlesyndication.com',
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.adtrafficquality.google',
      'https://www.googletagservices.com'
    );
    // Os anúncios trazem imagens de vários domínios e estilos embutidos próprios.
    d['img-src'] = ["'self'", 'data:', 'https:'];
    d['style-src'].push("'unsafe-inline'");
    d['connect-src'].push(
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.adtrafficquality.google',
      'https://*.google.com'
    );
    d['frame-src'] = [
      'https://googleads.g.doubleclick.net',
      'https://*.googlesyndication.com',
      'https://*.doubleclick.net',
      'https://*.adtrafficquality.google',
      'https://www.google.com',
    ];
  }
  return d;
}

const juntar = d =>
  Object.entries(d)
    .map(([k, v]) => `${k} ${[...new Set(v)].join(' ')}`)
    .join('; ');

/** CSP para a tag <meta http-equiv> (frame-ancestors não vale em meta, por isso fica só no cabeçalho). */
export function cspMeta(config) {
  return juntar(diretivasCsp(config));
}

/** CSP para cabeçalho HTTP, com frame-ancestors. */
export function cspCabecalho(config) {
  return juntar({ ...diretivasCsp(config), 'frame-ancestors': ["'none'"] });
}

/** Cabeçalhos de segurança, na ordem em que vão para o arquivo _headers. */
export function cabecalhosDeSeguranca(config) {
  return [
    ['Content-Security-Policy', cspCabecalho(config)],
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', 'DENY'],
    ['Referrer-Policy', 'strict-origin-when-cross-origin'],
    [
      'Permissions-Policy',
      'accelerometer=(), bluetooth=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), hid=(), magnetometer=(), microphone=(), midi=(), payment=(), serial=(), usb=(), xr-spatial-tracking=()',
    ],
    ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
    ['Cross-Origin-Opener-Policy', 'same-origin'],
  ];
}

/** Arquivo _headers (Cloudflare Pages e Netlify). O GitHub Pages ignora este arquivo. */
export function arquivoHeaders(config) {
  return `# Cabeçalhos de segurança. Valem no Cloudflare Pages e no Netlify.\n# O GitHub Pages não lê este arquivo: lá, a proteção vem das tags <meta> de cada página.\n/*\n${cabecalhosDeSeguranca(
    config
  )
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n')}\n`;
}

/** /.well-known/security.txt (RFC 9116). Só existe quando há e-mail de contato. */
export function securityTxt(config, agora = new Date()) {
  if (!config.emailContato || !EMAIL.test(config.emailContato)) return null;
  const expira = new Date(agora.getTime() + 365 * 24 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const base = (config.baseUrl || '').replace(/\/$/, '');
  return `Contact: mailto:${config.emailContato}\nExpires: ${expira}\nPreferred-Languages: pt-BR, en\nCanonical: ${base}/.well-known/security.txt\n`;
}
