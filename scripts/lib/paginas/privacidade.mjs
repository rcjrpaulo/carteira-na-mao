// Política de privacidade (LGPD). O texto acompanha a configuração: só cita o Google quando os
// anúncios ou as estatísticas estão ligados.
import { esc, dataExtenso } from '../layout.mjs';

function linhasDaTabelaDeDados(contexto) {
  const { site } = contexto;
  const terceirosLigados = site.precisaConsentimento;
  return [
    [
      'Progresso de estudo: respostas, lista de erradas, histórico de simulados, simulado em andamento, questão do dia e placar do quiz de placas',
      'Fazer o site funcionar e mostrar a sua evolução',
      'Fica só no seu aparelho (armazenamento local do navegador). Não é enviado a nós nem a ninguém',
      'Como o dado não sai do aparelho, o site não o recebe. Guardá-lo ali é necessário para entregar a função que você usa (LGPD, art. 7º, V)',
      'Até você apagar',
    ],
    [
      'Dados técnicos de acesso: endereço IP, tipo de navegador, página pedida, data e hora',
      'Entregar as páginas e proteger o serviço contra abuso',
      'Recebidos pela hospedagem (GitHub Pages, do GitHub, Inc., nos Estados Unidos). Nós não temos acesso a esses registros',
      'Legítimo interesse em manter o site no ar e seguro (art. 7º, IX)',
      'Definido pelo GitHub na política dele',
    ],
    [
      'Mensagens que você enviar por e-mail: seu endereço e o que escrever',
      'Responder e corrigir o conteúdo',
      'Só a equipe do site',
      'Atender ao seu pedido (art. 7º, V) e legítimo interesse em corrigir erros (art. 7º, IX)',
      'Só o tempo necessário para responder e fazer a correção',
    ],
    ...(site.temAds
      ? [
          [
            'Cookies e identificadores de anúncios (Google AdSense), só se você aceitar',
            'Exibir e medir anúncios, que podem ser personalizados',
            'Google (Google Ireland Limited e Google LLC) e parceiros de publicidade dele',
            'Seu consentimento (art. 7º, I), que você pode revogar a qualquer momento',
            'Definido pelo Google; os cookies gravados neste site são apagados quando você revoga',
          ],
        ]
      : []),
    ...(site.temGa
      ? [
          [
            'Cookies e dados de navegação (Google Analytics 4), só se você aceitar',
            'Contar visitas e saber quais páginas são mais usadas, de forma agregada',
            'Google (Google Ireland Limited e Google LLC)',
            'Seu consentimento (art. 7º, I), que você pode revogar a qualquer momento',
            'Definido pelo Google; os cookies gravados neste site são apagados quando você revoga',
          ],
        ]
      : []),
    ...(terceirosLigados
      ? [
          [
            'Sua escolha de privacidade (o que aceitou ou recusou e quando)',
            'Respeitar a sua decisão nas próximas visitas',
            'Fica só no seu aparelho',
            'Cumprimento de obrigação legal de registrar o consentimento (art. 7º, II, e art. 8º)',
            'Até você mudar ou apagar; depois de 12 meses o site pergunta de novo',
          ],
        ]
      : []),
  ];
}

function compartilhamento({ site }) {
  return `<h2 id="compartilhamento">Com quem os dados são compartilhados</h2>
${
  site.precisaConsentimento
    ? `<p>Por padrão, com ninguém. Se você aceitar no aviso de privacidade, o site carrega:</p><ul>${site.temAds ? '<li><strong>Google AdSense</strong>, para exibir anúncios. O Google e os parceiros dele usam cookies para exibir, personalizar e medir os anúncios.</li>' : ''}${site.temGa ? '<li><strong>Google Analytics 4</strong>, para contar as visitas de forma agregada (páginas vistas, origem das visitas, tipo de aparelho).</li>' : ''}</ul><p>O site usa o Modo de Consentimento do Google com tudo negado por padrão: sem a sua permissão, os arquivos do Google nem chegam a ser baixados. Recusar não tira nenhuma função do site. O Google pode tratar esses dados fora do Brasil, conforme a <a href="https://policies.google.com/privacy?hl=pt-BR" rel="noopener noreferrer external">política de privacidade do Google</a>. Você também pode controlar os anúncios em <a href="https://myadcenter.google.com/" rel="noopener noreferrer external">Minha central de anúncios</a>.</p>`
    : '<p>Com ninguém. O site não usa cookies, não usa ferramentas de medição de audiência, não exibe anúncios e não carrega fontes, scripts ou imagens de outros sites. Se isso mudar, esta política será atualizada antes, e qualquer serviço de terceiros só será carregado depois da sua permissão.</p>'
}
<p>A hospedagem é feita pelo GitHub Pages. Como qualquer hospedagem, o GitHub recebe os dados técnicos de cada acesso para entregar as páginas, conforme a <a href="https://docs.github.com/pt/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer external">declaração de privacidade do GitHub</a>. Isso envolve transferência de dados para os Estados Unidos.</p>`;
}

