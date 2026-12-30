// Carrega todo o conteúdo do site a partir de conteudo/ e site.config.json.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listarPlacas } from '../../src/placas.mjs';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (...p) => readFileSync(join(RAIZ, ...p), 'utf8');
const lerJson = (...p) => JSON.parse(ler(...p));

/** Lê o site.config.json. A variável CNM_CONFIG aponta outro arquivo (usado nos testes de ponta a ponta). */
export function carregarConfig() {
  return process.env.CNM_CONFIG ? JSON.parse(readFileSync(process.env.CNM_CONFIG, 'utf8')) : lerJson('site.config.json');
}

export function carregarLicencas() {
  const caminho = join(RAIZ, 'conteudo', 'placas', 'LICENCAS.json');
  if (!existsSync(caminho)) return {};
  const dados = JSON.parse(readFileSync(caminho, 'utf8'));
  const saida = {};
  for (const [codigo, item] of Object.entries(dados.arquivos || {})) {
    if (existsSync(join(RAIZ, 'conteudo', 'placas', 'commons', item.arquivo))) saida[codigo] = item;
  }
  return saida;
}

export function carregarConteudo() {
  const config = carregarConfig();
  const prova = lerJson('conteudo', 'prova.json');
  const modulos = lerJson('conteudo', 'modulos.json');
  const estados = lerJson('conteudo', 'estados.json');
  const tabelas = lerJson('conteudo', 'tabelas.json');
  const licencas = carregarLicencas();
  const placas = listarPlacas(licencas);
  const arquivosQuestoes = readdirSync(join(RAIZ, 'conteudo', 'questoes')).filter((f) => f.endsWith('.json')).sort();
  const bancos = arquivosQuestoes.map((arquivo) => ({ arquivo, questoes: lerJson('conteudo', 'questoes', arquivo) }));
  const ordemModulos = new Map(modulos.map((m, i) => [m.id, i]));
  const questoes = bancos
    .flatMap((b) => b.questoes)
    .sort((a, b) => (ordemModulos.get(a.modulo) ?? 99) - (ordemModulos.get(b.modulo) ?? 99) || (a.id < b.id ? -1 : 1));
  const guias = readdirSync(join(RAIZ, 'conteudo', 'guias'))
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((arquivo) => ({ slug: arquivo.replace(/\.md$/, ''), texto: ler('conteudo', 'guias', arquivo) }));
  return { config, prova, modulos, estados, tabelas, licencas, placas, bancos, questoes, guias };
}
