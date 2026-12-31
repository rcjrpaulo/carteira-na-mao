// Reúne as páginas do site. Cada família em paginas/ devolve uma lista de
// { caminho, titulo, descricao, conteudo, ... } que o build passa para site.pagina().
import { criarContexto } from './paginas/contexto.mjs';
import { paginasDeInicio } from './paginas/inicio.mjs';
import { paginasDeEstudo } from './paginas/estudo.mjs';
import { paginasDeAssuntos } from './paginas/assuntos.mjs';
import { paginasDeQuestoes } from './paginas/questoes.mjs';
import { paginasDePlacas } from './paginas/placas.mjs';
import { paginasDeTabelas } from './paginas/tabelas.mjs';
import { paginasDeGuias } from './paginas/guias.mjs';
import { paginasDeDetran } from './paginas/detran.mjs';
import { contato, sobre, termos } from './paginas/institucionais.mjs';
import { privacidade } from './paginas/privacidade.mjs';

export { pagina404 } from './paginas/nao-encontrada.mjs';

/** A ordem das famílias é a ordem das páginas no sitemap. */
const FAMILIAS = [
  paginasDeInicio,
  paginasDeEstudo,
  paginasDeAssuntos,
  paginasDeQuestoes,
  paginasDePlacas,
  paginasDeTabelas,
  paginasDeGuias,
  paginasDeDetran,
  contexto => [sobre, contato, privacidade, termos].map(pagina => pagina(contexto)),
];

export function gerarPaginas(c, site) {
  const contexto = criarContexto(c, site);
  return { paginas: FAMILIAS.flatMap(familia => familia(contexto)), guias: contexto.guias };
}
