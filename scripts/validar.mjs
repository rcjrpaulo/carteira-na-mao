// npm run validar: confere o banco de questões e os guias. Sai com código 1 se houver erro.
import { carregarConteudo } from './lib/conteudo.mjs';
import { chamadoDireto } from './lib/cli.mjs';
import { validarBanco, validarGuias } from './lib/validacao.mjs';

/** Escreve o relatório do banco e dos guias. Devolve true se não há erro. */
export function validar(c) {
  const banco = validarBanco({
    bancos: c.bancos,
    modulos: c.modulos,
    prova: c.prova,
    codigosPlacas: new Set(c.placas.map(p => p.codigo)),
  });
  const guias = validarGuias(c.guias);
  const erros = [...banco.erros, ...guias.erros];
  const avisos = [...banco.avisos, ...guias.avisos];

  console.log(`Questões: ${banco.resumo.total}`);
  for (const m of c.modulos)
    console.log(
      `  ${m.id.padEnd(20)} ${String(banco.resumo.porModulo[m.id] || 0).padStart(4)}  (simulado usa ${c.prova.distribuicao[m.id]})`
    );
  const t = banco.resumo.posicoes.reduce((s, n) => s + n, 0) || 1;
  console.log(
    `Posição da correta: ${banco.resumo.posicoes.map((n, i) => `${i}: ${n} (${Math.round((n / t) * 100)}%)`).join('  ')}`
  );
  console.log(`Guias: ${c.guias.length}  Placas no catálogo: ${c.placas.length}`);
  for (const a of avisos) console.log(`AVISO  ${a}`);
  for (const e of erros) console.error(`ERRO   ${e}`);
  if (erros.length) {
    console.error(`\n${erros.length} erro(s). Corrija antes de publicar.`);
    return false;
  }
  console.log(`\nTudo certo: 0 erros, ${avisos.length} aviso(s).`);
  return true;
}

if (chamadoDireto(import.meta.url) && !validar(carregarConteudo())) process.exit(1);
