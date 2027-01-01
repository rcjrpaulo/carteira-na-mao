# Tests

| Level | Where | What it proves |
| --- | --- | --- |
| Pure rule | `core.test.mjs`, `markdown.test.mjs`, `validation.test.mjs` | drawing, grading, spaced review, validator |
| Generated site | `site.test.mjs`, `scripts.test.mjs` | pages assembled in memory, build and check in a temporary folder |
| Security | `security.test.mjs` | malicious input, CSP, SVG, secrets in the repository, GitHub workflows |
| Screens | `screen-*.test.mjs`, `study-screens.test.mjs`, `dom.test.mjs` | modules of `src/js/` running in jsdom on the real page |
| Old data | `legacy-storage.test.mjs` | data saved by the Portuguese version of the site is converted and keeps working |
| End to end | `scripts/e2e.mjs` | real Chrome; fails if any request leaves the site |

`npm test` runs everything except the end to end. A single file: `node --test tests/core.test.mjs`.

## Testing a screen

```js
import { open, answerWith } from './support/browser.mjs';

const screen = await open('/treino/', { search: '?m=sinalizacao', stored: { 'cnm:state': state } });
answerWith(screen, true);                    // ticks the right option
screen.stored('cnm:state');                  // what was saved
```

`open` generates the page with the same code as the build and loads new copies of the modules. Only one page is active at
a time: opening the second one replaces the global `localStorage` and `document`. `CONFIG_ENABLED` turns on test ads and
analytics.

## Conventions

- Test name in English, stating the behaviour: "three correct answers in a row take it out of the box". The text the
  visitor sees is checked in Portuguese, as it appears on the page.
- Compare with a value written by hand or with the content of `content/`, never with the same calculation done by the code.
- Clock and drawing are fixed (`createRng`, parameter `now`). No waiting for time to pass.
- A rule with a limit tests both sides: 19 fails, 20 passes.

## Coverage

Minimum of 99% in lines, functions, branches and statements (`.c8rc.json`). Only the scripts that depend on Chrome or are
run by hand are left out, with the reason in `_leftOutOfCoverage`. Coverage does not prove a test: break the rule and see it fail.
