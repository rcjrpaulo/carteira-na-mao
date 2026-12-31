// Página 404.

export function pagina404(site) {
  const { u } = site;
  return {
    caminho: '/404.html',
    titulo: 'Página não encontrada',
    descricao: 'A página que você procurou não existe ou mudou de endereço.',
    noindex: true,
    semAnuncio: true,
    conteudo: `
<h1>Página não encontrada</h1>
<p class="lide">Esta via não tem saída: o endereço não existe ou mudou.</p>
<p class="acoes"><a class="botao" href="${u('/')}">Voltar ao início</a> <a class="botao botao-leve" href="${u('/simulado/')}">Fazer um simulado</a></p>
<ul class="lista-simples">
<li><a href="${u('/questoes/')}">Todas as questões comentadas</a></li>
<li><a href="${u('/placas/')}">Placas de trânsito</a></li>
<li><a href="${u('/guias/')}">Guias para tirar a CNH</a></li>
</ul>`,
  };
}
