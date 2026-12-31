// Guias em Markdown (conteudo/guias/): a lista e uma página por guia.
import { esc, dataExtenso } from '../layout.mjs';

function listaDeGuias(contexto) {
  const { u, blocoAfiliados, config, guias } = contexto;
  return {
    caminho: '/guias/',
    titulo: 'Guias para tirar a CNH: passo a passo, custos, provas e regras',
    descricao: `${guias.length} guias originais sobre como tirar a CNH hoje: processo passo a passo, CNH sem autoescola, custos, prova teórica e prática, PPD, pontos e renovação.`,
    migalhas: [['/guias/', 'Guias']],
    conteudo: `
<h1>Guias</h1>
<p class="lide">Textos originais da Equipe ${esc(config.nome)}, escritos a partir da legislação e das páginas oficiais, com as fontes no fim de cada um.</p>
<ul class="lista-guias">
${guias.map(g => `<li><a href="${u(`/guias/${g.slug}/`)}">${esc(g.dados.titulo)}</a><span>${esc(g.dados.resumo)}</span></li>`).join('\n')}
</ul>
${blocoAfiliados()}`,
  };
}

function guia(contexto, g) {
  const { u, abs, adSlot, blocoAfiliados, config, guias } = contexto;
  const outros = guias.filter(x => x.slug !== g.slug).slice(0, 4);
  return {
    caminho: `/guias/${g.slug}/`,
    titulo: g.dados.titulo,
    descricao: g.dados.descricao,
    ogTipo: 'article',
    migalhas: [
      ['/guias/', 'Guias'],
      [`/guias/${g.slug}/`, g.dados.titulo],
    ],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: g.dados.titulo,
        description: g.dados.descricao,
        inLanguage: 'pt-BR',
        datePublished: g.dados.atualizado,
        dateModified: g.dados.atualizado,
        author: { '@type': 'Organization', name: `Equipe ${config.nome}`, url: abs('/sobre/') },
        publisher: { '@type': 'Organization', name: config.nome, url: abs('/') },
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
                name: f.pergunta,
                acceptedAnswer: { '@type': 'Answer', text: f.texto },
              })),
            },
          ]
        : []),
    ],
    conteudo: `
<article class="guia">
<p class="sobretitulo">Guia</p>
<h1>${esc(g.dados.titulo)}</h1>
<p class="lide">${esc(g.dados.resumo)}</p>
<p class="assinatura">Por Equipe ${esc(config.nome)} · atualizado em <time datetime="${g.dados.atualizado}">${dataExtenso(g.dados.atualizado)}</time></p>
${g.sumario.length > 2 ? `<nav class="sumario" aria-label="Neste guia"><h2>Neste guia</h2><ol>${g.sumario.map(s => `<li><a href="#${s.id}">${esc(s.texto)}</a></li>`).join('')}${g.faq.length ? '<li><a href="#perguntas-frequentes">Perguntas frequentes</a></li>' : ''}</ol></nav>` : ''}
${g.html}
${adSlot('guia')}
${g.faq.length ? `<h2 id="perguntas-frequentes">Perguntas frequentes</h2>\n${g.faq.map(f => `<details class="faq"><summary>${esc(f.pergunta)}</summary>${f.html}</details>`).join('\n')}` : ''}
${g.fontes.length ? `<h2 id="fontes">Fontes</h2>\n<ul class="fontes">${g.fontes.map(f => `<li>${f.url ? `<a href="${esc(f.url)}" rel="noopener noreferrer external">${esc(f.rotulo)}</a>` : esc(f.rotulo)}${f.resto ? ` ${esc(f.resto)}` : ''}</li>`).join('')}</ul>\n<p class="suave">Fontes consultadas em ${dataExtenso(g.dados.atualizado)}. Regras e valores mudam: confirme sempre na fonte oficial.</p>` : ''}
</article>
${blocoAfiliados()}
<section aria-labelledby="t-mais-guias">
<h2 id="t-mais-guias">Continue lendo</h2>
<ul class="lista-guias">${outros.map(x => `<li><a href="${u(`/guias/${x.slug}/`)}">${esc(x.dados.titulo)}</a><span>${esc(x.dados.resumo)}</span></li>`).join('\n')}</ul>
<p class="acoes"><a class="botao" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve" href="${u('/guias/')}">Todos os guias</a></p>
</section>`,
  };
}

export const paginasDeGuias = contexto => [listaDeGuias(contexto), ...contexto.guias.map(g => guia(contexto, g))];
