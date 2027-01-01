// Gathers the pages of the site. Each family in pages/ returns a list of
// { path, title, description, content, ... } that the build passes to site.page().
import { createContext } from './pages/context.mjs';
import { homePages } from './pages/home.mjs';
import { studyPages } from './pages/study.mjs';
import { subjectPages } from './pages/subjects.mjs';
import { questionPages } from './pages/questions.mjs';
import { signPages } from './pages/signs.mjs';
import { tablePages } from './pages/tables.mjs';
import { guidePages } from './pages/guides.mjs';
import { detranPages } from './pages/detran.mjs';
import { contact, about, terms } from './pages/institutional.mjs';
import { privacy } from './pages/privacy.mjs';

export { notFoundPage } from './pages/not-found.mjs';

/** The order of the families is the order of the pages in the sitemap. */
const FAMILIES = [
  homePages,
  studyPages,
  subjectPages,
  questionPages,
  signPages,
  tablePages,
  guidePages,
  detranPages,
  context => [about, contact, privacy, terms].map(page => page(context)),
];

export function generatePages(c, site) {
  const context = createContext(c, site);
  return { pages: FAMILIES.flatMap(family => family(context)), guides: context.guides };
}
