// Placas desenhadas por código (obra própria): formas, pictogramas e o desenho de cada código.
const VERM = '#c8102e';
const PRETO = '#141414';
const BRANCO = '#ffffff';
const FONTE = 'Arial, Helvetica, sans-serif';

const n = v => Math.round(v * 100) / 100;

export function svg(conteudo, titulo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${titulo}"><title>${titulo}</title>${conteudo}</svg>`;
}

/** Base circular das placas de regulamentação: fundo branco, orla vermelha, tarja opcional. */
function circular(simbolo, { tarja = false, xis = false } = {}) {
  const a = `<line x1="24" y1="24" x2="96" y2="96" stroke="${VERM}" stroke-width="10"/>`;
  const b = `<line x1="96" y1="24" x2="24" y2="96" stroke="${VERM}" stroke-width="10"/>`;
  return `<circle cx="60" cy="60" r="53" fill="${BRANCO}" stroke="${VERM}" stroke-width="11"/>${simbolo}${tarja || xis ? a : ''}${xis ? b : ''}`;
}

/** Seta: linha quebrada com ponta triangular no fim. pontos = [[x,y],...]. */
function seta(pontos, { larg = 9, ponta = 17, base = 26 } = {}) {
  const [x1, y1] = pontos[pontos.length - 2];
  const [x2, y2] = pontos[pontos.length - 1];
  const d = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  const px = -uy;
  const py = ux;
  const caminho = pontos.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join(' ');
  const tri = [
    [x2 + ux * ponta, y2 + uy * ponta],
    [x2 + (px * base) / 2, y2 + (py * base) / 2],
    [x2 - (px * base) / 2, y2 - (py * base) / 2],
  ]
    .map(([x, y]) => `${n(x)},${n(y)}`)
    .join(' ');
  return `<path d="${caminho}" fill="none" stroke="${PRETO}" stroke-width="${larg}" stroke-linejoin="miter"/><polygon points="${tri}" fill="${PRETO}"/>`;
}

const espelhar = conteudo => `<g transform="translate(120 0) scale(-1 1)">${conteudo}</g>`;

function texto(t, x, y, tamanho, { peso = 700, cor = PRETO, espaco = 0 } = {}) {
  return `<text x="${x}" y="${y}" font-family="${FONTE}" font-size="${tamanho}" font-weight="${peso}" text-anchor="middle" fill="${cor}"${espaco ? ` letter-spacing="${espaco}"` : ''}>${t}</text>`;
}

// --- pictogramas simples ---
const letraE = `<path d="M43 33h36v11H55v10h20v11H55v11h24v11H43z" fill="${PRETO}"/>`;

const carroLado = `<path d="M28 72v-9q0-4 4-5l9-2 7-11q2-3 6-3h16q4 0 7 3l9 11 3 1q4 1 4 5v10z" fill="${PRETO}"/><circle cx="43" cy="73" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/><circle cx="78" cy="73" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/><path d="M47 55l5-8h8v8zM63 47h7l7 8H63z" fill="${BRANCO}"/>`;

const caminhaoLado = `<rect x="24" y="40" width="46" height="32" fill="${PRETO}"/><path d="M72 50h12l10 12v10H72z" fill="${PRETO}"/><path d="M76 54h7l6 8H76z" fill="${BRANCO}"/><circle cx="38" cy="74" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/><circle cx="58" cy="74" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/><circle cx="84" cy="74" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/>`;

function carroFrente(cx) {
  return `<g transform="translate(${cx} 0)"><path d="M-13 70v-12l4-11q1-3 4-3h10q3 0 4 3l4 11v12z" fill="${PRETO}"/><path d="M-8 56l2.500-7h11l2.500 7z" fill="${BRANCO}"/><rect x="-13" y="70" width="6" height="7" fill="${PRETO}"/><rect x="7" y="70" width="6" height="7" fill="${PRETO}"/><circle cx="-8.500" cy="63" r="2" fill="${BRANCO}"/><circle cx="8.500" cy="63" r="2" fill="${BRANCO}"/></g>`;
}