function direitos({ u, site }, canal) {
  return `<h2 id="direitos">Seus direitos</h2>
<p>O art. 18 da LGPD garante a você, entre outros, os direitos de:</p>
<ul>
<li>confirmar se há tratamento e acessar os seus dados;</li>
<li>corrigir dados incompletos, inexatos ou desatualizados;</li>
<li>pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários ou tratados em desacordo com a lei;</li>
<li>pedir a portabilidade dos dados;</li>
<li>pedir a eliminação dos dados tratados com o seu consentimento;</li>
<li>saber com quem os dados foram compartilhados;</li>
<li>ser informado sobre a possibilidade de não dar consentimento e sobre as consequências disso;</li>
<li>revogar o consentimento a qualquer momento.</li>
</ul>
<p><strong>Como exercer:</strong> o progresso de estudo está no seu aparelho, e você mesmo o vê (na página <a href="${u('/progresso/')}">Progresso</a>) e o apaga (no botão abaixo), sem depender de nós. ${site.precisaConsentimento ? 'O consentimento para anúncios e estatísticas é mudado ou revogado nas preferências abaixo. ' : ''}Para qualquer outro pedido, escreva para ${canal}. Respondemos sem custo.</p>
<p>Se você entender que seus direitos não foram respeitados, pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD), em <a href="https://www.gov.br/anpd/pt-br" rel="noopener noreferrer external">gov.br/anpd</a>.</p>`;
}

