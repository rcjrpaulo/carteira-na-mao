// Road markings: small diagrams of the road seen from above.
function road(content, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 110" role="img" aria-label="${title}"><title>${title}</title><rect width="200" height="110" rx="8" fill="#3a3d42"/>${content}</svg>`;
}
const YELLOW = '#ffcd00';
export function roadMarkings() {
  return [
    {
      id: 'single-solid-yellow',
      name: 'Linha simples contínua amarela',
      meaning:
        'Separa fluxos de sentidos opostos e proíbe a ultrapassagem e o deslocamento lateral para os dois sentidos.',
      svg: road(`<rect x="0" y="52" width="200" height="6" fill="${YELLOW}"/>`, 'Linha simples contínua amarela'),
    },
    {
      id: 'single-broken-yellow',
      name: 'Linha simples seccionada amarela',
      meaning:
        'Separa fluxos de sentidos opostos e permite a ultrapassagem para os dois sentidos, quando houver segurança.',
      svg: road(
        `<path d="M6 55h36M62 55h36M118 55h36M174 55h26" stroke="${YELLOW}" stroke-width="6"/>`,
        'Linha simples seccionada amarela'
      ),
    },
    {
      id: 'double-solid-yellow',
      name: 'Linha dupla contínua amarela',
      meaning:
        'Separa fluxos de sentidos opostos e proíbe a ultrapassagem para os dois sentidos. Ultrapassar pela contramão sobre ela é infração gravíssima com multa multiplicada por cinco (CTB, art. 203, V).',
      svg: road(
        `<rect x="0" y="46" width="200" height="6" fill="${YELLOW}"/><rect x="0" y="58" width="200" height="6" fill="${YELLOW}"/>`,
        'Linha dupla contínua amarela'
      ),
    },
    {
      id: 'solid-and-broken-yellow',
      name: 'Linha dupla amarela, uma contínua e uma seccionada',
      meaning:
        'Só pode ultrapassar quem tem a linha seccionada do seu lado. Para quem tem a linha contínua do seu lado, a ultrapassagem é proibida.',
      svg: road(
        `<rect x="0" y="46" width="200" height="6" fill="${YELLOW}"/><path d="M6 61h36M62 61h36M118 61h36M174 61h26" stroke="${YELLOW}" stroke-width="6"/>`,
        'Linha dupla amarela contínua e seccionada'
      ),
    },
    {
      id: 'broken-white',
      name: 'Linha seccionada branca',
      meaning: 'Separa faixas do mesmo sentido e permite a mudança de faixa.',
      svg: road(
        `<path d="M6 55h36M62 55h36M118 55h36M174 55h26" stroke="#fff" stroke-width="6"/>`,
        'Linha seccionada branca'
      ),
    },
    {
      id: 'solid-white',
      name: 'Linha contínua branca',
      meaning: 'Separa faixas do mesmo sentido e proíbe a mudança de faixa. Também delimita o bordo da pista.',
      svg: road(`<rect x="0" y="52" width="200" height="6" fill="#fff"/>`, 'Linha contínua branca'),
    },
    {
      id: 'crosswalk',
      name: 'Faixa de travessia de pedestres e linha de retenção',
      meaning:
        'A faixa zebrada marca onde o pedestre atravessa e tem prioridade. A linha de retenção, antes dela, mostra onde o veículo deve parar.',
      svg: road(
        `<rect x="52" y="8" width="7" height="94" fill="#fff"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="82" y="${12 + i * 15.5}" width="62" height="9" fill="#fff"/>`).join('')}`,
        'Faixa de pedestres com linha de retenção'
      ),
    },
  ];
}
