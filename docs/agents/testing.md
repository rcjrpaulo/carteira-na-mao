# Testes

| Nível | Onde | O que prova |
| --- | --- | --- |
| Regra pura | `nucleo.test.mjs`, `markdown.test.mjs`, `validacao.test.mjs` | sorteio, correção, revisão espaçada, validador |
| Site gerado | `site.test.mjs`, `scripts.test.mjs` | páginas montadas em memória, build e conferência em pasta temporária |
| Segurança | `seguranca.test.mjs` | entradas maliciosas, CSP, SVG, segredos no repositório, fluxos do GitHub |
| Telas | `tela-*.test.mjs`, `telas-estudo.test.mjs` | módulos de `src/js/` rodando em jsdom sobre a página real |
| Ponta a ponta | `scripts/e2e.mjs` | Chrome de verdade; falha se alguma requisição sair do site |

`npm test` roda tudo menos o ponta a ponta. Um arquivo só: `node --test tests/nucleo.test.mjs`.

## Testar uma tela

```js
import { abrir, responder } from './apoio/navegador.mjs';

const tela = await abrir('/treino/', { busca: '?m=sinalizacao', guardado: { 'cnm:v1': estado } });
responder(tela, true);                       // marca a alternativa certa
tela.guardado('cnm:v1');                     // o que ficou gravado
```

`abrir` gera a página com o mesmo código do build e carrega cópias novas dos módulos. Só uma página fica ativa por vez:
abrir a segunda troca o `localStorage` e o `document` globais. `CONFIG_LIGADA` liga anúncios e estatísticas de teste.

## Convenções

- Nome do teste em português, dizendo o comportamento: "três acertos seguidos tiram da caixa".
- Compare com valor escrito à mão ou com o conteúdo de `conteudo/`, nunca com a mesma conta feita pelo código.
- Relógio e sorteio são fixados (`criarRng`, parâmetro `agora`). Nada de esperar por tempo.
- Regra com limite testa os dois lados: 19 reprova, 20 aprova.

## Cobertura

Mínimo de 99% em linhas, funções, ramos e instruções (`.c8rc.json`). Ficam de fora só os scripts que dependem do Chrome
ou são rodados à mão, com o motivo em `_foraDaMedicao`. Cobertura não prova teste: estrague a regra e veja falhar.
