# Content

The format of each file is in `README.md`, section "Formato do conteúdo" (content format). Here, what usually goes wrong.

- **Questions** (`content/questions/<module>.json`): `correctOption` is the index in the file. The screen shuffles the
  options, so none of them may cite another ("todas as anteriores", "alternativa B").
- **Distribution of the answer:** each position holds between 15% and 35% of the correct answers of the file. The validator
  rejects anything outside that and warns when the right one is almost always the longest.
- **Legal basis:** cite the rule in force and check the text on Planalto or gov.br. The rules already checked, and the
  revoked ones that must not come back, are in `NOTES.md`.
- **`noPoints: true`** in `content/tables.json` marks the infraction that suspends the licence directly and therefore adds no points.
- **Guides** (`content/guides/<slug>.md`): they end with "Perguntas frequentes" (frequently asked questions) and "Fontes"
  (sources). HTML is refused; a link is `https://` or internal, and the internal one has to exist.
- **Signs:** name, meaning and tip in `src/signs/catalog.mjs`; our own drawing in `src/signs/drawings.mjs`; a Wikimedia file
  only through `scripts/import-signs.mjs`, which checks licence and sha1.
- **Date:** when reviewing the content, update `checkedOn`. It appears in the footer, in the sitemap and in the privacy policy.

The text of the content is always in Portuguese; only keys and file types are in English.

After editing: `npm run validate && npm test && npm run build && npm run check`.
