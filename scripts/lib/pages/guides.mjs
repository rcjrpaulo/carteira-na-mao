// Guides in Markdown (content/guides/): the list and one page per guide.
import { esc, longDate } from '../layout.mjs';

function guidesList(context) {
  const { u, affiliatesBlock, config, guides } = context;
  return {
    path: '/guias/',
    title: 'Guias para tirar a CNH: passo a passo, custos, provas e regras',
    description: `${guides.length} guias originais sobre como tirar a CNH hoje: processo passo a passo, CNH sem autoescola, custos, prova teórica e prática, PPD, pontos e renovação.`,
    breadcrumbs: [['/guias/', 'Guias']],
    content: `
<h1>Guias</h1>
<p class="lead">Textos originais da Equipe ${esc(config.name)}, escritos a partir da legislação e das páginas oficiais, com as fontes no fim de cada um.</p>
<ul class="guides-list">
${guides.map(g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.data.title)}</a><span>${esc(g.data.summary)}</span></li>`).join('\n')}
</ul>
${affiliatesBlock()}`,
  };
}

function guide(context, g) {
  const { u, abs, adSlot, affiliatesBlock, config, guides } = context;
  const others = guides.filter(x => x.slug !== g.slug).slice(0, 4);
  return {
    path: `/guias/${g.slug}/`,
    title: g.data.title,
    description: g.data.description,
    ogType: 'article',
    breadcrumbs: [
      ['/guias/', 'Guias'],
      [`/guias/${g.slug}/`, g.data.title],
    ],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: g.data.title,
        description: g.data.description,
        inLanguage: 'pt-BR',
        datePublished: g.data.updated,
        dateModified: g.data.updated,
        author: { '@type': 'Organization', name: `Equipe ${config.name}`, url: abs('/sobre/') },
        publisher: { '@type': 'Organization', name: config.name, url: abs('/') },
        mainEntityOfPage: abs(`/guias/${g.slug}/`),
        image: abs('/og.png'),
      },
      ...(g.faq.length
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: g.faq.map(f => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: { '@type': 'Answer', text: f.text },
              })),
            },
          ]
        : []),
    ],
    content: `
<article class="guide">
<p class="eyebrow">Guia</p>
<h1>${esc(g.data.title)}</h1>
<p class="lead">${esc(g.data.summary)}</p>
<p class="byline">Por Equipe ${esc(config.name)} · atualizado em <time datetime="${g.data.updated}">${longDate(g.data.updated)}</time></p>
${g.toc.length > 2 ? `<nav class="toc" aria-label="Neste guia"><h2>Neste guia</h2><ol>${g.toc.map(s => `<li><a href="#${s.id}">${esc(s.text)}</a></li>`).join('')}${g.faq.length ? '<li><a href="#perguntas-frequentes">Perguntas frequentes</a></li>' : ''}</ol></nav>` : ''}
${g.html}
${adSlot('guide')}
${g.faq.length ? `<h2 id="perguntas-frequentes">Perguntas frequentes</h2>\n${g.faq.map(f => `<details class="faq"><summary>${esc(f.question)}</summary>${f.html}</details>`).join('\n')}` : ''}
${g.sources.length ? `<h2 id="fontes">Fontes</h2>\n<ul class="sources">${g.sources.map(f => `<li>${f.url ? `<a href="${esc(f.url)}" rel="noopener noreferrer external">${esc(f.label)}</a>` : esc(f.label)}${f.rest ? ` ${esc(f.rest)}` : ''}</li>`).join('')}</ul>\n<p class="muted">Fontes consultadas em ${longDate(g.data.updated)}. Regras e valores mudam: confirme sempre na fonte oficial.</p>` : ''}
</article>
${affiliatesBlock()}
<section aria-labelledby="t-more-guides">
<h2 id="t-more-guides">Continue lendo</h2>
<ul class="guides-list">${others.map(x => `<li><a href="${u(`/guias/${x.slug}/`)}">${esc(x.data.title)}</a><span>${esc(x.data.summary)}</span></li>`).join('\n')}</ul>
<p class="actions"><a class="button" href="${u('/simulado/')}">Fazer um simulado</a> <a class="button button-light" href="${u('/guias/')}">Todos os guias</a></p>
</section>`,
  };
}

export const guidePages = context => [guidesList(context), ...context.guides.map(g => guide(context, g))];
