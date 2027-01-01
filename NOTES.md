# Project notes

Checked on 30/12/2026. All the sources below were consulted on that date. Names of Brazilian laws and agencies are kept in
Portuguese so that they can be looked up: Resolução (resolution) and Portaria (ordinance) are federal rules, CTB is the
Brazilian traffic code, Detran is the traffic department of each state, and Contran and Senatran are the federal bodies.

## What was confirmed about the written test

Main source: Resolução Contran nº 1.020, of 1/12/2025 (read in full).
https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf

- Multiple choice, 4 options, one correct, closed book (art. 31).
- 30 questions taken from Senatran's national question bank, Banco Nacional de Questões (art. 33, caput and § 1º).
- Minimum time of 1 hour, doubled for dyslexia, ADHD and ASD (art. 33, § 2º).
- Pass with at least 20 correct answers; no limit of attempts; the second one may be without a new fee (art. 34).
- Format (electronic or paper; in person, hybrid or remote) defined by each Detran (art. 32).
- Theory course without a minimum number of hours, with a free option from Senatran (arts. 20 and 21).
- Practical lessons: minimum of 2 hours (art. 38). Practical exam: score starting at zero, faults with weights
  1, 2, 4 and 6, passed with up to 10 points (arts. 41 to 47). PPD (provisional licence) of 1 year (arts. 48 to 51).

Content of the test: Portaria Senatran nº 923/2025, four blocks (road signs and markings; infractions; rules of
circulation, conduct and defensive driving; environment and first aid).
https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf

Other sources:

- Compiled CTB (Lei nº 9.503/1997): https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm
  Fine amounts (art. 258): gravíssima R$ 293,47; grave R$ 195,23; média R$ 130,16; leve R$ 88,38.
  Points (art. 259): 7, 5, 4 and 3. Suspension (art. 261): 20, 30 or 40 points. Speeds: art. 61.
- Portaria Senatran nº 927/2025 (medical and psychological exams, sum of up to R$ 180,00):
  https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9272025.pdf
- Resolução Contran nº 913/2022, art. 4º (minimum tyre tread, 1.6 mm):
  https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao9132022.pdf
- CNH do Brasil programme (app, free course): https://www.gov.br/transportes/pt-br/cnh-do-brasil
- Lei nº 15.428/2026 (automatic renewal): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15428.htm
- Leis nº 15.153/2025 (toxicology test for the first A and B licence) and nº 15.503/2026 (category B up to 4,250 kg
  for electric and hybrid vehicles): checked in the text of the compiled CTB.
- Sites of the 27 Detrans: addresses tested on 30/12/2026 (25 answered 200; GO answered 503 and SE
  refuses automated access, but the addresses are the official ones).

## Decisions

- **Original questions.** We did not find an official file of the Banco Nacional de Questões with a licence for
  reuse. The resolution says that the bank "estará disponível para a sociedade" (will be available to society), but we
  did not find where. Nothing was copied from the official bank or from other sites.
- **Six study modules** inside the four official blocks, so that practice is more fine-grained.
- **The distribution of the mock exam (6, 9, 5, 5, 3, 2)** is the site's choice. Senatran did not publish the criteria.
- **Signs:** regulatory ones and informational examples drawn by code (our own work). Warning signs and
  six regulatory ones come from Wikimedia Commons, all marked as public domain (authors DNIT and
  Denatran). The licence of each file is in `content/signs/LICENSES.json`. The file `A-41b.svg` was
  imported but does not appear in the catalog, because we did not confirm the official name of that variant.
- **No daily schedule in the deploy.** The daily question is worked out in the browser from the date.
- **Page per state** only with the official link of the Detran and the national rules. No state fee
  was published, because we did not check any.
- **Warning triangle at 30 metres** (Resolução Contran 36/1998): we did not confirm whether it is still in force, so no
  question uses that distance.

## Security and LGPD (Brazilian data protection law)

- **No backend, no database, no login.** It is a security decision: the attack surface is only that of a static
  site. No port or service was opened on any server. The test server only listens on 127.0.0.1.
- **Zero requests to third parties by default**, proved in `npm run e2e` (it intercepts everything and fails if any leaves).
- **Opt-in consent** with Consent Mode v2 (denied by default). The choice is valid for 12 months and stays only in the browser.
- **What GitHub Pages does not let us configure:** HTTP headers. That is why the CSP goes through `<meta>`, and these have
  no effect there: `frame-ancestors`/`X-Frame-Options` (the site can be shown inside an iframe of
  another site), `X-Content-Type-Options`, `Permissions-Policy` and our own HSTS (GitHub already forces HTTPS on
  `github.io`). The risk is low because the site has no login or sensitive action, and erasing data takes two
  clicks. All of this starts to apply with `dist/_headers` on Cloudflare Pages or Netlify.
- **Shared storage:** on `user.github.io/project`, all the projects of the same user share the
  same localStorage. The site only reads and erases `cnm:` keys, but another site on the same domain could read them.
  With our own domain this no longer happens.
- **`security.txt`** is only generated with `contactEmail`. On `user.github.io/project` it is not at the root of the
  domain, where the tools look for it; it only really counts with our own domain.
- **Author e-mail in the commits:** the commits carry the name and e-mail configured in git. No file in the
  repository contains a personal e-mail, a secret or a machine path (there is a test for that).

## Pending or uncertain

- `contactEmail` is empty. Without it the privacy policy has no contact channel, and the build does not allow
  turning on ads or analytics.
- The CSP with AdSense and GA4 was tested only with simulated responses. With real ads it may be necessary to
  add Google domains.
- The size of the Banco Nacional de Questões ("about 1,500") only appears in secondary sources.
- These depend on each Detran and were not checked state by state: second attempt without a fee, remote test,
  start date of the toxicology requirement for A and B, self-employed instructor, R$ 180 cap on the exams.
- The regulation of the automatic renewal (Lei 15.428/2026) was still pending; the renewal guide
  also cites a news item from Agência Senado, not only the text of the law.
- The 12 guides were written in one pass and checked for format and cited sources, not sentence by sentence.
- Bank with 104 questions: the mock exams repeat a lot until the bank grows.
- Linux and Windows: `npm run e2e` and `npm run og` were only run on macOS.

## Additions from the expansion of the bank (30/12/2026)
- Mandatory equipment: Resolução Contran 912/2022 was revoked by art. 10 of Resolução Contran 993/2023. Cite 993/2023 (and its Anexo I); do not go back to citing 912.
- First aid: part of the questions relies on the booklet "Noções de Primeiros Socorros no Trânsito" (Denatran/ABRAMET, 2005), checked against the current SAMU 192 (ambulance service) page where they overlap. Question pri-051 (exception for the regular medicine of a heart patient) was removed because it relied only on that old booklet; the id must not be reused.
- Infractions table: infractions punished specifically with suspension of the right to drive carry `noPoints: true` in `content/tables.json` and appear as "não soma pontos" (adds no points) (CTB, art. 259, § 4º, III).
- Road signs: Resolução Contran 160/2004 (old text of Anexo II) was revoked by Resolução 973/2022, which established the Brazilian manual of traffic signs (Manual Brasileiro de Sinalização de Trânsito). In the new questions the legal basis cites the article of the CTB and Resolução 973/2022. The questions about the officer's gestures and whistles (sin-021, sin-061 to sin-064) use only what is identical in the original Anexo II and in Resolução 160; they deserve a review if a new rule on the subject comes out.
- Sign R-32: the tip cites art. 184, III (exclusive lane or road for public transport, included by Lei 13.154/2015); items I and II apply to lanes exclusive to other types of vehicle.
