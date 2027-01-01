// Pieces of HTML repeated across pages. The monetization ones and the privacy notice only exist
// when the service is enabled in the configuration. Each function receives the `site` from createSite().
import { esc } from './markdown.mjs';

export function adSlot({ hasAds, config }, position) {
  if (!hasAds) return '';
  return `<aside class="ad-slot" data-ad="${esc(position)}" aria-label="Publicidade"><span class="ad-label">Publicidade</span><ins class="adsbygoogle" data-ad-client="${esc(config.adsenseClient)}" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>`;
}

export function supportBlock({ config }) {
  if (!config.pixKey) return '';
  return `<section class="support" aria-labelledby="support-title"><h2 id="support-title">Apoie o projeto</h2><p>O Carteira na Mão é gratuito e não exige cadastro. Se o site ajudou você, uma contribuição de qualquer valor por Pix ajuda a manter e ampliar o banco de questões.</p><p class="pix"><span>Chave Pix:</span> <code id="pix-key">${esc(config.pixKey)}</code> <button type="button" class="button button-light" data-copy="#pix-key">Copiar chave</button></p></section>`;
}

export function affiliatesBlock({ affiliates }) {
  if (!affiliates.length) return '';
  return `<aside class="affiliates" aria-labelledby="affiliates-title"><h2 id="affiliates-title">Indicações <span class="affiliate-badge">links de afiliado</span></h2><p>Os links abaixo são de afiliado: se você comprar por eles, o site pode receber uma comissão, sem custo extra para você.</p><ul>${affiliates
    .map(
      ([, a]) =>
        `<li><a href="${esc(a.url)}" rel="sponsored nofollow noopener noreferrer" target="_blank">${esc(a.label)}</a> <span class="affiliate-badge">link de afiliado</span>${a.description ? `<br><span class="muted">${esc(a.description)}</span>` : ''}</li>`
    )
    .join('')}</ul></aside>`;
}

export function breadcrumbsHtml({ u }, breadcrumbs) {
  if (!breadcrumbs || !breadcrumbs.length) return '';
  const items = [['/', 'Início'], ...breadcrumbs];
  return `<nav class="breadcrumbs" aria-label="Você está em"><ol>${items
    .map(([path, label], i) =>
      i === items.length - 1
        ? `<li aria-current="page">${esc(label)}</li>`
        : `<li><a href="${u(path)}">${esc(label)}</a></li>`
    )
    .join('')}</ol></nav>`;
}

export function breadcrumbsLd({ abs }, breadcrumbs, path) {
  const items = [['/', 'Início'], ...breadcrumbs];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([c, label], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: label,
      item: abs(i === items.length - 1 ? path : c),
    })),
  };
}

// Privacy notice. It only exists when AdSense or GA4 are configured. Nothing from third parties
// is loaded before the choice; accepting and refusing have the same prominence; the boxes come unchecked.
export function consentHtml({ u, hasAds, hasGa, needsConsent }) {
  if (!needsConsent) return '';
  const services = [hasAds ? 'exibir anúncios' : '', hasGa ? 'contar as visitas' : ''].filter(Boolean).join(' e ');
  return `<div class="consent" id="consent" hidden role="dialog" aria-labelledby="consent-title" aria-describedby="consent-text"><div class="container">
<h2 id="consent-title">Sua privacidade</h2>
<p id="consent-text">O site funciona sem cookies e sem cadastro. Com a sua permissão, ele também carrega serviços do Google para ${services}. Nada disso é carregado antes da sua resposta, e recusar não tira nenhuma função do site. Seu progresso de estudo fica só no seu navegador, qualquer que seja a escolha. Detalhes na <a href="${u('/privacidade/')}">política de privacidade</a>.</p>
<fieldset id="consent-options" hidden><legend>Marque o que você aceita</legend>
${hasAds ? '<label class="inline-option" for="consent-ads"><input type="checkbox" id="consent-ads"><span><strong>Anúncios</strong> (Google AdSense): usa cookies para exibir e medir anúncios, que podem ser personalizados.</span></label>' : ''}
${hasGa ? '<label class="inline-option" for="consent-ga"><input type="checkbox" id="consent-ga"><span><strong>Estatísticas de visita</strong> (Google Analytics 4): usa cookies para contar páginas vistas e a origem das visitas.</span></label>' : ''}
<p class="consent-buttons"><button type="button" class="button" data-consent="save">Salvar minhas escolhas</button></p>
</fieldset>
<p class="consent-buttons"><button type="button" class="button" data-consent="all">Aceitar tudo</button> <button type="button" class="button" data-consent="none">Recusar tudo</button> <button type="button" class="button button-light" data-consent="choose">Escolher</button></p>
</div></div>`;
}
