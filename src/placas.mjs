// Placas de trânsito: dados e desenho.
// - Regulamentação e exemplos de indicação: desenhados por código em placas/desenhos.mjs (obra própria).
// - Advertência (série A) e algumas de regulamentação com pictograma complexo: arquivos SVG em
//   domínio público do Wikimedia Commons, guardados em conteudo/placas/commons/ com a licença de
//   cada um anotada em conteudo/placas/LICENCAS.json.
// Nomes e códigos seguem o Anexo II do CTB e o Regulamento de Sinalização Viária do Contran.
import { ADVERTENCIA, INDICACAO, REGULAMENTACAO, TIPOS } from './placas/catalogo.mjs';
import { DESENHOS, svg } from './placas/desenhos.mjs';

export { marcasViarias } from './placas/marcas-viarias.mjs';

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
