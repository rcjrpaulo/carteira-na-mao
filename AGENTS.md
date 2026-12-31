# AGENTS.md: Carteira na Mão

Guia para agentes de código e para quem vai mexer no projeto. `CLAUDE.md` é um link para este arquivo.

## Contexto do projeto

Simulados e material de estudo para a prova teórica da CNH. Site estático em JavaScript puro: um script em Node lê
`conteudo/`, valida e escreve o HTML em `dist/`, que o GitHub Pages publica. Não há servidor, banco nem cadastro; o
progresso de quem estuda fica no `localStorage`.

O valor do projeto está na exatidão. Uma resposta, um valor de multa ou um artigo de lei errado ensina errado.

## Onde está cada coisa

| Arquivo | Quando ler |
| --- | --- |
| `docs/agents/architecture.md` | antes de criar arquivo, mover código ou mudar quem importa quem |
| `docs/agents/testing.md` | antes de escrever ou rodar testes |
| `docs/agents/content.md` | antes de mexer em questões, guias, placas ou tabelas |
| `NOTAS.md` | fontes legais, decisões e pendências |
| `README.md` | configuração, publicação e formato completo do conteúdo |
| `docs/agents/skills/*.md` | guias de planejar, implementar, testar, revisar e simplificar (`/plan`, `/implement`, `/test`, `/review`, `/simplify`) |

## Restrições absolutas

1. **Não mude as chaves `cnm:` nem o formato do que é gravado no `localStorage`** (`cnm:v1`, `cnm:simulado`, `cnm:qdd`,
   `cnm:consentimento`). Quem já usa o site perderia o progresso. O formato está em `normalizarEstado`.
2. **Dado de fora só entra por `src/js/dados-externos.mjs`.** Vale para URL e `localStorage`.
3. **Nada de `innerHTML`, `eval` ou script embutido.** Elemento nasce em `el()` (`src/js/dom.mjs`). A CSP e um teste recusam o resto.
4. **Nenhuma requisição a terceiros sem consentimento.** Script do Google só é carregado em `src/js/privacidade.mjs`.
5. **Nenhuma dependência em `dependencies`.** Ferramenta de desenvolvimento nova também entra na lista do teste de dependências.
6. **Questão nova é original e cita a norma.** Id nunca é reaproveitado. Valor de multa só muda com a lei, junto do teste que o trava.
7. **URLs publicadas não mudam** (`/questoes/<id>/`, `/placas/<slug>/`, `/guias/<slug>/`): estão no Google e no sitemap.
8. **Nada de segredo, e-mail pessoal ou caminho da sua máquina** em arquivo versionado. Há teste para isso.

## Stack

Node 22 (`.nvmrc`), módulos ES nativos no Node e no navegador, sem empacotador. Testes com `node:test`, `jsdom` e `c8`;
ponta a ponta com `puppeteer-core` no Chrome instalado. ESLint, Prettier, Husky e lint-staged.

## Estrutura de pastas

```
conteudo/              questões, guias, placas importadas, tabelas, estados
src/placas.mjs         catálogo público das placas; dados, desenhos e marcas viárias em src/placas/
src/js/                código do navegador (uma pasta só, sem subpastas: ver architecture.md)
src/css/site.css       estilo
scripts/build.mjs      gera dist/; os outros scripts são os comandos do package.json
scripts/lib/           leitura do conteúdo, validação, moldura, Markdown, segurança
scripts/lib/paginas/   um arquivo por família de páginas
static/                favicon, ícones e imagem de compartilhamento
tests/                 node --test; tests/apoio/ tem o navegador de mentira
```

## Comandos

```
npm ci --ignore-scripts   # instala; depois "npm run prepare" liga os hooks
npm run lint              # ESLint (lint:fix corrige)
npm run format:check      # Prettier (format corrige)
npm run validar           # questões e guias
npm test                  # testes
npm run coverage          # testes com mínimo de 99% em linhas, funções e ramos
npm run build             # gera dist/
npm run check             # links, SEO básico e segurança do que foi gerado
npm run e2e               # navegador de verdade; precisa do build e da porta 8102 livre
```

## Lint, formatação e hooks

- Limites: 400 linhas por arquivo, 80 por função, complexidade 15. Testes e e2e ficam fora do limite de tamanho.
- `eslint-disable` só na linha e com o motivo depois de `--`.
- `src/js/` só aceita sintaxe até ES2021: o arquivo chega ao celular como foi escrito.
- O Prettier não toca em `conteudo/`, `docs/`, `static/`, Markdown nem HTML.
- `commit-msg` exige Conventional Commits; `pre-commit` passa ESLint e Prettier no que mudou; `pre-push` roda lint e cobertura.

## Git e publicação

- Push na `main` publica o site (`.github/workflows/deploy.yml`). Trabalhe em branch; `ci.yml` confere o pull request.
- Mensagens em português: `fix(simulado): corrige a contagem de questões em branco`.
- `dist/` e `coverage/` nunca são versionados.
- A formatação automática fica em commit próprio, listado em `.git-blame-ignore-revs`.

## Segurança

- Toda página leva CSP com `default-src 'self'`. Domínio do Google só entra quando o serviço está ligado (`diretivasCsp`).
- Placa vinda de fora passa por `limparSvg` ao importar e por `problemasDoSvg` no build.
- `emailContato` vazio impede ligar anúncios ou estatísticas: a política de privacidade precisa de um canal.
- Actions são oficiais e fixadas pelo SHA; o padrão dos fluxos é só leitura.

## Definition of Done

- [ ] `lint`, `format:check`, `validar`, `coverage`, `build` e `check` passam
- [ ] Mudou tela ou código do navegador: `npm run e2e` passa e a página foi aberta
- [ ] Mudou `scripts/lib/`: o `dist/` de antes e o de depois foram comparados, e cada diferença tem explicação
- [ ] Comportamento novo tem teste que falha sem ele
- [ ] `README.md` e `docs/agents/` acompanham a mudança
