// npm run servir: serve dist/ sob o basePath do site.config.json, como no GitHub Pages.
// Uso: node scripts/servir.mjs [porta]   (porta padrão: 8102)
// Só escuta em 127.0.0.1 (não abre o site para a rede) e envia os cabeçalhos de segurança
// de dist/_headers, para testar o site como ele ficaria em uma hospedagem que os aplica.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, resolve, sep } from 'node:path';
import { RAIZ, carregarConfig } from './lib/conteudo.mjs';

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

/** Lê o bloco "/*" de um arquivo _headers. HSTS fica de fora: não faz sentido em http://localhost. */
export function lerHeaders(texto) {
  const saida = {};
  let dentro = false;
  for (const linha of texto.split('\n')) {
    if (/^\S/.test(linha)) dentro = linha.trim() === '/*';
    else if (dentro) {
      const m = /^\s+([A-Za-z-]+):\s*(.+)$/.exec(linha);
      if (m && m[1].toLowerCase() !== 'strict-transport-security') saida[m[1]] = m[2].trim();
    }
  }
  return saida;
}

/** opcoes: { dist, basePath }. Por padrão, dist/ e o basePath do site.config.json. */
export function criarServidor(opcoes = {}) {
  const DIST = resolve(opcoes.dist || join(RAIZ, 'dist'));
  const base = (opcoes.basePath ?? carregarConfig().basePath ?? '').replace(/\/$/, '');
  const seguranca = existsSync(join(DIST, '_headers')) ? lerHeaders(readFileSync(join(DIST, '_headers'), 'utf8')) : {};
  return createServer(async (req, res) => {
    const enviar = async (arquivo, status = 200) => {
      const dados = await readFile(arquivo);
      res.writeHead(status, {
        ...seguranca,
        'content-type': TIPOS[extname(arquivo)] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(dados);
    };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { allow: 'GET, HEAD' });
        return res.end();
      }
      const url = new URL(req.url, 'http://localhost');
      let caminho = decodeURIComponent(url.pathname);
      if (base && caminho === '/') {
        res.writeHead(302, { location: `${base}/` });
        return res.end();
      }
      if (base && !caminho.startsWith(`${base}/`) && caminho !== base) throw new Error('fora do basePath');
      caminho = caminho.slice(base.length) || '/';
      // O arquivo pedido tem de ficar dentro de dist/ (nada de "../").
      let arquivo = resolve(DIST, `.${caminho}`);
      if (arquivo !== DIST && !arquivo.startsWith(DIST + sep)) throw new Error('caminho inválido');
      const info = await stat(arquivo);
      if (info.isDirectory()) {
        if (!url.pathname.endsWith('/')) {
          res.writeHead(301, { location: `${url.pathname}/${url.search}` });
          return res.end();
        }
        arquivo = join(arquivo, 'index.html');
      }
      await enviar(arquivo);
    } catch {
      try {
        await enviar(join(DIST, '404.html'), 404);
      } catch {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('404: rode "npm run build" antes de servir.');
      }
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const porta = Number(process.argv[2] || process.env.PORTA || 8102);
  const base = (carregarConfig().basePath || '').replace(/\/$/, '');
  criarServidor().listen(porta, '127.0.0.1', () =>
    console.log(`Servindo dist/ em http://localhost:${porta}${base}/ (PID ${process.pid})`)
  );
}
