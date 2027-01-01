// Signs drawn by code (original work): shapes, pictograms and the drawing of each code.
const RED = '#c8102e';
const BLACK = '#141414';
const WHITE = '#ffffff';
const FONT = 'Arial, Helvetica, sans-serif';

const n = v => Math.round(v * 100) / 100;

export function svg(content, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="${title}"><title>${title}</title>${content}</svg>`;
}

/** Circular base of the regulatory signs: white background, red border, optional slash. */
function circular(symbol, { slash = false, cross = false } = {}) {
  const a = `<line x1="24" y1="24" x2="96" y2="96" stroke="${RED}" stroke-width="10"/>`;
  const b = `<line x1="96" y1="24" x2="24" y2="96" stroke="${RED}" stroke-width="10"/>`;
  return `<circle cx="60" cy="60" r="53" fill="${WHITE}" stroke="${RED}" stroke-width="11"/>${symbol}${slash || cross ? a : ''}${cross ? b : ''}`;
}

/** Arrow: polyline with a triangular tip at the end. points = [[x,y],...]. */
function arrow(points, { strokeWidth = 9, tip = 17, base = 26 } = {}) {
  const [x1, y1] = points[points.length - 2];
  const [x2, y2] = points[points.length - 1];
  const d = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  const px = -uy;
  const py = ux;
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${n(x)} ${n(y)}`).join(' ');
  const triangle = [
    [x2 + ux * tip, y2 + uy * tip],
    [x2 + (px * base) / 2, y2 + (py * base) / 2],
    [x2 - (px * base) / 2, y2 - (py * base) / 2],
  ]
    .map(([x, y]) => `${n(x)},${n(y)}`)
    .join(' ');
  return `<path d="${path}" fill="none" stroke="${BLACK}" stroke-width="${strokeWidth}" stroke-linejoin="miter"/><polygon points="${triangle}" fill="${BLACK}"/>`;
}

const mirror = content => `<g transform="translate(120 0) scale(-1 1)">${content}</g>`;

function text(t, x, y, size, { weight = 700, color = BLACK, spacing = 0 } = {}) {
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" text-anchor="middle" fill="${color}"${spacing ? ` letter-spacing="${spacing}"` : ''}>${t}</text>`;
}

// --- simple pictograms ---
const letterE = `<path d="M43 33h36v11H55v10h20v11H55v11h24v11H43z" fill="${BLACK}"/>`;

const carSide = `<path d="M28 72v-9q0-4 4-5l9-2 7-11q2-3 6-3h16q4 0 7 3l9 11 3 1q4 1 4 5v10z" fill="${BLACK}"/><circle cx="43" cy="73" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/><circle cx="78" cy="73" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/><path d="M47 55l5-8h8v8zM63 47h7l7 8H63z" fill="${WHITE}"/>`;

const truckSide = `<rect x="24" y="40" width="46" height="32" fill="${BLACK}"/><path d="M72 50h12l10 12v10H72z" fill="${BLACK}"/><path d="M76 54h7l6 8H76z" fill="${WHITE}"/><circle cx="38" cy="74" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/><circle cx="58" cy="74" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/><circle cx="84" cy="74" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/>`;

function carFront(cx) {
  return `<g transform="translate(${cx} 0)"><path d="M-13 70v-12l4-11q1-3 4-3h10q3 0 4 3l4 11v12z" fill="${BLACK}"/><path d="M-8 56l2.500-7h11l2.500 7z" fill="${WHITE}"/><rect x="-13" y="70" width="6" height="7" fill="${BLACK}"/><rect x="7" y="70" width="6" height="7" fill="${BLACK}"/><circle cx="-8.500" cy="63" r="2" fill="${WHITE}"/><circle cx="8.500" cy="63" r="2" fill="${WHITE}"/></g>`;
}

const bicycle = `<g fill="none" stroke="${BLACK}" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><circle cx="39" cy="70" r="13"/><circle cx="81" cy="70" r="13"/><path d="M39 70l14-22h22l6 22M53 48l8 22H39M61 70l14-22M53 48l-2-6M46 42h11M75 48l-3-9h8"/></g>`;

