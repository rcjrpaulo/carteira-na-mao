# AGENTS.md: Carteira na Mão

Guide for code agents and for whoever is going to work on the project. `CLAUDE.md` is a link to this file.

## Project context

Mock exams and study material for the written test of the Brazilian driver's licence (CNH). Static site in plain
JavaScript: a Node script reads `content/`, validates it and writes the HTML to `dist/`, which GitHub Pages publishes.
There is no server, database or sign-up; the progress of whoever is studying stays in `localStorage`.

The value of the project is accuracy. A wrong answer, fine amount or article of law teaches the wrong thing.

## Where everything is

| File | When to read |
| --- | --- |
| `docs/agents/architecture.md` | before creating a file, moving code or changing who imports whom |
| `docs/agents/testing.md` | before writing or running tests |
| `docs/agents/content.md` | before touching questions, guides, signs or tables |
| `NOTES.md` | legal sources, decisions and pending items |
| `README.md` | configuration, publishing and the full content format (in Portuguese) |
| `docs/agents/skills/*.md` | guides to plan, implement, test, review and simplify (`/plan`, `/implement`, `/test`, `/review`, `/simplify`) |

## Language

Code, comments, tests, docs and commits are in English. The exception is `README.md`, in Portuguese because the project
has a Portuguese name. Everything the visitor reads is in Portuguese: texts, labels, messages, `aria-label`, titles and
all of the content. Published addresses stay in Portuguese too: paths, page anchors, question module and topic ids,
guide file names and the folder `/assets/placas/`.

## Absolute restrictions

1. **Do not change the `cnm:` keys nor the format of what is written to `localStorage`** (`cnm:state`, `cnm:mock-exam`,
   `cnm:daily-question`, `cnm:consent`) without a migration. Whoever already uses the site would lose their progress. The
   format is in `normalizeState`. `src/js/legacy-storage.mjs` converts the data of the old Portuguese keys: keep it.
2. **Outside data only comes in through `src/js/external-data.mjs`.** This applies to the URL and to `localStorage`.
3. **No `innerHTML`, `eval` or inline script.** Elements are born in `el()` (`src/js/dom.mjs`). The CSP and a test refuse the rest.
4. **No request to third parties without consent.** Google scripts are only loaded in `src/js/privacy.mjs`.
5. **No dependency in `dependencies`.** A new development tool also goes into the list of the dependencies test.
6. **A new question is original and cites the legal rule.** An id is never reused. A fine amount only changes with the law, together with the test that locks it.
7. **Published URLs do not change** (`/questoes/<id>/`, `/placas/<slug>/`, `/guias/<slug>/`): they are on Google and in the sitemap.
8. **No secret, personal e-mail or path of your machine** in a versioned file. There is a test for that.

## Stack

Node 22 (`.nvmrc`), native ES modules in Node and in the browser, no bundler. Tests with `node:test`, `jsdom` and `c8`;
end to end with `puppeteer-core` on the installed Chrome. ESLint, Prettier, Husky and lint-staged.

## Folder structure

```
content/               questions, guides, imported signs, tables, states
src/signs.mjs          public catalog of the signs; data, drawings and road markings in src/signs/
src/js/                browser code (a single folder, no subfolders: see architecture.md)
src/css/site.css       style
scripts/build.mjs      generates dist/; the other scripts are the commands of package.json
scripts/lib/           content reading, validation, page frame, Markdown, security
scripts/lib/pages/     one file per family of pages
static/                favicon, icons and sharing image
tests/                 node --test; tests/support/ has the fake browser
```

## Commands

```
npm ci --ignore-scripts   # installs; then "npm run prepare" turns the hooks on
npm run lint              # ESLint (lint:fix fixes)
npm run format:check      # Prettier (format fixes)
npm run validate          # questions and guides
npm test                  # tests
npm run coverage          # tests with a minimum of 99% in lines, functions and branches
npm run build             # generates dist/
npm run check             # links, basic SEO and security of what was generated
npm run e2e               # real browser; needs the build and port 8102 free
```

## Lint, formatting and hooks

- Limits: 400 lines per file, 80 per function, complexity 15. Tests and e2e are exempt from the size limit.
- `eslint-disable` only on the line and with the reason after `--`.
- `src/js/` only accepts syntax up to ES2021: the file reaches the phone as it was written.
- Prettier does not touch `content/`, `docs/`, `static/`, Markdown or HTML.
- `commit-msg` requires Conventional Commits; `pre-commit` runs ESLint and Prettier on what changed; `pre-push` runs lint and coverage.

## Git and publishing

- A push to `main` publishes the site (`.github/workflows/deploy.yml`). Work on a branch; `ci.yml` checks the pull request.
- Messages in English: `fix(mock-exam): correct the count of blank questions`.
- `dist/` and `coverage/` are never versioned.
- Automatic formatting goes in its own commit, listed in `.git-blame-ignore-revs`.

## Security

- Every page carries a CSP with `default-src 'self'`. A Google domain only enters when the service is on (`cspDirectives`).
- A sign that comes from outside goes through `cleanSvg` on import and through `svgProblems` in the build.
- An empty `contactEmail` prevents turning on ads or analytics: the privacy policy needs a channel.
- Actions are official and pinned by SHA; the default of the workflows is read only.

## Definition of Done

- [ ] `lint`, `format:check`, `validate`, `coverage`, `build` and `check` pass
- [ ] Changed a screen or browser code: `npm run e2e` passes and the page was opened
- [ ] Changed `scripts/lib/`: the `dist/` from before and after were compared, and every difference has an explanation
- [ ] New behaviour has a test that fails without it
- [ ] `README.md` and `docs/agents/` keep up with the change
