# Architecture

Four parts, with dependencies in a single direction:

```
content/ + src/signs  ->  scripts/lib (validate, assemble)  ->  scripts/build.mjs  ->  dist/
                                                                                        |
src/js (browser)  <-  reads dist/data/bank.json and draws inside the generated HTML  <--+
```

The HTML already leaves the build complete. JavaScript adds what depends on the person: mock exam, practice, progress.
Without JavaScript, all the study content is still readable.

## Generation (`scripts/`)

| File | Role |
| --- | --- |
| `build.mjs` | order of the steps and writing of the files; no content rule |
| `lib/content.mjs` | the only reader of `content/` and of `site.config.json` |
| `lib/validation.mjs`, `lib/question-validation.mjs` | rules of the bank and of one question; they return lists of errors and warnings |
| `lib/security.mjs` | configuration format, CSP, `_headers`, `security.txt` |
| `lib/layout.mjs`, `lib/blocks.mjs` | page frame and repeated blocks (breadcrumbs, ad, consent) |
| `lib/modules.mjs` | which modules of `src/js/` each page preloads |
| `lib/pages.mjs` | order of the page families, which is the order of the sitemap |
| `lib/pages/*.mjs` | one family per file; each function returns `{ path, title, description, content, ... }` |

The pages are pure functions: they receive the `context` of `lib/pages/context.mjs` (content, indexes by id and the URL
functions of the site) and return data. Only the build writes to disk. That is why the tests generate the whole site in
memory.

New page: a function in the right family, included in the list exported at the end of the file. New family: a file in
`lib/pages/` and a line in `FAMILIES`. The build refuses a repeated path, title or description.

## Browser (`src/js/`)

| Module | Role |
| --- | --- |
| `core.mjs` | study rules: drawing, grading, spaced review, readiness. No DOM and no `localStorage` |
| `external-data.mjs` | validation of what comes from the URL and from `localStorage`, and of what may become an attribute |
| `storage.mjs` | reading and writing of the `cnm:` keys |
| `legacy-storage.mjs` | converts, once, the data saved under the old Portuguese keys (until December 2026) |
| `dom.mjs` | `el()`, `clear()` and addresses of the site |
| `privacy.mjs` | consent, third-party services and erasing data |
| `question-card.mjs`, `practice-question.mjs` | question card and the version that grades at once |
| `common.mjs` | loaded on every page: turns privacy on and loads the bank |
| the others | one screen each: `mock-exam.mjs` (and `mock-exam-result.mjs`), `practice.mjs`, `missed.mjs`... |

Direction of the imports: screen -> `question-card`/`practice-question` -> `dom`/`storage` -> `external-data` -> `core`.
`core.mjs` imports nobody.

A new study rule goes into `core.mjs`, with a test in Node. A screen only puts together rule, storage and elements: how
much is left to master a question is in `recordAnswer`, not in `missed.mjs`.

## Build pitfalls

- The `.mjs` modules become `.js`, and the build replaces `from './x.mjs'` with `from './x.js?v=<version>'` using a regular
  expression. It only accepts `from './name.mjs'`: **do not use a subfolder in `src/js/`, dynamic `import()` or
  `import './x.mjs'` without `from`** unless you also change `writeCode` in `build.mjs`.
- The version is the hash of `src/`, `content/` and the configuration. Even a comment changes the `?v=` of every page; when
  comparing two `dist/`, replace the version with a fixed value first.
- Do not use the version as a seed for drawing nor in stored data: it changes with every publication. The printable mock
  exam uses a fixed seed (`EXAM_SEED`, in `print.mjs`) so that the link of a printed exam stays valid.
- Without a bundler, each `import` is a request, and the browser only finds out about the next one after reading the
  previous one. That is why the page declares every module with `modulepreload` (`lib/modules.mjs` works out the list).
  Even so, prefer few modules with a clear role to many small files.

## References

- [Node.js: test runner](https://nodejs.org/docs/latest-v22.x/api/test.html): one process per file, pattern in quotes
- [c8](https://github.com/bcoe/c8): `all` also counts a file that no test loaded
- [ESLint: configuration files](https://eslint.org/docs/latest/use/configure/configuration-files): `defineConfig` and `globalIgnores`
- [GitHub Actions: secure use](https://docs.github.com/en/actions/reference/security/secure-use): full SHA and minimal permission
- [web.dev: strict CSP](https://web.dev/articles/strict-csp) and [modules and preloading](https://web.dev/articles/modulepreload)
- [web.dev: Core Web Vitals improvements](https://web.dev/articles/top-cwv) and [focus and accessibility](https://web.dev/learn/accessibility/focus)