const pedestrian = `<circle cx="63" cy="32" r="7" fill="${BLACK}"/><g fill="none" stroke="${BLACK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M61 44l-3 20M58 64l-9 22M58 64l11 9 3 13M61 46l-12 11M61 46l12 9"/></g>`;

const bus = `<rect x="22" y="40" width="76" height="34" rx="5" fill="${BLACK}"/><path d="M28 46h12v11H28zM44 46h12v11H44zM60 46h12v11H60zM76 46h16v11H76z" fill="${WHITE}"/><circle cx="38" cy="76" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/><circle cx="82" cy="76" r="8" fill="${BLACK}" stroke="${WHITE}" stroke-width="3"/>`;

function roundabout() {
  let s = '';
  const r = 24;
  for (let k = 0; k < 3; k++) {
    // Counterclockwise circulation (right-hand traffic). Angles in degrees, screen direction.
    const start = -90 - k * 120 + 12;
    const end = start - 78;
    const rad = g => (g * Math.PI) / 180;
    const p1 = [60 + r * Math.cos(rad(start)), 60 + r * Math.sin(rad(start))];
    const p2 = [60 + r * Math.cos(rad(end)), 60 + r * Math.sin(rad(end))];
    const tx = Math.sin(rad(end));
    const ty = -Math.cos(rad(end));
    const nx = Math.cos(rad(end));
    const ny = Math.sin(rad(end));
    const triangle = [
      [p2[0] + tx * 15, p2[1] + ty * 15],
      [p2[0] + nx * 11, p2[1] + ny * 11],
      [p2[0] - nx * 11, p2[1] - ny * 11],
    ]
      .map(([x, y]) => `${n(x)},${n(y)}`)
      .join(' ');
    s += `<path d="M${n(p1[0])} ${n(p1[1])} A${r} ${r} 0 0 0 ${n(p2[0])} ${n(p2[1])}" fill="none" stroke="${BLACK}" stroke-width="8"/><polygon points="${triangle}" fill="${BLACK}"/>`;
  }
  return s;
}

const turnLeft = arrow([
  [74, 92],
  [74, 56],
  [52, 56],
]);
const uTurnLeft = `<path d="M78 92V56a15 15 0 0 0-30 0v8" fill="none" stroke="${BLACK}" stroke-width="9"/><polygon points="48,82 35,64 61,64" fill="${BLACK}"/>`;
const aheadOrLeft =
  arrow([
    [70, 94],
    [70, 44],
  ]) +
  arrow(
    [
      [70, 70],
      [50, 70],
    ],
    { tip: 15, base: 24 }
  );

