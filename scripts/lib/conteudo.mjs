// Carrega todo o conteúdo do site a partir de conteudo/ e site.config.json.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listarPlacas } from '../../src/placas.mjs';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lerJson = (...p) => JSON.parse(readFileSync(join(...p), 'utf8'));

/** Lê o site.config.json. A variável CNM_CONFIG aponta outro arquivo (usado nos testes de ponta a ponta). */
export function carregarConfig(raiz = RAIZ) {
  return process.env.CNM_CONFIG ? lerJson(process.env.CNM_CONFIG) : lerJson(raiz, 'site.config.json');
}

/** Pasta do site gerado. A variável CNM_DIST aponta outra (usada nos testes, junto com CNM_CONFIG). */
export const pastaDoSite = (env = process.env) => env.CNM_DIST || join(RAIZ, 'dist');

export function carregarLicencas(raiz = RAIZ) {
  const caminho = join(raiz, 'conteudo', 'placas', 'LICENCAS.json');
  if (!existsSync(caminho)) return {};
  const dados = lerJson(caminho);
  const saida = {};
  for (const [codigo, item] of Object.entries(dados.arquivos || {})) {
    if (existsSync(join(raiz, 'conteudo', 'placas', 'commons', item.arquivo))) saida[codigo] = item;
  }
  return saida;
}

export function carregarConteudo(raiz = RAIZ) {
  const config = carregarConfig(raiz);
  const prova = lerJson(raiz, 'conteudo', 'prova.json');
  const modulos = lerJson(raiz, 'conteudo', 'modulos.json');
  const estados = lerJson(raiz, 'conteudo', 'estados.json');
  const tabelas = lerJson(raiz, 'conteudo', 'tabelas.json');
  const licencas = carregarLicencas(raiz);
  const placas = listarPlacas(licencas);
  const arquivosQuestoes = readdirSync(join(raiz, 'conteudo', 'questoes'))
    .filter(f => f.endsWith('.json'))
    .sort();
  const bancos = arquivosQuestoes.map(arquivo => ({
    arquivo,
    questoes: lerJson(raiz, 'conteudo', 'questoes', arquivo),
  }));
  const ordemModulos = new Map(modulos.map((m, i) => [m.id, i]));
  const questoes = bancos
    .flatMap(b => b.questoes)
    .sort((a, b) => (ordemModulos.get(a.modulo) ?? 99) - (ordemModulos.get(b.modulo) ?? 99) || (a.id < b.id ? -1 : 1));
  const guias = readdirSync(join(raiz, 'conteudo', 'guias'))
    .filter(f => f.endsWith('.md'))
    .sort()
    .map(arquivo => ({
      slug: arquivo.replace(/\.md$/, ''),
      texto: readFileSync(join(raiz, 'conteudo', 'guias', arquivo), 'utf8'),
    }));
  return { config, prova, modulos, estados, tabelas, licencas, placas, bancos, questoes, guias };
}
