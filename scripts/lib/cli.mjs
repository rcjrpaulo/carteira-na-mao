// Tells whether a script was called directly on the command line (and not imported by a test).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function calledDirectly(moduleUrl, argument = process.argv[1]) {
  return Boolean(argument) && realpathSync(argument) === realpathSync(fileURLToPath(moduleUrl));
}