const bicicleta = `<g fill="none" stroke="${PRETO}" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><circle cx="39" cy="70" r="13"/><circle cx="81" cy="70" r="13"/><path d="M39 70l14-22h22l6 22M53 48l8 22H39M61 70l14-22M53 48l-2-6M46 42h11M75 48l-3-9h8"/></g>`;

const pedestre = `<circle cx="63" cy="32" r="7" fill="${PRETO}"/><g fill="none" stroke="${PRETO}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M61 44l-3 20M58 64l-9 22M58 64l11 9 3 13M61 46l-12 11M61 46l12 9"/></g>`;

const onibus = `<rect x="22" y="40" width="76" height="34" rx="5" fill="${PRETO}"/><path d="M28 46h12v11H28zM44 46h12v11H44zM60 46h12v11H60zM76 46h16v11H76z" fill="${BRANCO}"/><circle cx="38" cy="76" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/><circle cx="82" cy="76" r="8" fill="${PRETO}" stroke="${BRANCO}" stroke-width="3"/>`;

function rotatoria() {
  let s = '';
  const r = 24;
  for (let k = 0; k < 3; k++) {
    // Circulação anti-horária (mão direita). Ângulos em graus, sentido da tela.
    const ini = -90 - k * 120 + 12;
    const fim = ini - 78;
    const rad = g => (g * Math.PI) / 180;
    const p1 = [60 + r * Math.cos(rad(ini)), 60 + r * Math.sin(rad(ini))];
    const p2 = [60 + r * Math.cos(rad(fim)), 60 + r * Math.sin(rad(fim))];
    const tx = Math.sin(rad(fim));
    const ty = -Math.cos(rad(fim));
    const nx = Math.cos(rad(fim));
    const ny = Math.sin(rad(fim));
    const tri = [
      [p2[0] + tx * 15, p2[1] + ty * 15],
      [p2[0] + nx * 11, p2[1] + ny * 11],
      [p2[0] - nx * 11, p2[1] - ny * 11],
    ]
      .map(([x, y]) => `${n(x)},${n(y)}`)
      .join(' ');
    s += `<path d="M${n(p1[0])} ${n(p1[1])} A${r} ${r} 0 0 0 ${n(p2[0])} ${n(p2[1])}" fill="none" stroke="${PRETO}" stroke-width="8"/><polygon points="${tri}" fill="${PRETO}"/>`;
  }
  return s;
}

const viraEsq = seta([
  [74, 92],
  [74, 56],
  [52, 56],
]);
const retornoEsq = `<path d="M78 92V56a15 15 0 0 0-30 0v8" fill="none" stroke="${PRETO}" stroke-width="9"/><polygon points="48,82 35,64 61,64" fill="${PRETO}"/>`;
const frenteOuEsq =
  seta([
    [70, 94],
    [70, 44],
  ]) +
  seta(
    [
      [70, 70],
      [50, 70],
    ],
    { ponta: 15, base: 24 }
  );

