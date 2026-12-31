// Placas de trânsito: dados e desenho.
// - Regulamentação e exemplos de indicação: desenhados por código neste arquivo (obra própria).
// - Advertência (série A) e algumas de regulamentação com pictograma complexo: arquivos SVG em
//   domínio público do Wikimedia Commons, guardados em conteudo/placas/commons/ com a licença de
//   cada um anotada em conteudo/placas/LICENCAS.json.
// Nomes e códigos seguem o Anexo II do CTB e o Regulamento de Sinalização Viária do Contran.

const VERM = '#c8102e';
const PRETO = '#141414';
const BRANCO = '#ffffff';
const FONTE = 'Arial, Helvetica, sans-serif';

const n = v => Math.round(v * 100) / 100;

function svg(conteudo, titulo) {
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
const DESENHOS = {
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

/** [código, nome oficial, significado, o que fazer / confusão comum] */
const REGULAMENTACAO = [
  [
    'R-1',
    'Parada obrigatória',
    'Obriga o condutor a parar o veículo antes de entrar ou cruzar a via.',
    'Pare por completo, mesmo sem ninguém vindo. Avançar a parada obrigatória é infração gravíssima (CTB, art. 208).',
  ],
  [
    'R-2',
    'Dê a preferência',
    'Obriga o condutor a dar preferência de passagem ao veículo que circula na via em que vai entrar ou que vai cruzar.',
    'Reduza e só entre quando não atrapalhar quem já está na via. Não exige parada total se a via estiver livre.',
  ],
  [
    'R-3',
    'Sentido proibido',
    'Proíbe seguir em frente ou entrar na via ou na pista sinalizada.',
    'É a placa que marca a contramão. Não confunda com a R-6c (proibido parar e estacionar).',
  ],
  [
    'R-4a',
    'Proibido virar à esquerda',
    'Proíbe a conversão à esquerda.',
    'Siga em frente ou vire à direita, se permitido.',
  ],
  [
    'R-4b',
    'Proibido virar à direita',
    'Proíbe a conversão à direita.',
    'Siga em frente ou vire à esquerda, se permitido.',
  ],
  [
    'R-5a',
    'Proibido retornar à esquerda',
    'Proíbe o retorno (inversão do sentido) pela esquerda.',
    'Procure um local sinalizado para o retorno. Retornar em local proibido é infração gravíssima (CTB, art. 206).',
  ],
  [
    'R-5b',
    'Proibido retornar à direita',
    'Proíbe o retorno (inversão do sentido) pela direita.',
    'Procure um local sinalizado para o retorno.',
  ],
  [
    'R-6a',
    'Proibido estacionar',
    'Proíbe o estacionamento. A parada rápida para embarque ou desembarque continua permitida.',
    'Lembre a diferença: parar é só o tempo de embarcar ou desembarcar; estacionar é ficar mais do que isso (CTB, Anexo I).',
  ],
  [
    'R-6b',
    'Estacionamento regulamentado',
    'Permite estacionar, nas condições informadas na placa ou em placa complementar (horário, tempo máximo, tipo de veículo).',
    'Leia a informação complementar. Estacionar fora das condições indicadas é infração.',
  ],
  [
    'R-6c',
    'Proibido parar e estacionar',
    'Proíbe a parada e o estacionamento, mesmo para embarque ou desembarque rápido.',
    'Dois traços em X sobre o E: nem parar. Um traço só (R-6a): pode parar, não pode estacionar.',
  ],
  [
    'R-7',
    'Proibido ultrapassar',
    'Proíbe a ultrapassagem no trecho sinalizado.',
    'Vale mesmo que a pintura do chão esteja apagada. A placa prevalece sobre as normas gerais (CTB, art. 89).',
  ],
  [
    'R-9',
    'Proibido trânsito de caminhões',
    'Proíbe a circulação de caminhões na via ou no trecho.',
    'Costuma vir com placa complementar de horário ou de peso.',
  ],
  [
    'R-10',
    'Proibido trânsito de veículos automotores',
    'Proíbe a circulação de qualquer veículo automotor na via ou no trecho.',
    'Comum em ruas de pedestres e áreas de lazer.',
  ],
  [
    'R-11',
    'Proibido trânsito de veículos de tração animal',
    'Proíbe a circulação de carroças e outros veículos puxados por animais na via ou no trecho.',
    'A tarja vermelha sobre o desenho indica proibição.',
  ],
  [
    'R-12',
    'Proibido trânsito de bicicletas',
    'Proíbe a circulação de bicicletas na via ou no trecho.',
    'Não confunda com a R-34, que tem a bicicleta sem tarja e reserva a via para elas.',
  ],
  [
    'R-14',
    'Peso bruto total máximo permitido',
    'Proíbe o trânsito de veículo cujo peso bruto total (veículo mais carga) passe do valor indicado.',
    'O número da placa varia conforme a via; o desenho aqui usa 10 t como exemplo.',
  ],
  [
    'R-15',
    'Altura máxima permitida',
    'Proíbe o trânsito de veículo, com a carga, mais alto do que o valor indicado.',
    'Aparece antes de viadutos, túneis e passarelas. O valor aqui (4,0 m) é exemplo.',
  ],
  [
    'R-16',
    'Largura máxima permitida',
    'Proíbe o trânsito de veículo, com a carga, mais largo do que o valor indicado.',
    'Aparece antes de pontes estreitas e passagens apertadas. O valor aqui (3,0 m) é exemplo.',
  ],
  [
    'R-19',
    'Velocidade máxima permitida',
    'Fixa a velocidade máxima da via ou do trecho, em km/h.',
    'A placa prevalece sobre os limites gerais do art. 61 do CTB. O valor aqui (60) é exemplo.',
  ],
  [
    'R-20',
    'Proibido acionar buzina ou sinal sonoro',
    'Proíbe o uso da buzina no local.',
    'Comum perto de hospitais. Pelo CTB, a buzina também é proibida entre 22h e 6h (art. 227).',
  ],
  [
    'R-24b',
    'Passagem obrigatória',
    'Obriga o condutor a passar pelo lado indicado pela seta, por causa de um obstáculo na pista.',
    'Fica em ilhas, canteiros e obstáculos. A seta mostra de que lado desviar.',
  ],
  [
    'R-25a',
    'Vire à esquerda',
    'Obriga a conversão à esquerda.',
    'Placa de obrigação: a seta sem tarja mostra o único movimento permitido.',
  ],
  [
    'R-25b',
    'Vire à direita',
    'Obriga a conversão à direita.',
    'Placa de obrigação: a seta sem tarja mostra o único movimento permitido.',
  ],
  [
    'R-25c',
    'Siga em frente ou à esquerda',
    'Permite apenas seguir em frente ou virar à esquerda.',
    'Virar à direita fica proibido.',
  ],
  [
    'R-25d',
    'Siga em frente ou à direita',
    'Permite apenas seguir em frente ou virar à direita.',
    'Virar à esquerda fica proibido.',
  ],
  [
    'R-26',
    'Siga em frente',
    'Obriga o condutor a seguir em frente; conversões ficam proibidas.',
    'Seta sem tarja é obrigação; seta com tarja vermelha é proibição.',
  ],
  [
    'R-27',
    'Ônibus, caminhões e veículos de grande porte, mantenham-se à direita',
    'Obriga ônibus, caminhões e outros veículos de grande porte a circular pela faixa da direita.',
    'Sem tarja: é uma placa de obrigação. A regra geral do art. 29, IV, do CTB já reserva a direita aos veículos mais lentos e de maior porte.',
  ],
  [
    'R-28',
    'Duplo sentido de circulação',
    'Informa que a via ou a pista passa a ter circulação nos dois sentidos.',
    'Atenção redobrada ao sair de via de mão única: pode vir veículo no sentido contrário.',
  ],
  [
    'R-29',
    'Proibido trânsito de pedestres',
    'Proíbe a circulação de pedestres na via ou no trecho.',
    'Vale para pedestres, não para veículos.',
  ],
  [
    'R-32',
    'Circulação exclusiva de ônibus',
    'Reserva a via, a pista ou a faixa para a circulação de ônibus.',
    'Transitar em faixa exclusiva de transporte coletivo é infração gravíssima (CTB, art. 184, III).',
  ],
  [
    'R-33',
    'Sentido de circulação na rotatória',
    'Indica o sentido obrigatório de circulação na rotatória.',
    'Em rotatória sem sinalização de preferência, quem já está circulando nela tem a preferência (CTB, art. 29, III, b).',
  ],
  [
    'R-34',
    'Circulação exclusiva de bicicletas',
    'Reserva a via, a pista ou a faixa para a circulação de bicicletas.',
    'Transitar com veículo automotor em ciclovia ou ciclofaixa é infração gravíssima (CTB, art. 193).',
  ],
  [
    'R-35a',
    'Ciclista, transite à esquerda',
    'Determina que o ciclista circule pelo lado esquerdo da área sinalizada, compartilhada com pedestres.',
    'Usada em calçadas e passeios compartilhados; há também a versão para a direita (R-35b).',
  ],
  [
    'R-37',
    'Proibido trânsito de motocicletas, motonetas e ciclomotores',
    'Proíbe a circulação de motocicletas, motonetas e ciclomotores na via ou no trecho.',
    'Comum em vias expressas, túneis e corredores de ônibus.',
  ],
  [
    'R-40',
    'Trânsito proibido a carros de mão',
    'Proíbe a circulação de carros de mão na via ou no trecho.',
    'Carro de mão é o veículo de propulsão humana usado para transportar pequenas cargas (CTB, Anexo I).',
  ],
];

/** [código, nome oficial, o que há adiante] */
const ADVERTENCIA = [
  ['A-1a', 'Curva acentuada à esquerda', 'uma curva fechada para a esquerda'],
  ['A-1b', 'Curva acentuada à direita', 'uma curva fechada para a direita'],
  ['A-2a', 'Curva à esquerda', 'uma curva para a esquerda'],
  ['A-2b', 'Curva à direita', 'uma curva para a direita'],
  ['A-3a', 'Pista sinuosa à esquerda', 'três ou mais curvas seguidas, a primeira para a esquerda'],
  ['A-3b', 'Pista sinuosa à direita', 'três ou mais curvas seguidas, a primeira para a direita'],
  ['A-4a', 'Curva acentuada em S à esquerda', 'duas curvas fechadas seguidas em S, a primeira para a esquerda'],
  ['A-4b', 'Curva acentuada em S à direita', 'duas curvas fechadas seguidas em S, a primeira para a direita'],
  ['A-5a', 'Curva em S à esquerda', 'duas curvas seguidas em S, a primeira para a esquerda'],
  ['A-5b', 'Curva em S à direita', 'duas curvas seguidas em S, a primeira para a direita'],
  ['A-6', 'Cruzamento de vias', 'um cruzamento de duas vias em nível'],
  ['A-7a', 'Via lateral à esquerda', 'uma via que entra pela esquerda'],
  ['A-7b', 'Via lateral à direita', 'uma via que entra pela direita'],
  ['A-8', 'Interseção em T', 'o fim da via em outra via transversal (interseção em T)'],
  ['A-9', 'Bifurcação em Y', 'a divisão da via em duas (bifurcação em Y)'],
  ['A-10a', 'Entroncamento oblíquo à esquerda', 'uma via que entra em ângulo pela esquerda'],
  ['A-10b', 'Entroncamento oblíquo à direita', 'uma via que entra em ângulo pela direita'],
  [
    'A-11a',
    'Junções sucessivas contrárias, primeira à esquerda',
    'duas vias laterais seguidas, a primeira à esquerda e a segunda à direita',
  ],
  [
    'A-11b',
    'Junções sucessivas contrárias, primeira à direita',
    'duas vias laterais seguidas, a primeira à direita e a segunda à esquerda',
  ],
  ['A-12', 'Interseção em círculo', 'uma rotatória'],
  ['A-13a', 'Confluência à esquerda', 'uma pista que se junta à sua pela esquerda, no mesmo sentido'],
  ['A-13b', 'Confluência à direita', 'uma pista que se junta à sua pela direita, no mesmo sentido'],
  ['A-14', 'Semáforo à frente', 'um semáforo'],
  ['A-15', 'Parada obrigatória à frente', 'uma placa de parada obrigatória (PARE)'],
  ['A-16', 'Bonde', 'um cruzamento ou trecho com circulação de bondes'],
  ['A-17', 'Pista irregular', 'um trecho de pista irregular, com ondulações ou buracos'],
  ['A-18', 'Saliência ou lombada', 'uma lombada ou saliência na pista'],
  ['A-19', 'Depressão', 'uma depressão (valeta) na pista'],
  ['A-20a', 'Declive acentuado', 'uma descida forte'],
  ['A-20b', 'Aclive acentuado', 'uma subida forte'],
  ['A-21a', 'Estreitamento de pista ao centro', 'um estreitamento da pista dos dois lados'],
  ['A-21b', 'Estreitamento de pista à esquerda', 'um estreitamento da pista pelo lado esquerdo'],
  ['A-21c', 'Estreitamento de pista à direita', 'um estreitamento da pista pelo lado direito'],
  ['A-21d', 'Alargamento de pista à esquerda', 'um alargamento da pista pelo lado esquerdo'],
  ['A-21e', 'Alargamento de pista à direita', 'um alargamento da pista pelo lado direito'],
  ['A-22', 'Ponte estreita', 'uma ponte mais estreita do que a pista'],
  ['A-23', 'Ponte móvel', 'uma ponte móvel, que pode estar aberta'],
  ['A-24', 'Obras', 'obras na pista ou ao lado dela, com possível presença de trabalhadores e máquinas'],
  ['A-25', 'Mão dupla adiante', 'a mudança de sentido único para circulação nos dois sentidos'],
  ['A-26a', 'Sentido único', 'uma via transversal de sentido único, na direção indicada pela seta'],
  ['A-26b', 'Sentido duplo', 'uma via transversal com circulação nos dois sentidos'],
  ['A-27', 'Área com desmoronamento', 'um trecho sujeito a queda de pedras ou de terra sobre a pista'],
  ['A-28', 'Pista escorregadia', 'um trecho em que a pista pode ficar escorregadia'],
  ['A-29', 'Projeção de cascalho', 'um trecho em que os pneus podem lançar cascalho ou pedras'],
  ['A-30a', 'Trânsito de ciclistas', 'um trecho com circulação frequente de ciclistas'],
  ['A-30b', 'Passagem sinalizada de ciclistas', 'uma travessia sinalizada de ciclistas'],
  [
    'A-30c',
    'Trânsito compartilhado por ciclistas e pedestres',
    'um trecho de uso compartilhado entre ciclistas e pedestres',
  ],
  [
    'A-31',
    'Trânsito de tratores ou maquinaria agrícola',
    'um trecho com circulação ou travessia de tratores e máquinas agrícolas',
  ],
  ['A-32a', 'Trânsito de pedestres', 'um trecho com circulação frequente de pedestres'],
  ['A-32b', 'Passagem sinalizada de pedestres', 'uma faixa de travessia de pedestres'],
  ['A-33a', 'Área escolar', 'uma área escolar, com crianças e jovens perto da via'],
  ['A-33b', 'Passagem sinalizada de escolares', 'uma faixa de travessia usada por escolares'],
  ['A-34', 'Crianças', 'uma área de lazer ou de recreação com crianças perto da via'],
  ['A-35', 'Animais', 'um trecho em que animais de criação podem cruzar ou estar na pista'],
  ['A-36', 'Animais selvagens', 'um trecho em que animais silvestres podem cruzar a pista'],
  ['A-37', 'Altura limitada', 'um ponto com restrição de altura para os veículos'],
  ['A-38', 'Largura limitada', 'um ponto com restrição de largura para os veículos'],
  ['A-39', 'Passagem de nível sem barreira', 'um cruzamento com linha férrea sem cancela'],
  ['A-40', 'Passagem de nível com barreira', 'um cruzamento com linha férrea com cancela'],
  ['A-41a', 'Cruz de Santo André', 'o local exato do cruzamento com a linha férrea'],
  ['A-42a', 'Início de pista dupla', 'o início de um trecho com pistas separadas por canteiro ou obstáculo'],
  [
    'A-42b',
    'Fim de pista dupla',
    'o fim do trecho com pistas separadas; os dois sentidos voltam a dividir a mesma pista',
  ],
  ['A-42c', 'Pista dividida', 'a divisão da pista em duas, no mesmo sentido, por um obstáculo'],
  ['A-43', 'Aeroporto', 'a proximidade de um aeroporto ou campo de pouso, com aeronaves em voo baixo'],
  ['A-44', 'Vento lateral', 'um trecho com rajadas fortes de vento lateral'],
  ['A-45', 'Rua sem saída', 'uma via sem saída'],
  ['A-46', 'Peso bruto total limitado', 'um ponto com restrição de peso bruto total para os veículos'],
  ['A-47', 'Peso limitado por eixo', 'um ponto com restrição de peso por eixo para os veículos'],
  ['A-48', 'Comprimento limitado', 'um ponto com restrição de comprimento para os veículos'],
];

const INDICACAO = [
  [
    'IND-destino',
    'Placa de orientação de destino (exemplo)',
    'Placas de fundo verde com letras brancas indicam direção e distância de cidades, bairros e vias.',
    'Não impõem obrigação: servem para orientar o caminho.',
  ],
  [
    'IND-servico',
    'Placa de serviço auxiliar (exemplo)',
    'Placas de fundo azul com quadro branco indicam serviços ao longo da via, como pronto-socorro, abastecimento, borracharia e restaurante.',
    'O desenho dentro do quadro branco muda conforme o serviço.',
  ],
  [
    'IND-turistico',
    'Placa de atrativo turístico (exemplo)',
    'Placas de fundo marrom com letras brancas indicam atrativos turísticos e a direção para chegar a eles.',
    'Seguem a mesma lógica das placas verdes de destino, com outra cor.',
  ],
  [
    'IND-educativa',
    'Placa educativa (exemplo)',
    'Placas de fundo branco com letras pretas trazem mensagens educativas sobre comportamento seguro no trânsito.',
    'Não regulamentam nem advertem; reforçam boas práticas.',
  ],
  [
    'IND-rodovia',
    'Placa de identificação de rodovia (exemplo)',
    'Placas em forma de escudo identificam a rodovia em que você está (federal, estadual ou municipal).',
    'O número aqui é só exemplo.',
  ],
];

const TIPOS = {
  regulamentacao: {
    nome: 'Regulamentação',
    plural: 'Placas de regulamentação',
    resumo:
      'Informam proibições, obrigações e restrições. Desobedecer é infração. Em geral são circulares, com fundo branco, orla vermelha e símbolo preto; as exceções de formato são a R-1 (octógono) e a R-2 (triângulo de ponta para baixo).',
  },
  advertencia: {
    nome: 'Advertência',
    plural: 'Placas de advertência',
    resumo:
      'Avisam sobre uma condição potencialmente perigosa adiante. Em geral são quadradas, com uma diagonal na vertical (losango), fundo amarelo e símbolo preto.',
  },
  indicacao: {
    nome: 'Indicação',
    plural: 'Placas de indicação',
    resumo:
      'Orientam o caminho, identificam vias e destinos e informam serviços. Não impõem obrigação. São retangulares, com cores que variam conforme a função.',
  },
};

/** Lista completa. commons = { 'A-1a': {arquivoLocal, ...} } vindo de LICENCAS.json. */
export function listarPlacas(commons = {}) {
  const lista = [];
  for (const [codigo, nome, significado, dica] of REGULAMENTACAO) {
    const origem = DESENHOS[codigo] ? 'codigo' : commons[codigo] ? 'commons' : null;
    if (!origem) continue;
    lista.push({ codigo, nome, tipo: 'regulamentacao', significado, dica, origem });
  }
  for (const [codigo, nome, adiante] of ADVERTENCIA) {
    if (!commons[codigo]) continue;
    lista.push({
      codigo,
      nome,
      tipo: 'advertencia',
      significado: `Adverte o condutor de que há, adiante, ${adiante}.`,
      dica: 'Placa de advertência não proíbe nem obriga: avisa. Reduza a velocidade e redobre a atenção até passar pelo trecho.',
      origem: 'commons',
    });
  }
  for (const [codigo, nome, significado, dica] of INDICACAO) {
    lista.push({ codigo, nome, tipo: 'indicacao', significado, dica, origem: 'codigo', exemplo: true });
  }
  return lista.map(p => ({ ...p, slug: p.codigo.toLowerCase() }));
}

export function tiposDePlaca() {
  return TIPOS;
}

/** SVG completo de uma placa desenhada por código. */
export function desenharPlaca(codigo, nome) {
  const f = DESENHOS[codigo];
  if (!f) return null;
  return svg(f(), `Placa ${codigo.startsWith('IND') ? '' : codigo + ' '}${nome}`.replace(/"/g, ''));
}

// --- Sinalização horizontal: pequenos diagramas de pista vistos de cima ---
function pista(conteudo, titulo) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 110" role="img" aria-label="${titulo}"><title>${titulo}</title><rect width="200" height="110" rx="8" fill="#3a3d42"/>${conteudo}</svg>`;
}
const AM = '#ffcd00';
export function marcasViarias() {
  return [
    {
      id: 'simples-continua-amarela',
      nome: 'Linha simples contínua amarela',
      significado:
        'Separa fluxos de sentidos opostos e proíbe a ultrapassagem e o deslocamento lateral para os dois sentidos.',
      svg: pista(`<rect x="0" y="52" width="200" height="6" fill="${AM}"/>`, 'Linha simples contínua amarela'),
    },
    {
      id: 'simples-seccionada-amarela',
      nome: 'Linha simples seccionada amarela',
      significado:
        'Separa fluxos de sentidos opostos e permite a ultrapassagem para os dois sentidos, quando houver segurança.',
      svg: pista(
        `<path d="M6 55h36M62 55h36M118 55h36M174 55h26" stroke="${AM}" stroke-width="6"/>`,
        'Linha simples seccionada amarela'
      ),
    },
    {
      id: 'dupla-continua-amarela',
      nome: 'Linha dupla contínua amarela',
      significado:
        'Separa fluxos de sentidos opostos e proíbe a ultrapassagem para os dois sentidos. Ultrapassar pela contramão sobre ela é infração gravíssima com multa multiplicada por cinco (CTB, art. 203, V).',
      svg: pista(
        `<rect x="0" y="46" width="200" height="6" fill="${AM}"/><rect x="0" y="58" width="200" height="6" fill="${AM}"/>`,
        'Linha dupla contínua amarela'
      ),
    },
    {
      id: 'dupla-continua-seccionada-amarela',
      nome: 'Linha dupla amarela, uma contínua e uma seccionada',
      significado:
        'Só pode ultrapassar quem tem a linha seccionada do seu lado. Para quem tem a linha contínua do seu lado, a ultrapassagem é proibida.',
      svg: pista(
        `<rect x="0" y="46" width="200" height="6" fill="${AM}"/><path d="M6 61h36M62 61h36M118 61h36M174 61h26" stroke="${AM}" stroke-width="6"/>`,
        'Linha dupla amarela contínua e seccionada'
      ),
    },
    {
      id: 'seccionada-branca',
      nome: 'Linha seccionada branca',
      significado: 'Separa faixas do mesmo sentido e permite a mudança de faixa.',
      svg: pista(
        `<path d="M6 55h36M62 55h36M118 55h36M174 55h26" stroke="#fff" stroke-width="6"/>`,
        'Linha seccionada branca'
      ),
    },
    {
      id: 'continua-branca',
      nome: 'Linha contínua branca',
      significado: 'Separa faixas do mesmo sentido e proíbe a mudança de faixa. Também delimita o bordo da pista.',
      svg: pista(`<rect x="0" y="52" width="200" height="6" fill="#fff"/>`, 'Linha contínua branca'),
    },
    {
      id: 'faixa-de-pedestres',
      nome: 'Faixa de travessia de pedestres e linha de retenção',
      significado:
        'A faixa zebrada marca onde o pedestre atravessa e tem prioridade. A linha de retenção, antes dela, mostra onde o veículo deve parar.',
      svg: pista(
        `<rect x="52" y="8" width="7" height="94" fill="#fff"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="82" y="${12 + i * 15.5}" width="62" height="9" fill="#fff"/>`).join('')}`,
        'Faixa de pedestres com linha de retenção'
      ),
    },
  ];
}
