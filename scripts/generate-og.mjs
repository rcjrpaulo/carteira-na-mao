// npm run og: generates static/og.png (1200x630), the PNG icons and favicon.ico.
// Uses the Chrome installed on the machine, through puppeteer-core. The images are versioned in static/,
// so the build and the deploy need no browser. Run it again only if the brand changes.
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { ROOT, loadContent } from './lib/content.mjs';
import { chromePath } from './lib/chrome.mjs';

const { config, exam } = loadContent();
const mark = readFileSync(join(ROOT, 'static', 'favicon.svg'), 'utf8');
const font = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

const og = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#1f2a37;color:#f6f4ee;font-family:${font};display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
.road{height:22px;background:repeating-linear-gradient(90deg,#ffc400 0 90px,transparent 90px 150px)}
main{display:flex;align-items:center;gap:56px;padding:0 80px}
main svg{width:250px;height:250px;flex:none}
h1{font-size:92px;line-height:1;letter-spacing:-3px;font-weight:800}
p{font-size:38px;line-height:1.25;margin-top:22px;color:#d9dde3}
ul{list-style:none;display:flex;gap:16px;padding:0 80px 8px}
li{background:#ffc400;color:#14181d;font-weight:800;font-size:27px;padding:10px 22px;border-radius:99px;white-space:nowrap}
</style><div class="road"></div><main>${mark}<div><h1>${config.name}</h1><p>Simulado da prova teórica da CNH com respostas comentadas</p></div></main><ul><li>${exam.questionCount} questões</li><li>${exam.passingScore} acertos para passar</li><li>${exam.minutes} minutos</li><li>grátis, sem cadastro</li></ul><div class="road"></div></html>`;

const icon = (size, margin) =>
  `<!DOCTYPE html><html><meta charset="utf-8"><style>*{margin:0}body{width:${size}px;height:${size}px;background:#1f2a37;display:grid;place-items:center;overflow:hidden}svg{width:${size - margin * 2}px;height:${size - margin * 2}px}</style>${mark}</html>`;
const favicon = size =>
  `<!DOCTYPE html><html><meta charset="utf-8"><style>*{margin:0}html,body{background:transparent}body{width:${size}px;height:${size}px;overflow:hidden}svg{width:${size}px;height:${size}px;display:block}</style>${mark}</html>`;

const profile = mkdtempSync(join(tmpdir(), 'cnm-og-'));
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  userDataDir: profile,
  args: ['--disable-gpu', '--no-first-run'],
});
try {
  const page = await browser.newPage();
  async function shot(html, width, height, options = {}) {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.setContent(html, { waitUntil: 'load' });
    return page.screenshot({ type: 'png', ...options });
  }
  writeFileSync(join(ROOT, 'static', 'og.png'), await shot(og, 1200, 630));
  for (const size of [180, 192, 512])
    writeFileSync(
      join(ROOT, 'static', `icone-${size}.png`),
      await shot(icon(size, Math.round(size * 0.12)), size, size)
    );
  const png32 = await shot(favicon(32), 32, 32, { omitBackground: true });
  // ICO with a single 32x32 PNG inside.
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(32, 6);
  header.writeUInt8(32, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png32.length, 14);
  header.writeUInt32LE(22, 18);
  writeFileSync(join(ROOT, 'static', 'favicon.ico'), Buffer.concat([header, Buffer.from(png32)]));
  console.log('Images generated in static/: og.png, icone-180.png, icone-192.png, icone-512.png, favicon.ico');
} finally {
  await browser.close();
}
