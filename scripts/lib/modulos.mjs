// Quem importa quem em src/js/, para a página avisar o navegador de todos os módulos de uma vez.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ } from './conteudo.mjs';

const importados = nome =>
  [...readFileSync(join(RAIZ, 'src', 'js', `${nome}.mjs`), 'utf8').matchAll(/from\s+['"]\.\/([\w-]+)\.mjs['"]/g)].map(
    m => m[1]
  );

/** Módulos que as entradas puxam, direta ou indiretamente, sem as próprias entradas. */
export function dependenciasDe(entradas) {
  const vistos = new Set(entradas);
  for (const nome of vistos) for (const dependencia of importados(nome)) vistos.add(dependencia);
  return [...vistos].filter(nome => !entradas.includes(nome));
}
