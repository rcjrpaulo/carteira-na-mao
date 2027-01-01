// Finds the Chrome installed on the machine (the project does not download a browser).
import { existsSync } from 'node:fs';

export function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  const found = candidates.find(c => existsSync(c));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH to the path of the executable.');
  return found;
}
