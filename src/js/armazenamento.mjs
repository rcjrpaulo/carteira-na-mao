// Leitura e gravação no navegador. As chaves do site começam com "cnm:"; os nomes e o formato do que
// é gravado não podem mudar, porque quem já usa o site perderia o progresso.
import { estadoInicial } from './nucleo.mjs';
import { normalizarEstado } from './dados-externos.mjs';

const CHAVE_ESTADO = 'cnm:v1';
const PREFIXO = 'cnm:';
const TAMANHO_MAXIMO = 2_000_000; // nada que o site grava chega perto disso

export function lerJson(chave) {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto && bruto.length <= TAMANHO_MAXIMO ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}
export function gravarJson(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}
export function removerChave(chave) {
  try {
    localStorage.removeItem(chave);
  } catch {
    /* navegador sem armazenamento: segue sem guardar */
  }
}
export function lerEstado() {
  const bruto = lerJson(CHAVE_ESTADO);
  return bruto ? normalizarEstado(bruto) : estadoInicial();
}
export function gravarEstado(estado) {
  return gravarJson(CHAVE_ESTADO, estado);
}

/**
 * Apaga o que o site guardou: progresso, simulado em andamento, questão do dia e a escolha de
 * privacidade. Só mexe nas chaves do próprio site (prefixo "cnm:"), porque outros sites publicados
 * no mesmo domínio dividem o mesmo armazenamento.
 */
export function limparArmazenamento() {
  for (const area of ['localStorage', 'sessionStorage']) {
    try {
      const armazenamento = window[area];
      Object.keys(armazenamento)
        .filter(k => k.startsWith(PREFIXO))
        .forEach(k => armazenamento.removeItem(k));
    } catch {
      /* nada a apagar */
    }
  }
}
