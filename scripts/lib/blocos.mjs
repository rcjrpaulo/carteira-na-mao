// Pedaços de HTML que se repetem nas páginas. Os de monetização e o aviso de privacidade só existem
// quando o serviço está ligado na configuração. Cada função recebe o `site` de criarSite().
import { esc } from './markdown.mjs';

export function adSlot({ temAds, config }, posicao) {
  if (!temAds) return '';
  return `<aside class="ad-slot" data-ad="${esc(posicao)}" aria-label="Publicidade"><span class="ad-rotulo">Publicidade</span><ins class="adsbygoogle" data-ad-client="${esc(config.adsenseClient)}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
}

export function blocoApoio({ config }) {
  if (!config.pixChave) return '';
  return `<section class="apoio" aria-labelledby="apoio-titulo"><h2 id="apoio-titulo">Apoie o projeto</h2><p>O Carteira na Mão é gratuito e não exige cadastro. Se o site ajudou você, uma contribuição de qualquer valor por Pix ajuda a manter e ampliar o banco de questões.</p><p class="pix"><span>Chave Pix:</span> <code id="pix-chave">${esc(config.pixChave)}</code> <button type="button" class="botao botao-leve" data-copiar="#pix-chave">Copiar chave</button></p></section>`;
}

export function blocoAfiliados({ afiliados }) {
  if (!afiliados.length) return '';
  return `<aside class="afiliados" aria-labelledby="afiliados-titulo"><h2 id="afiliados-titulo">Indicações <span class="selo-afiliado">links de afiliado</span></h2><p>Os links abaixo são de afiliado: se você comprar por eles, o site pode receber uma comissão, sem custo extra para você.</p><ul>${afiliados
    .map(
      ([, a]) =>
        `<li><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.rotulo)}</a> <span class="selo-afiliado">link de afiliado</span>${a.descricao ? `<br><span class="suave">${esc(a.descricao)}</span>` : ''}</li>`
    )
    .join('')}</ul></aside>`;
}

export function migalhasHtml({ u }, migalhas) {
  if (!migalhas || !migalhas.length) return '';
  const itens = [['/', 'Início'], ...migalhas];
  return `<nav class="migalhas" aria-label="Você está em"><ol>${itens
    .map(([caminho, rotulo], i) =>
      i === itens.length - 1
        ? `<li aria-current="page">${esc(rotulo)}</li>`
        : `<li><a href="${u(caminho)}">${esc(rotulo)}</a></li>`
    )
    .join('')}</ol></nav>`;
}

export function migalhasLd({ abs }, migalhas, caminho) {
  const itens = [['/', 'Início'], ...migalhas];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: itens.map(([c, rotulo], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: rotulo,
      item: abs(i === itens.length - 1 ? caminho : c),
    })),
  };
}

// Aviso de privacidade. Só existe quando AdSense ou GA4 estão configurados. Nada de terceiros
// é carregado antes da escolha; aceitar e recusar têm o mesmo destaque; as caixas vêm desmarcadas.
export function consentimentoHtml({ u, temAds, temGa, precisaConsentimento }) {
  if (!precisaConsentimento) return '';
  const servicos = [temAds ? 'exibir anúncios' : '', temGa ? 'contar as visitas' : ''].filter(Boolean).join(' e ');
  return `<div class="consentimento" id="consentimento" hidden role="dialog" aria-labelledby="consentimento-titulo" aria-describedby="consentimento-texto"><div class="largura">
<h2 id="consentimento-titulo">Sua privacidade</h2>
<p id="consentimento-texto">O site funciona sem cookies e sem cadastro. Com a sua permissão, ele também carrega serviços do Google para ${servicos}. Nada disso é carregado antes da sua resposta, e recusar não tira nenhuma função do site. Seu progresso de estudo fica só no seu navegador, qualquer que seja a escolha. Detalhes na <a href="${u('/privacidade/')}">política de privacidade</a>.</p>
<fieldset id="consentimento-opcoes" hidden><legend>Marque o que você aceita</legend>
${temAds ? '<label class="opcao-linha" for="consentir-ads"><input type="checkbox" id="consentir-ads"><span><strong>Anúncios</strong> (Google AdSense): usa cookies para exibir e medir anúncios, que podem ser personalizados.</span></label>' : ''}
${temGa ? '<label class="opcao-linha" for="consentir-ga"><input type="checkbox" id="consentir-ga"><span><strong>Estatísticas de visita</strong> (Google Analytics 4): usa cookies para contar páginas vistas e a origem das visitas.</span></label>' : ''}
<p class="consentimento-botoes"><button type="button" class="botao" data-consentir="salvar">Salvar minhas escolhas</button></p>
</fieldset>
<p class="consentimento-botoes"><button type="button" class="botao" data-consentir="tudo">Aceitar tudo</button> <button type="button" class="botao" data-consentir="nada">Recusar tudo</button> <button type="button" class="botao botao-leve" data-consentir="escolher">Escolher</button></p>
</div></div>`;
}
