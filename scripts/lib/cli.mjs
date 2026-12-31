// Diz se um script foi chamado direto na linha de comando (e não importado por um teste).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function chamadoDireto(urlDoModulo, argumento = process.argv[1]) {
  return Boolean(argumento) && realpathSync(argumento) === realpathSync(fileURLToPath(urlDoModulo));
}
