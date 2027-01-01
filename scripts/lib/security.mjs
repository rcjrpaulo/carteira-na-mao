// Security of the generated site: validation of site.config.json, Content-Security-Policy,
// _headers file (Cloudflare Pages/Netlify) and security.txt.

const EMAIL = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
export const ADSENSE = /^ca-pub-\d{10,20}$/;
export const GA4 = /^G-[A-Z0-9]{4,20}$/;
const FIELDS = ['name', 'baseUrl', 'basePath', 'contactEmail', 'adsenseClient', 'ga4Id', 'affiliates', 'pixKey'];
const text = v => typeof v === 'string';
// eslint-disable-next-line no-control-regex -- refusing control characters is the goal
const hasNoControl = v => !/[\u0000-\u001f\u007f<>]/.test(v);

/** Valid https URL, without user/password. Used for affiliate links and for the baseUrl. */
export function isHttpsUrl(value) {
  if (!text(value) || value.length > 500 || /[\s"'<>\\]/.test(value)) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Name and address of the site. */
function addressErrors({ name = '', baseUrl = '', basePath = '' }) {
  const errors = [];
  if (!name.trim() || name.length > 60 || !hasNoControl(name))
    errors.push('site.config.json: "name" is required (up to 60 characters, without < or >).');
  if (!isHttpsUrl(baseUrl) || baseUrl.endsWith('/') || /[?#]/.test(baseUrl))
    errors.push(
      'site.config.json: "baseUrl" must be a full https address, without a trailing slash (e.g. https://user.github.io/repository).'
    );
  if (basePath !== '' && !/^(?:\/[A-Za-z0-9._~-]+)+$/.test(basePath))
    errors.push(
      'site.config.json: "basePath" must be empty or start with "/" and not end with "/" (e.g. /repository).'
    );
  else if (isHttpsUrl(baseUrl) && new URL(baseUrl).pathname.replace(/\/$/, '') !== basePath)
    errors.push(
      `site.config.json: "basePath" ("${basePath}") must be equal to the path of "baseUrl" ("${new URL(baseUrl).pathname.replace(/\/$/, '')}").`
    );
  return errors;
}

/** Contact, ads, analytics and Pix: empty is fine; filled in, only in the exact format. */
function serviceErrors({ contactEmail = '', adsenseClient = '', ga4Id = '', pixKey = '' }) {
  const errors = [];
  if (contactEmail && !EMAIL.test(contactEmail)) errors.push('site.config.json: "contactEmail" is not a valid e-mail.');
  if (adsenseClient && !ADSENSE.test(adsenseClient))
    errors.push('site.config.json: "adsenseClient" must have the format ca-pub-0000000000000000.');
  if (ga4Id && !GA4.test(ga4Id)) errors.push('site.config.json: "ga4Id" must have the format G-XXXXXXXXXX.');
  if (pixKey && (pixKey.length > 200 || !hasNoControl(pixKey)))
    errors.push('site.config.json: invalid "pixKey" (up to 200 characters, without < or >).');
  return errors;
}

function affiliateErrors(key, a) {
  if (!a || typeof a !== 'object')
    return [`site.config.json: affiliate "${key}" must be an object { label, url, description }.`];
  const errors = [];
  if (!isHttpsUrl(a.url))
    errors.push(
      `site.config.json: affiliate "${key}": "url" must start with https:// (other schemes, such as javascript:, are refused).`
    );
  if (!text(a.label) || !a.label.trim() || a.label.length > 80)
    errors.push(`site.config.json: affiliate "${key}": "label" is required (up to 80 characters).`);
  if (a.description !== undefined && (!text(a.description) || a.description.length > 200))
    errors.push(`site.config.json: affiliate "${key}": "description" must be a text of up to 200 characters.`);
  return errors;
}

function affiliatesErrors({ affiliates = {} }) {
  if (!affiliates || typeof affiliates !== 'object' || Array.isArray(affiliates))
    return ['site.config.json: "affiliates" must be an object.'];
  return Object.entries(affiliates).flatMap(([key, a]) => affiliateErrors(key, a));
}

/** Checks site.config.json. An error stops the build; a warning is shown prominently. */
export function validateConfig(config) {
  if (!config || typeof config !== 'object' || Array.isArray(config))
    return { errors: ['site.config.json must be an object'], warnings: [] };
  const warnings = Object.keys(config)
    .filter(key => !FIELDS.includes(key))
    .map(key => `site.config.json: unknown field "${key}" (ignored).`);
  const notText = FIELDS.filter(
    field => field !== 'affiliates' && config[field] !== undefined && !text(config[field])
  ).map(field => `site.config.json: "${field}" must be text.`);
  if (notText.length) return { errors: notText, warnings };

  const errors = [...addressErrors(config), ...serviceErrors(config), ...affiliatesErrors(config)];
  if ((config.adsenseClient || config.ga4Id) && !config.contactEmail)
    errors.push(
      'site.config.json: to turn on ads (adsenseClient) or analytics (ga4Id) you must fill in "contactEmail": the privacy policy has to give the contact channel of the data controller (LGPD, articles 9 and 41).'
    );
  else if (!config.contactEmail)
    warnings.push(
      '"contactEmail" is empty in site.config.json. The privacy policy and the contact page have no support channel. FILL IT IN BEFORE TURNING ON ADS OR ANALYTICS (the build refuses to turn them on without it).'
    );
  return { errors, warnings };
}

/**
 * Content-Security-Policy directives. Without AdSense and GA4, only the site itself is allowed.
 * The Google domains only get in when the corresponding service is configured.
 */
export function cspDirectives(config = {}) {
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
    // The ads bring images from several domains and their own inline styles.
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

const join = d =>
  Object.entries(d)
    .map(([k, v]) => `${k} ${[...new Set(v)].join(' ')}`)
    .join('; ');

/** CSP for the <meta http-equiv> tag (frame-ancestors is not valid in meta, so it stays only in the header). */
export function cspMeta(config) {
  return join(cspDirectives(config));
}

/** CSP for the HTTP header, with frame-ancestors. */
export function cspHeader(config) {
  return join({ ...cspDirectives(config), 'frame-ancestors': ["'none'"] });
}

/** Security headers, in the order they go into the _headers file. */
export function securityHeaders(config) {
  return [
    ['Content-Security-Policy', cspHeader(config)],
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

/** _headers file (Cloudflare Pages and Netlify). GitHub Pages ignores this file. */
export function headersFile(config) {
  return `# Security headers. They apply on Cloudflare Pages and Netlify.\n# GitHub Pages does not read this file: there, the protection comes from the <meta> tags of each page.\n/*\n${securityHeaders(
    config
  )
    .map(([k, v]) => `  ${k}: ${v}`)
    .join('\n')}\n`;
}

/** /.well-known/security.txt (RFC 9116). It only exists when there is a contact e-mail. */
export function securityTxt(config, now = new Date()) {
  if (!config.contactEmail || !EMAIL.test(config.contactEmail)) return null;
  const expires = new Date(now.getTime() + 365 * 24 * 3600 * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  const base = (config.baseUrl || '').replace(/\/$/, '');
  return `Contact: mailto:${config.contactEmail}\nExpires: ${expires}\nPreferred-Languages: pt-BR, en\nCanonical: ${base}/.well-known/security.txt\n`;
}
