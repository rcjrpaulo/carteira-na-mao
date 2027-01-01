// 404 page.

export function notFoundPage(site) {
  const { u } = site;
  return {
    path: '/404.html',
    title: 'Página não encontrada',
    description: 'A página que você procurou não existe ou mudou de endereço.',
    noindex: true,
    noAds: true,
    content: `
<h1>Página não encontrada</h1>
<p class="lead">Esta via não tem saída: o endereço não existe ou mudou.</p>
<p class="actions"><a class="button" href="${u('/')}">Voltar ao início</a> <a class="button button-light" href="${u('/simulado/')}">Fazer um simulado</a></p>
<ul class="plain-list">
<li><a href="${u('/questoes/')}">Todas as questões comentadas</a></li>
<li><a href="${u('/placas/')}">Placas de trânsito</a></li>
<li><a href="${u('/guias/')}">Guias para tirar a CNH</a></li>
</ul>`,
  };
}
