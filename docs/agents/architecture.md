# Arquitetura

Quatro partes, com um sentido só de dependência:

```
conteudo/ + src/placas  ->  scripts/lib (validar, montar)  ->  scripts/build.mjs  ->  dist/
                                                                                       |
src/js (navegador)  <-  lê dist/dados/banco.json e desenha dentro do HTML gerado  <----+
```

O HTML já sai completo do build. O JavaScript acrescenta o que depende da pessoa: simulado, treino, progresso. Sem
JavaScript, todo o conteúdo de estudo continua legível.

## Geração (`scripts/`)

| Arquivo | Papel |
| --- | --- |
| `build.mjs` | ordem das etapas e gravação dos arquivos; nenhuma regra de conteúdo |
| `lib/conteudo.mjs` | única leitura de `conteudo/` e de `site.config.json` |
| `lib/validacao.mjs`, `lib/validacao-questao.mjs` | regras do banco e de uma questão; devolvem listas de erros e avisos |
| `lib/seguranca.mjs` | formato da configuração, CSP, `_headers`, `security.txt` |
| `lib/layout.mjs`, `lib/blocos.mjs` | moldura da página e blocos repetidos (migalhas, anúncio, consentimento) |
| `lib/modulos.mjs` | quais módulos de `src/js/` cada página pré-carrega |
| `lib/paginas.mjs` | ordem das famílias de páginas, que é a ordem do sitemap |
| `lib/paginas/*.mjs` | uma família por arquivo; cada função devolve `{ caminho, titulo, descricao, conteudo, ... }` |

As páginas são funções puras: recebem o `contexto` de `lib/paginas/contexto.mjs` (conteúdo, índices por id e as funções
de URL do site) e devolvem dados. Quem escreve em disco é só o build. É por isso que os testes geram o site inteiro em
memória.

Página nova: função na família certa, incluída na lista exportada no fim do arquivo. Família nova: arquivo em
`lib/paginas/` e uma linha em `FAMILIAS`. O build recusa caminho, título ou descrição repetidos.

## Navegador (`src/js/`)

| Módulo | Papel |
| --- | --- |
| `nucleo.mjs` | regras de estudo: sorteio, correção, revisão espaçada, prontidão. Sem DOM e sem `localStorage` |
| `dados-externos.mjs` | validação do que vem da URL e do `localStorage`, e do que pode virar atributo |
| `armazenamento.mjs` | leitura e gravação das chaves `cnm:` |
| `dom.mjs` | `el()`, `limpar()` e endereços do site |
| `privacidade.mjs` | consentimento, serviços de terceiros e apagar dados |
| `cartao-questao.mjs`, `pratica.mjs` | cartão de questão e a versão com correção na hora |
| `comum.mjs` | carregado em toda página: liga a privacidade e carrega o banco |
| os demais | uma tela cada: `simulado.mjs` (e `simulado-resultado.mjs`), `treino.mjs`, `erradas.mjs`... |

Sentido das importações: tela -> `cartao-questao`/`pratica` -> `dom`/`armazenamento` -> `dados-externos` -> `nucleo`.
`nucleo.mjs` não importa ninguém.

Regra de estudo nova vai para `nucleo.mjs`, com teste no Node. Tela só junta regra, armazenamento e elementos: o quanto
falta para dominar uma questão está em `registrarResposta`, não em `erradas.mjs`.

## Cuidados do build

- Os módulos `.mjs` viram `.js`, e o build troca `from './x.mjs'` por `from './x.js?v=<versão>'` com uma expressão
  regular. Ela aceita só `from './nome.mjs'`: **não use subpasta em `src/js/`, `import()` dinâmico nem `import './x.mjs'`
  sem `from`** sem mudar também `escreverCodigo` em `build.mjs`.
- A versão é o hash de `src/`, `conteudo/` e da configuração. Até um comentário muda o `?v=` de todas as páginas; ao
  comparar dois `dist/`, troque a versão por um valor fixo antes.
- Não use a versão como semente de sorteio nem em dado gravado: ela muda a cada publicação. O simulado para imprimir usa
  uma semente fixa (`SEMENTE_DAS_PROVAS`, em `imprimir.mjs`) para o link de uma prova impressa continuar valendo.
- Sem empacotador, cada `import` é uma requisição, e o navegador só descobre a próxima ao ler a anterior. Por isso a
  página declara todos os módulos com `modulepreload` (`lib/modulos.mjs` calcula a lista). Mesmo assim, prefira poucos
  módulos com papel claro a muitos arquivos pequenos.

## Referências

- [Node.js: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html): um processo por arquivo, padrão entre aspas
- [c8](https://github.com/bcoe/c8): `all` conta também arquivo que nenhum teste carregou
- [ESLint: arquivos de configuração](https://eslint.org/docs/latest/use/configure/configuration-files): `defineConfig` e `globalIgnores`
- [GitHub Actions: uso seguro](https://docs.github.com/en/actions/reference/security/secure-use): SHA completo e permissão mínima
- [web.dev: CSP estrita](https://web.dev/articles/strict-csp) e [módulos e pré-carregamento](https://web.dev/articles/modulepreload)
- [web.dev: melhorias de Core Web Vitals](https://web.dev/articles/top-cwv) e [foco e acessibilidade](https://web.dev/learn/accessibility/focus)
