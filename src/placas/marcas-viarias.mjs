// Sinalização horizontal: pequenos diagramas de pista vistos de cima.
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