// --- drawings by code ---
export const DRAWINGS = {
  'R-1': () =>
    `<polygon points="37,5 83,5 115,37 115,83 83,115 37,115 5,83 5,37" fill="${WHITE}"/><polygon points="39,10 81,10 110,39 110,81 81,110 39,110 10,81 10,39" fill="${RED}"/>${text('PARE', 60, 72, 33, { color: WHITE, spacing: 1 })}`,
  'R-2': () =>
    `<polygon points="6,12 114,12 60,110" fill="${RED}"/><polygon points="29,25 91,25 60,82" fill="${WHITE}"/>`,
  'R-3': () =>
    `<circle cx="60" cy="60" r="58" fill="${RED}"/><rect x="20" y="50" width="80" height="20" fill="${WHITE}"/>`,
  'R-4a': () => circular(turnLeft, { slash: true }),
  'R-4b': () => circular(mirror(turnLeft), { slash: true }),
  'R-5a': () => circular(uTurnLeft, { slash: true }),
  'R-5b': () => circular(mirror(uTurnLeft), { slash: true }),
  'R-6a': () => circular(letterE, { slash: true }),
  'R-6b': () => circular(letterE),
  'R-6c': () => circular(letterE, { cross: true }),
  'R-7': () => circular(carFront(44) + carFront(76), { slash: true }),
  'R-9': () => circular(truckSide, { slash: true }),
  'R-10': () => circular(carSide, { slash: true }),
  'R-12': () => circular(bicycle, { slash: true }),
  'R-14': () => circular(text('10 t', 60, 73, 36)),
  'R-15': () =>
    circular(
      `<polygon points="60,36 49,20 71,20" fill="${BLACK}"/><polygon points="60,84 49,100 71,100" fill="${BLACK}"/>${text('4,0 m', 60, 70, 27)}`
    ),
  'R-16': () =>
    circular(
      `<polygon points="34,60 18,49 18,71" fill="${BLACK}"/><polygon points="86,60 102,49 102,71" fill="${BLACK}"/>${text('3,0 m', 60, 69, 21)}`
    ),
  'R-19': () => circular(text('60', 60, 69, 46) + text('km/h', 60, 89, 15)),
  'R-24b': () =>
    circular(
      arrow([
        [36, 36],
        [70, 70],
      ])
    ),
  'R-25a': () => circular(turnLeft),
  'R-25b': () => circular(mirror(turnLeft)),
  'R-25c': () => circular(aheadOrLeft),
  'R-25d': () => circular(mirror(aheadOrLeft)),
  'R-26': () =>
    circular(
      arrow([
        [60, 96],
        [60, 44],
      ])
    ),
  'R-28': () =>
    circular(
      arrow(
        [
          [43, 28],
          [43, 76],
        ],
        { strokeWidth: 8, tip: 15, base: 22 }
      ) +
        arrow(
          [
            [77, 92],
            [77, 44],
          ],
          { strokeWidth: 8, tip: 15, base: 22 }
        )
    ),
  'R-29': () => circular(pedestrian, { slash: true }),
  'R-32': () => circular(bus),
  'R-33': () => circular(roundabout()),
  'R-34': () => circular(bicycle),
  // Illustrative examples of informational signs (standard shape and colors; fictitious texts).
  'IND-destino': () =>
    `<rect x="4" y="30" width="112" height="60" rx="6" fill="#00703c"/><rect x="8" y="34" width="104" height="52" rx="4" fill="none" stroke="${WHITE}" stroke-width="2.500"/>${text('Centro', 50, 67, 20, { color: WHITE })}<path d="M84 60h14M92 52l8 8-8 8" fill="none" stroke="${WHITE}" stroke-width="4"/>`,
  'IND-servico': () =>
    `<rect x="22" y="6" width="76" height="108" rx="6" fill="#0054a6"/><rect x="32" y="16" width="56" height="56" rx="3" fill="${WHITE}"/><path d="M52 26h16v14h14v16H68v14H52V56H38V40h14z" fill="${RED}"/>${text('PRONTO', 60, 90, 12, { color: WHITE })}${text('SOCORRO', 60, 104, 12, { color: WHITE })}`,
  'IND-turistico': () =>
    `<rect x="4" y="30" width="112" height="60" rx="6" fill="#6b3f1d"/><rect x="8" y="34" width="104" height="52" rx="4" fill="none" stroke="${WHITE}" stroke-width="2.500"/>${text('Cachoeira', 52, 66, 17, { color: WHITE })}<path d="M92 60h12M98 53l7 7-7 7" fill="none" stroke="${WHITE}" stroke-width="3.500"/>`,
  'IND-educativa': () =>
    `<rect x="4" y="28" width="112" height="64" rx="5" fill="${WHITE}" stroke="${BLACK}" stroke-width="3"/>${text('USE O CINTO', 60, 56, 12)}${text('DE SEGURANÇA', 60, 74, 12)}`,
  'IND-rodovia': () =>
    `<path d="M22 10h76v52q0 34-38 50Q22 96 22 62z" fill="${WHITE}" stroke="${BLACK}" stroke-width="5"/>${text('BR', 60, 46, 26)}${text('116', 60, 82, 32)}`,
};