// --- desenhos por código ---
export const DESENHOS = {
  'R-1': () =>
    `<polygon points="37,5 83,5 115,37 115,83 83,115 37,115 5,83 5,37" fill="${BRANCO}"/><polygon points="39,10 81,10 110,39 110,81 81,110 39,110 10,81 10,39" fill="${VERM}"/>${texto('PARE', 60, 72, 33, { cor: BRANCO, espaco: 1 })}`,
  'R-2': () =>
    `<polygon points="6,12 114,12 60,110" fill="${VERM}"/><polygon points="29,25 91,25 60,82" fill="${BRANCO}"/>`,
  'R-3': () =>
    `<circle cx="60" cy="60" r="58" fill="${VERM}"/><rect x="20" y="50" width="80" height="20" fill="${BRANCO}"/>`,
  'R-4a': () => circular(viraEsq, { tarja: true }),
  'R-4b': () => circular(espelhar(viraEsq), { tarja: true }),
  'R-5a': () => circular(retornoEsq, { tarja: true }),
  'R-5b': () => circular(espelhar(retornoEsq), { tarja: true }),
  'R-6a': () => circular(letraE, { tarja: true }),
  'R-6b': () => circular(letraE),
  'R-6c': () => circular(letraE, { xis: true }),
  'R-7': () => circular(carroFrente(44) + carroFrente(76), { tarja: true }),
  'R-9': () => circular(caminhaoLado, { tarja: true }),
  'R-10': () => circular(carroLado, { tarja: true }),
  'R-12': () => circular(bicicleta, { tarja: true }),
  'R-14': () => circular(texto('10 t', 60, 73, 36)),
  'R-15': () =>
    circular(
      `<polygon points="60,36 49,20 71,20" fill="${PRETO}"/><polygon points="60,84 49,100 71,100" fill="${PRETO}"/>${texto('4,0 m', 60, 70, 27)}`
    ),
  'R-16': () =>
    circular(
      `<polygon points="34,60 18,49 18,71" fill="${PRETO}"/><polygon points="86,60 102,49 102,71" fill="${PRETO}"/>${texto('3,0 m', 60, 69, 21)}`
    ),
  'R-19': () => circular(texto('60', 60, 69, 46) + texto('km/h', 60, 89, 15)),
  'R-24b': () =>
    circular(
      seta([
        [36, 36],
        [70, 70],
      ])
    ),
  'R-25a': () => circular(viraEsq),
  'R-25b': () => circular(espelhar(viraEsq)),
  'R-25c': () => circular(frenteOuEsq),
  'R-25d': () => circular(espelhar(frenteOuEsq)),
  'R-26': () =>
    circular(
      seta([
        [60, 96],
        [60, 44],
      ])
    ),
  'R-28': () =>
    circular(
      seta(
        [
          [43, 28],
          [43, 76],
        ],
        { larg: 8, ponta: 15, base: 22 }
      ) +
        seta(
          [
            [77, 92],
            [77, 44],
          ],
          { larg: 8, ponta: 15, base: 22 }
        )
    ),
  'R-29': () => circular(pedestre, { tarja: true }),
  'R-32': () => circular(onibus),
  'R-33': () => circular(rotatoria()),
  'R-34': () => circular(bicicleta),
  // Exemplos ilustrativos de placas de indicação (formato e cores do padrão; textos fictícios).
  'IND-destino': () =>
    `<rect x="4" y="30" width="112" height="60" rx="6" fill="#00703c"/><rect x="8" y="34" width="104" height="52" rx="4" fill="none" stroke="${BRANCO}" stroke-width="2.500"/>${texto('Centro', 50, 67, 20, { cor: BRANCO })}<path d="M84 60h14M92 52l8 8-8 8" fill="none" stroke="${BRANCO}" stroke-width="4"/>`,
  'IND-servico': () =>
    `<rect x="22" y="6" width="76" height="108" rx="6" fill="#0054a6"/><rect x="32" y="16" width="56" height="56" rx="3" fill="${BRANCO}"/><path d="M52 26h16v14h14v16H68v14H52V56H38V40h14z" fill="${VERM}"/>${texto('PRONTO', 60, 90, 12, { cor: BRANCO })}${texto('SOCORRO', 60, 104, 12, { cor: BRANCO })}`,
  'IND-turistico': () =>
    `<rect x="4" y="30" width="112" height="60" rx="6" fill="#6b3f1d"/><rect x="8" y="34" width="104" height="52" rx="4" fill="none" stroke="${BRANCO}" stroke-width="2.500"/>${texto('Cachoeira', 52, 66, 17, { cor: BRANCO })}<path d="M92 60h12M98 53l7 7-7 7" fill="none" stroke="${BRANCO}" stroke-width="3.500"/>`,
  'IND-educativa': () =>
    `<rect x="4" y="28" width="112" height="64" rx="5" fill="${BRANCO}" stroke="${PRETO}" stroke-width="3"/>${texto('USE O CINTO', 60, 56, 12)}${texto('DE SEGURANÇA', 60, 74, 12)}`,
  'IND-rodovia': () =>
    `<path d="M22 10h76v52q0 34-38 50Q22 96 22 62z" fill="${BRANCO}" stroke="${PRETO}" stroke-width="5"/>${texto('BR', 60, 46, 26)}${texto('116', 60, 82, 32)}`,
};