function privacidade(contexto) {
  const { site, prova, config } = contexto;
  const temEmail = Boolean(config.emailContato);
  const canal = temEmail
    ? `<a href="mailto:${esc(config.emailContato)}">${esc(config.emailContato)}</a>`
    : 'o canal de contato, que ainda não foi publicado';
  const terceirosLigados = site.precisaConsentimento;
  const linhasDados = linhasDaTabelaDeDados(contexto);
  return {
    caminho: '/privacidade/',
    titulo: 'Política de privacidade',
    descricao: `Política de privacidade do ${config.nome}: sem cadastro, progresso guardado só no seu navegador, seus direitos pela LGPD e como apagar os dados deste aparelho.`,
    migalhas: [['/privacidade/', 'Política de privacidade']],
    conteudo: `
<h1>Política de privacidade</h1>
<p class="suave">Atualizada em ${dataExtenso(prova.conferidoEm)}.</p>
<h2 id="resumo">Resumo</h2>
<ul>
<li>O ${esc(config.nome)} não tem cadastro e não pede nome, e-mail, CPF, idade nem qualquer outro dado pessoal.</li>
<li>Seu progresso de estudo fica guardado só no seu navegador. Ele não é enviado a nós nem a ninguém.</li>
<li>${terceirosLigados ? 'Serviços de terceiros (anúncios e estatísticas do Google) só são carregados se você aceitar, e você pode mudar de ideia quando quiser.' : 'O site não usa cookies, não exibe anúncios, não mede audiência e não carrega nenhum arquivo de outros sites.'}</li>
<li>Você apaga tudo o que o site guardou no seu aparelho com um botão, <a href="#preferencias">nesta página</a>.</li>
</ul>
<h2 id="responsavel">Quem é o responsável</h2>
<p>O site é mantido pela Equipe ${esc(config.nome)}, que decide como ele funciona e, por isso, é a controladora dos dados nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). O canal para qualquer assunto de privacidade, inclusive para falar com a pessoa encarregada do tema, é ${canal}.</p>
${temEmail ? '' : '<p class="aviso">Aviso: o e-mail de contato ainda não foi publicado. Enquanto ele não existir, o site não liga anúncios nem estatísticas.</p>'}
<h2 id="dados">Quais dados são tratados, para quê e com que base legal</h2>
<div class="tabela-rolagem"><table>
<thead><tr><th scope="col">Dado</th><th scope="col">Para quê</th><th scope="col">Quem recebe</th><th scope="col">Base legal</th><th scope="col">Por quanto tempo</th></tr></thead>
<tbody>
${linhasDados.map(l => `<tr>${l.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p>O site não pede dados sensíveis (saúde, biometria, religião, opinião política e semelhantes) e não tem nenhum campo de texto livre que seja enviado a alguém.</p>
<h2 id="navegador">O que fica guardado no seu navegador</h2>
<p>Para funcionar sem cadastro, o site usa o armazenamento local do navegador (localStorage). Ficam ali:</p>
<ul>
<li>quantas vezes você respondeu e acertou cada questão;</li>
<li>a lista de questões que você errou e a data da próxima revisão;</li>
<li>o resultado dos seus simulados (data, acertos, tempo e acertos por assunto);</li>
<li>um simulado em andamento, para você continuar depois;</li>
<li>a sua resposta da questão do dia e o placar do quiz de placas;</li>
${terceirosLigados ? '<li>a sua escolha de privacidade (o que aceitou ou recusou, e quando).</li>' : ''}
</ul>
<p>Esses dados não saem do seu aparelho e nós não temos acesso a eles. Se você usa um computador compartilhado, quem usar o mesmo navegador verá o seu progresso: nesse caso, apague os dados ao terminar.</p>
${compartilhamento(contexto)}
${direitos(contexto, canal)}
<h2 id="preferencias">Preferências de privacidade</h2>
${
  terceirosLigados
    ? `<p id="preferencias-estado">Para ver e mudar a sua escolha, o JavaScript precisa estar ativo.</p>
<p class="acoes"><button type="button" class="botao" data-abrir-preferencias>Mudar minhas escolhas</button></p>`
    : '<p>Hoje não há nada para escolher: o site não carrega anúncios, estatísticas nem outro serviço de terceiros.</p>'
}
<h3 id="apagar">Apagar meus dados deste aparelho</h3>
<p id="apagar-aviso">O botão apaga tudo o que o site guardou neste navegador: progresso, erradas, histórico de simulados${terceirosLigados ? ', cookies de anúncios e estatísticas gravados por este site e a sua escolha de privacidade' : ''}.</p>
<p class="acoes"><button type="button" class="botao botao-perigo" data-apagar-dados="apagar-aviso">Apagar meus dados deste aparelho</button></p>
<noscript><p class="aviso">Com o JavaScript desativado, o site não guarda nada no seu aparelho. Para apagar dados antigos, use a opção "limpar dados do site" do navegador.</p></noscript>
<h2 id="criancas">Crianças e adolescentes</h2>
<p>O site é feito para quem vai tirar ou renovar a habilitação, ou seja, para adultos. Ele não se dirige a crianças, não pede idade e não coleta dados de ninguém, de qualquer idade.</p>
<h2 id="seguranca">Segurança</h2>
<p>O site é formado só por arquivos estáticos: não tem servidor próprio, banco de dados, cadastro nem senha, e por isso não guarda dados seus que possam vazar. As páginas só aceitam scripts do próprio site (Content-Security-Policy)${terceirosLigados ? ' e, se você aceitar, dos serviços do Google citados acima' : ''}.</p>
<h2 id="links">Links externos</h2>
<p>As páginas trazem links para sites oficiais (gov.br, Planalto, Detrans) e para o Wikimedia Commons. Ao clicar, você passa a navegar em outro site, com a política de privacidade dele. Os links não informam a esses sites qual página do ${esc(config.nome)} você estava lendo.</p>
<h2 id="mudancas">Mudanças nesta política</h2>
<p>Quando a política mudar, a data no topo desta página muda junto. Mudanças que envolvam novos usos de dados só valem depois de publicadas aqui.</p>`,
  };
}

export { privacidade };
