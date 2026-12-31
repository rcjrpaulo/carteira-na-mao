# Carteira na Mão

[![Publicação](https://github.com/rcjrpaulo/carteira-na-mao/actions/workflows/deploy.yml/badge.svg)](https://github.com/rcjrpaulo/carteira-na-mao/actions/workflows/deploy.yml)

**Acesse o site: [rcjrpaulo.github.io/carteira-na-mao](https://rcjrpaulo.github.io/carteira-na-mao/)**

Site de simulados e estudo para a prova teórica da CNH (Detran). Gratuito, sem cadastro, 100% estático.
Material de estudo independente, sem vínculo com Detran, Senatran ou Contran. As questões são originais.

O que o site tem:

- simulado completo no formato da prova (30 questões, 60 minutos, aprovação com 20 acertos, 4 alternativas);
- treino por assunto, com explicação e base legal em cada questão;
- "Minhas erradas": repete o que a pessoa errou até ela acertar 3 vezes seguidas;
- catálogo de placas em SVG e quiz de placas;
- questão do dia, painel de progresso e simulado para imprimir com gabarito comentado;
- páginas para busca: uma por questão, por assunto, por tema, por placa, três tabelas, 12 guias e 27 estados.

## Exemplos

Toque em um print para abrir a página no site.

[![Página inicial](docs/prints/inicio.png)](https://rcjrpaulo.github.io/carteira-na-mao/)

| [Simulado cronometrado](https://rcjrpaulo.github.io/carteira-na-mao/simulado/) | [Questão de placa](https://rcjrpaulo.github.io/carteira-na-mao/questoes/sin-001/) | [Estudo por assunto](https://rcjrpaulo.github.io/carteira-na-mao/assuntos/sinalizacao/) |
| :---: | :---: | :---: |
| <a href="https://rcjrpaulo.github.io/carteira-na-mao/simulado/"><img src="docs/prints/simulado.png" alt="Simulado cronometrado" height="360"></a> | <a href="https://rcjrpaulo.github.io/carteira-na-mao/questoes/sin-001/"><img src="docs/prints/questao.png" alt="Questão de placa" height="360"></a> | <a href="https://rcjrpaulo.github.io/carteira-na-mao/assuntos/sinalizacao/"><img src="docs/prints/assunto.png" alt="Estudo por assunto" height="360"></a> |

## Por dentro

JavaScript puro com módulos ES, sem framework e sem dependência de execução. Um script em Node gera todas as páginas.

- **Funciona sem JavaScript para ler:** questões, placas, tabelas e guias já saem prontos no HTML. O JavaScript cuida
  do simulado, do treino e do progresso.
- **Regras separadas da tela:** sorteio, correção e revisão espaçada são funções puras, testadas direto no Node.
- **Conteúdo com validador:** o build não publica questão sem base legal, com resposta viciada em uma posição ou com
  alternativa que dependa da ordem.
- **Privacidade por padrão:** nenhuma requisição a terceiros, e um teste no navegador falha se alguma sair.
- **Testes em três níveis:** `node:test`, telas em `jsdom` e Chrome de verdade, com cobertura mínima de 99% exigida para
  publicar.

As decisões e a divisão do código estão em [docs/agents/architecture.md](docs/agents/architecture.md).

## Como rodar

Requer Node 22. O site não tem dependência de execução. As de desenvolvimento são o `puppeteer-core`
(testes de navegador e imagens, com o Chrome já instalado), o `jsdom` (testes das telas), o `c8` (cobertura) e as
ferramentas de lint e formatação.

```
npm ci --ignore-scripts
npm run validar   # confere o banco de questões e os guias
npm test          # testes de lógica, de geração de páginas e de segurança
npm run coverage  # os mesmos testes, com cobertura mínima de 99% (linhas, funções e ramos)
npm run build     # gera o site em dist/
npm run check     # links, SEO básico e segurança das páginas geradas
npm run servir    # http://localhost:8102/carteira-na-mao/ (só na própria máquina)
npm run e2e       # testes no navegador (precisa do build; usa a porta 8102)
npm run og        # refaz og.png, ícones e favicon.ico em static/
```

Variáveis: `PORTA` (porta do `servir` e do `e2e`), `CHROME_PATH` (caminho do Chrome, se não for o padrão),
`CNM_CONFIG` e `CNM_DIST` (outro arquivo de configuração e outra pasta de saída, usados pelo `e2e` e pelos testes).

## Desenvolvimento

```
npm run prepare        # liga os hooks do Git (o npm ci acima não roda scripts)
npm run lint           # ESLint; "npm run lint:fix" corrige o que der
npm run format         # Prettier; "npm run format:check" só confere
```

As mensagens de commit seguem o Conventional Commits. As regras do projeto, para pessoas e para agentes de código, estão
no [AGENTS.md](AGENTS.md). Para o `git blame` pular a formatação automática:
`git config blame.ignoreRevsFile .git-blame-ignore-revs`.

## Como publicar

1. Crie o repositório `carteira-na-mao` no GitHub e envie a branch `main`.
2. Em Settings > Pages, escolha "GitHub Actions" como fonte.
3. O fluxo `.github/workflows/deploy.yml` roda auditoria, lint, validação, testes, build e conferência de links,
   e publica `dist/`. Ele roda a cada push na `main` e também pode ser disparado à mão.

Não há agendamento diário: a questão do dia é escolhida no navegador pela data, sem depender de build.

## Configuração (`site.config.json`)

| Campo | Para que serve |
| --- | --- |
| `nome` | Nome do site. |
| `baseUrl` | Endereço completo, sem barra no fim. Ex.: `https://usuario.github.io/carteira-na-mao`. |
| `basePath` | Caminho do site no domínio. Ex.: `/carteira-na-mao`. Vazio em domínio próprio. |
| `emailContato` | E-mail exibido em Contato e na política de privacidade. Também gera `/.well-known/security.txt`. |
| `adsenseClient` | Código do AdSense (`ca-pub-...`). Vazio: sem anúncios e sem espaço reservado. |
| `ga4Id` | Código do Google Analytics 4 (`G-...`). Vazio: sem medição. |
| `afiliados` | Objeto `{ "chave": { "rotulo", "url", "descricao" } }`. Aparece na página de guias, rotulado "link de afiliado". |
| `pixChave` | Chave Pix. Preenchida, mostra o bloco "Apoie o projeto". |

O build confere esse arquivo e para se algo estiver fora do formato (endereço que não é https, código de
AdSense ou GA4 malformado, e-mail inválido).

### Ligar a monetização

- **Antes de tudo, preencha `emailContato`.** O build se recusa a ligar anúncios ou estatísticas sem ele,
  porque a política de privacidade precisa informar o canal de contato do responsável pelos dados (LGPD).
- **AdSense:** preencha `adsenseClient`. As páginas passam a ter espaços de anúncio rotulados "Publicidade".
- **GA4:** preencha `ga4Id`.
- Com qualquer um dos dois, aparece o aviso de privacidade. Nada do Google é carregado antes de a pessoa
  aceitar, as opções são separadas (anúncios e estatísticas), recusar tem o mesmo destaque de aceitar e o
  rodapé tem o link "Preferências de privacidade" para mudar ou revogar. A política de privacidade e a
  Content-Security-Policy se ajustam sozinhas.
- **Pix e afiliados:** basta preencher os campos.

Depois de ligar anúncios de verdade, abra o site e veja no console do navegador se a Content-Security-Policy
bloqueia algum endereço do Google. A lista de domínios fica em `scripts/lib/seguranca.mjs` (`diretivasCsp`).

### Trocar para domínio próprio

1. Mude `baseUrl` para `https://www.seudominio.com.br` e `basePath` para `""`.
2. No GitHub Pages, configure o domínio (e crie `static/CNAME` com o domínio, para ele ir junto no build).
3. Rode `npm run build && npm run check`. Canonical, sitemap, manifest e todos os links mudam juntos.

Se migrar para Cloudflare Pages ou Netlify, o arquivo `dist/_headers` já leva os cabeçalhos de segurança.

## Segurança e privacidade

- Sem servidor, banco, cadastro ou senha. O progresso fica só no navegador (localStorage, chaves `cnm:`).
- Com a configuração padrão, nenhuma requisição sai para outro domínio. O `npm run e2e` intercepta todas
  as requisições e falha se alguma sair.
- Toda página tem Content-Security-Policy por `<meta>` (`default-src 'self'`, sem script nem estilo
  embutido). Os domínios do Google só entram na política quando AdSense ou GA4 estão configurados.
- O código do navegador não usa `innerHTML`: texto entra como texto. O que vem da URL e do localStorage é
  validado em `src/js/dados-externos.mjs` antes de ser usado.
- SVG de terceiros passa por `scripts/lib/svg.mjs`, que recusa script, eventos e referências externas.
- Antes de cada commit, rode `npm test`: um dos testes procura segredo, e-mail pessoal e caminho de máquina
  nos arquivos do repositório.

## Manutenção

- **Regras mudaram?** Atualize `conteudo/prova.json`, `conteudo/tabelas.json`, as questões e os guias
  afetados, e mude `conferidoEm`. As fontes estão em `NOTAS.md`.
- **Valores de multa** ficam em `conteudo/tabelas.json` (art. 258 do CTB). Um teste trava os valores atuais,
  para ninguém mudar sem querer.
- **Links dos Detrans** ficam em `conteudo/estados.json`. Vale conferir de tempos em tempos.
- **Dependências:** o Dependabot abre PRs semanais para as dependências de desenvolvimento e para as actions.

## Formato do conteúdo

### Questões: `conteudo/questoes/<modulo>.json`

Um arquivo por módulo, com o nome igual ao `id` do módulo em `conteudo/modulos.json`. Cada arquivo é uma
lista de objetos com exatamente estes campos:

```json
{
  "id": "sin-001",
  "modulo": "sinalizacao",
  "tema": "placas-de-regulamentacao",
  "enunciado": "O que a placa abaixo determina ao condutor?",
  "alternativas": ["Texto A.", "Texto B.", "Texto C.", "Texto D."],
  "correta": 1,
  "explicacao": "Por que a resposta é essa, em linguagem simples (mínimo de 60 caracteres).",
  "base": "CTB, art. 208 e Anexo II (placa R-1)",
  "placa": "R-1",
  "dificuldade": 1
}
```

- `id`: prefixo do módulo + hífen + três dígitos, único e nunca reaproveitado. Prefixos: `sin`, `inf`,
  `cir`, `dir`, `pri`, `mei`. Continue a numeração de onde ela parou.
- `modulo` e `tema`: ids que existem em `conteudo/modulos.json`.
- `alternativas`: sempre 4, diferentes entre si. O site embaralha a ordem na tela, então nunca escreva
  "todas as anteriores", "nenhuma das anteriores" nem cite outra alternativa pela letra.
- `correta`: índice (0 a 3) da alternativa certa no arquivo. Distribua entre as quatro posições: o
  validador reprova o arquivo se uma posição ficar com menos de 15% ou mais de 35% das respostas.
- `explicacao`: obrigatória. `base`: obrigatória, e precisa citar a norma ("CTB", "Resolução", "Portaria", "Lei nº", "Decreto" ou "Constituição").
- `placa`: código de uma placa do catálogo (`R-1`, `A-18`...) ou `null`. Se o enunciado diz "a placa
  abaixo", o campo é obrigatório.
- `dificuldade`: 1 (fácil), 2 (média) ou 3 (difícil).
- Texto puro: sem HTML. O validador também avisa quando a alternativa correta é quase sempre a mais longa.

Depois de editar, rode `npm run validar` e `npm test`. O build não publica banco com erro.

A distribuição do simulado por módulo fica em `conteudo/prova.json` (`distribuicao`, soma 30).

### Módulos e temas: `conteudo/modulos.json`

Lista de `{ id, prefixo, nome, bloco, descricao, temas: [{ id, nome, descricao }] }`. `bloco` é o bloco do
conteúdo oficial (Portaria Senatran 923/2025) a que o módulo pertence. Tema novo gera página nova sozinho.

### Guias: `conteudo/guias/<slug>.md`

Markdown simples (títulos `##` e `###`, listas, negrito, links, tabelas, citação com `>`), sem HTML, com
cabeçalho:

```
---
titulo: Como tirar a CNH hoje: passo a passo
descricao: Texto de 120 a 160 caracteres para o Google.
resumo: Uma ou duas frases que abrem a página.
atualizado: 2026-12-30
ordem: 1
---
```

O guia termina com `## Perguntas frequentes` (cada pergunta em `###`, resposta no parágrafo seguinte) e
`## Fontes` (lista de links). Links só `https://` ou internos começando com `/`.

### Placas

- Desenhadas por código em `src/placas/desenhos.mjs` (regulamentação e exemplos de indicação).
- Importadas do Wikimedia Commons em `conteudo/placas/commons/`, com a licença de cada arquivo registrada
  em `conteudo/placas/LICENCAS.json`. Para importar mais:
  `node scripts/importar-placas.mjs <pasta com os .svg> <meta.json>` (formato do `meta.json` no cabeçalho
  do script). Só entram arquivos em domínio público, conferidos pelo sha1 e limpos.
- Nome, significado e dica de cada placa ficam nas listas de `src/placas/catalogo.mjs`.

### Outros dados

- `conteudo/prova.json`: formato da prova e data da conferência.
- `conteudo/tabelas.json`: naturezas, pontos, valores, multiplicadores, infrações comuns e limites de velocidade.
- `conteudo/estados.json`: `{ uf, nome, prep, orgao, url }` dos 27 Detrans.

## Estrutura

```
conteudo/        questões, guias, placas, tabelas, estados
src/js/          código do navegador (nucleo.mjs é a lógica pura, testada no Node)
src/css/         estilo
src/placas/      catálogo e desenho das placas
scripts/         build, validador, conferência de links, servidor local, e2e
static/          favicon, ícones e imagem de compartilhamento
tests/           node --test
```
