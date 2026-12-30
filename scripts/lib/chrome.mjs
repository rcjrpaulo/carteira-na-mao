// Localiza o Chrome instalado na máquina (o projeto não baixa navegador).
import { existsSync } from 'node:fs';

export function caminhoDoChrome() {
  const candidatos = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const achado = candidatos.find((c) => existsSync(c));
  if (!achado) throw new Error('Chrome não encontrado. Defina CHROME_PATH com o caminho do executável.');
  return achado;
}
