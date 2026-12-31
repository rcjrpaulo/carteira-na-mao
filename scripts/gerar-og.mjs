// npm run og: gera static/og.png (1200x630), os ícones PNG e o favicon.ico.
// Usa o Chrome instalado na máquina, via puppeteer-core. As imagens ficam versionadas em static/,
// então o build e o deploy não precisam de navegador. Rode de novo só se mudar a marca.
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { RAIZ, carregarConteudo } from './lib/conteudo.mjs';
import { caminhoDoChrome } from './lib/chrome.mjs';

const { config, prova } = carregarConteudo();
const marca = readFileSync(join(RAIZ, 'static', 'favicon.svg'), 'utf8');
const fonte = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

const og = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#1f2a37;color:#f6f4ee;font-family:${fonte};display:flex;flex-direction:column;justify-content:space-between;overflow:hidden}
.pista{height:22px;background:repeating-linear-gradient(90deg,#ffc400 0 90px,transparent 90px 150px)}
main{display:flex;align-items:center;gap:56px;padding:0 80px}
main svg{width:250px;height:250px;flex:none}
h1{font-size:92px;line-height:1;letter-spacing:-3px;font-weight:800}
p{font-size:38px;line-height:1.25;margin-top:22px;color:#d9dde3}
ul{list-style:none;display:flex;gap:16px;padding:0 80px 8px}
li{background:#ffc400;color:#14181d;font-weight:800;font-size:27px;padding:10px 22px;border-radius:99px;white-space:nowrap}
</style><div class="pista"></div><main>${marca}<div><h1>${config.nome}</h1><p>Simulado da prova teórica da CNH com respostas comentadas</p></div></main><ul><li>${prova.questoes} questões</li><li>${prova.acertos} acertos para passar</li><li>${prova.minutos} minutos</li><li>grátis, sem cadastro</li></ul><div class="pista"></div></html>`;

const icone = (lado, margem) =>
  `<!DOCTYPE html><html><meta charset="utf-8"><style>*{margin:0}body{width:${lado}px;height:${lado}px;background:#1f2a37;display:grid;place-items:center;overflow:hidden}svg{width:${lado - margem * 2}px;height:${lado - margem * 2}px}</style>${marca}</html>`;
const favicon = lado =>
  `<!DOCTYPE html><html><meta charset="utf-8"><style>*{margin:0}html,body{background:transparent}body{width:${lado}px;height:${lado}px;overflow:hidden}svg{width:${lado}px;height:${lado}px;display:block}</style>${marca}</html>`;

const perfil = mkdtempSync(join(tmpdir(), 'cnm-og-'));
const navegador = await puppeteer.launch({
  executablePath: caminhoDoChrome(),
  headless: true,
  userDataDir: perfil,
  args: ['--disable-gpu', '--no-first-run'],
});
try {
  const pagina = await navegador.newPage();
  async function foto(html, largura, altura, opcoes = {}) {
    await pagina.setViewport({ width: largura, height: altura, deviceScaleFactor: 1 });
    await pagina.setContent(html, { waitUntil: 'load' });
    return pagina.screenshot({ type: 'png', ...opcoes });
  }
  writeFileSync(join(RAIZ, 'static', 'og.png'), await foto(og, 1200, 630));
  for (const lado of [180, 192, 512])
    writeFileSync(
      join(RAIZ, 'static', `icone-${lado}.png`),
      await foto(icone(lado, Math.round(lado * 0.12)), lado, lado)
    );
  const png32 = await foto(favicon(32), 32, 32, { omitBackground: true });
  // ICO com um único PNG de 32x32 dentro.
  const cabecalho = Buffer.alloc(22);
  cabecalho.writeUInt16LE(0, 0);
  cabecalho.writeUInt16LE(1, 2);
  cabecalho.writeUInt16LE(1, 4);
  cabecalho.writeUInt8(32, 6);
  cabecalho.writeUInt8(32, 7);
  cabecalho.writeUInt8(0, 8);
  cabecalho.writeUInt8(0, 9);
  cabecalho.writeUInt16LE(1, 10);
  cabecalho.writeUInt16LE(32, 12);
  cabecalho.writeUInt32LE(png32.length, 14);
  cabecalho.writeUInt32LE(22, 18);
  writeFileSync(join(RAIZ, 'static', 'favicon.ico'), Buffer.concat([cabecalho, Buffer.from(png32)]));
  console.log('Imagens geradas em static/: og.png, icone-180.png, icone-192.png, icone-512.png, favicon.ico');
} finally {
  await navegador.close();
}
