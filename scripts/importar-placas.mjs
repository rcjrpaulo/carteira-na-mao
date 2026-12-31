// Importa placas em SVG do Wikimedia Commons para conteudo/placas/commons/ e registra a licença
// de cada arquivo em conteudo/placas/LICENCAS.json.
//
// Uso: node scripts/importar-placas.mjs <pasta com os .svg> <meta.json>
//
// meta.json: { "<nome do arquivo no Commons>": { arquivoLocal, pagina, url, autor, enviadoPor,
//   licenca, sha1, atribuicaoObrigatoria } } (dados da API do Commons, prop=imageinfo).
// Só entram arquivos com licença "Public domain", que conferem com o sha1 do Commons e que
// passam pela limpeza de scripts/lib/svg.mjs (sem script, eventos, referências externas). O nome local deve ser o código da placa, por exemplo "A-18.svg".
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { RAIZ } from './lib/conteudo.mjs';
import { limparSvg } from './lib/svg.mjs';

const [pasta, caminhoMeta] = process.argv.slice(2);
if (!pasta || !caminhoMeta) {
  console.error('Uso: node scripts/importar-placas.mjs <pasta com os .svg> <meta.json>');
  process.exit(1);
}
const destino = join(RAIZ, 'conteudo', 'placas', 'commons');
mkdirSync(destino, { recursive: true });
const caminhoLicencas = join(RAIZ, 'conteudo', 'placas', 'LICENCAS.json');
const meta = JSON.parse(readFileSync(caminhoMeta, 'utf8'));
const hoje = new Date().toISOString().slice(0, 10);
const registro = existsSync(caminhoLicencas)
  ? JSON.parse(readFileSync(caminhoLicencas, 'utf8'))
  : { nota: '', arquivos: {} };
registro.nota =
  'Placas obtidas no Wikimedia Commons, todas marcadas como domínio público na página do arquivo. As demais placas do site são desenhadas por código em src/placas.mjs (obra própria).';

let importados = 0;
const recusados = [];
for (const [nomeCommons, m] of Object.entries(meta)) {
  const origem = join(pasta, m.arquivoLocal);
  if (!existsSync(origem)) continue;
  const codigo = m.arquivoLocal.replace(/\.svg$/, '');
  if (m.licenca !== 'Public domain') {
    recusados.push(`${codigo}: licença "${m.licenca}"`);
    continue;
  }
  const bytes = readFileSync(origem);
  const sha1 = createHash('sha1').update(bytes).digest('hex');
  if (m.sha1 && m.sha1 !== sha1) {
    recusados.push(`${codigo}: o arquivo baixado não confere com o sha1 informado pelo Commons`);
    continue;
  }
  let svg;
  try {
    svg = limparSvg(bytes.toString('utf8'));
  } catch (erro) {
    recusados.push(`${codigo}: ${erro.message}`);
    continue;
  }
  writeFileSync(join(destino, m.arquivoLocal), svg + '\n');
  registro.arquivos[codigo] = {
    arquivo: m.arquivoLocal,
    titulo: nomeCommons,
    pagina: m.pagina,
    original: m.url,
    autor: m.autor,
    enviadoPor: m.enviadoPor,
    licenca: 'Domínio público (Public domain)',
    atribuicaoObrigatoria: String(m.atribuicaoObrigatoria) === 'true',
    sha1Original: sha1,
    consultadoEm: registro.arquivos[codigo]?.consultadoEm || hoje,
    alteracoes:
      'Remoção de comentários e metadados de editor; estilos embutidos convertidos em atributos; desenho inalterado.',
  };
  importados++;
}
const ordenado = Object.fromEntries(
  Object.entries(registro.arquivos).sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { numeric: true }))
);
writeFileSync(caminhoLicencas, JSON.stringify({ nota: registro.nota, arquivos: ordenado }, null, 2) + '\n');
console.log(`Importados agora: ${importados}. Total registrado: ${Object.keys(ordenado).length}.`);
for (const r of recusados) console.log(`RECUSADO ${r}`);
