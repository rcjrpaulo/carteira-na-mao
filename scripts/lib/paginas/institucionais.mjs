// Sobre, contato e termos de uso.
import { esc, dataExtenso } from '../layout.mjs';

function sobre(contexto) {
  const { u, blocoApoio, site, config, conferido } = contexto;
  return {
    caminho: '/sobre/',
    titulo: `Sobre o ${config.nome}`,
    descricao: `O que é o ${config.nome}, como as questões são escritas e conferidas, o que o site não é e como ele se mantém. Material de estudo independente para a prova da CNH.`,
    migalhas: [['/sobre/', 'Sobre']],
    conteudo: `
<h1>Sobre o ${esc(config.nome)}</h1>
<p class="lide">Um site gratuito para quem está estudando para a prova teórica da CNH, em especial para quem estuda por conta própria.</p>
<h2>Por que o site existe</h2>
<p>Desde dezembro de 2025, com a Resolução Contran nº 1.020/2025, o curso teórico da primeira habilitação pode ser feito sem autoescola. Mais gente passou a estudar sozinha. O ${esc(config.nome)} foi feito para essa pessoa: em vez de só dizer qual é a alternativa certa, cada questão explica o porquê e aponta o artigo da lei.</p>
<h2>Como o conteúdo é feito</h2>
<ul>
<li>As questões são <strong>originais</strong>, escritas pela Equipe ${esc(config.nome)} sobre o conteúdo oficial do curso teórico (Portaria Senatran nº 923/2025). Não copiamos o Banco Nacional de Questões nem questões de outros sites.</li>
<li>Cada questão é conferida no texto do Código de Trânsito Brasileiro e das resoluções em vigor, e traz a base legal para você mesmo conferir.</li>
<li>Guias e tabelas citam as fontes e a data em que foram conferidos. A última conferência geral foi em ${conferido}.</li>
</ul>
<h2>O que o site não é</h2>
<ul>
<li>Não é um site oficial. Não temos vínculo com Detran, Senatran, Contran ou autoescolas.</li>
<li>Não é o banco de questões da prova. A prova oficial usa outras questões.</li>
<li>Não promete aprovação. O indicador de progresso descreve só o seu desempenho aqui.</li>
<li>Não substitui a leitura da lei nem a orientação do Detran em casos concretos.</li>
</ul>
<h2>Como o site se mantém</h2>
<p>${site.temAds || site.afiliados.length || config.pixChave ? `O site é gratuito. Para pagar os custos, ele ${[site.temAds ? 'exibe anúncios, sempre identificados como publicidade' : '', site.afiliados.length ? 'pode trazer links de afiliado, sempre identificados' : '', config.pixChave ? 'aceita contribuições voluntárias por Pix' : ''].filter(Boolean).join('; ')}.` : 'O site é gratuito e, no momento, não exibe anúncios nem links de afiliado. Se isso mudar, anúncios e links pagos aparecerão sempre identificados.'}</p>
<h2>Achou um erro?</h2>
<p>Leis mudam e a gente também erra. Se você encontrou algo errado ou desatualizado, <a href="${u('/contato/')}">fale com a gente</a>.</p>
${blocoApoio()}`,
  };
}

function contato(contexto) {
  const { u, config } = contexto;
  return {
    caminho: '/contato/',
    titulo: `Contato do ${config.nome}`,
    descricao: `Como falar com a Equipe ${config.nome} para avisar de um erro em uma questão, sugerir conteúdo ou tirar dúvidas sobre o site.`,
    migalhas: [['/contato/', 'Contato']],
    conteudo: `
<h1>Contato</h1>
${config.emailContato ? `<p class="lide">Escreva para <a href="mailto:${esc(config.emailContato)}">${esc(config.emailContato)}</a>.</p>` : '<p class="aviso">Aviso: o e-mail de contato do site ainda não foi publicado. Esta página será atualizada assim que houver um endereço.</p>'}
<h2>Para avisar de um erro</h2>
<p>Informe o código da questão (por exemplo, <strong>inf-003</strong>, que aparece na página de cada questão) ou o endereço da página, e diga o que está errado. Se puder, indique a fonte oficial.</p>
<h2>O que a gente não consegue resolver</h2>
<ul>
<li>Dúvidas sobre o seu processo de habilitação, agendamentos, taxas e resultados: fale com o <a href="${u('/detran/')}">Detran do seu estado</a>.</li>
<li>Multas, pontos e recursos de um caso concreto: consulte o órgão que aplicou a multa.</li>
</ul>`,
  };
}

function termos(contexto) {
  const { u, prova, config } = contexto;
  return {
    caminho: '/termos/',
    titulo: 'Termos de uso',
    descricao: `Termos de uso do ${config.nome}: material de estudo independente, sem vínculo com órgãos de trânsito, sem garantia de aprovação e de uso gratuito.`,
    migalhas: [['/termos/', 'Termos de uso']],
    conteudo: `
<h1>Termos de uso</h1>
<p class="suave">Atualizados em ${dataExtenso(prova.conferidoEm)}.</p>
<h2>1. O que é o site</h2>
<p>O ${esc(config.nome)} é um site gratuito de estudo para a prova teórica da habilitação. É material independente, sem vínculo com Detran, Senatran, Contran, autoescolas ou qualquer órgão público.</p>
<h2>2. Sem garantia de aprovação</h2>
<p>O conteúdo é preparado com cuidado e conferido na legislação, mas pode conter erros ou ficar desatualizado. As questões são originais e diferentes das usadas na prova oficial. O uso do site não garante aprovação em nenhum exame.</p>
<h2>3. Informação, não aconselhamento</h2>
<p>Guias, tabelas e explicações têm finalidade educativa. Não substituem a consulta à legislação, ao Detran do seu estado ou a um profissional em casos concretos, como multas, recursos e processos de suspensão.</p>
<h2>4. Uso do conteúdo</h2>
<p>Você pode usar o site livremente para estudar, inclusive imprimir simulados para uso pessoal ou em sala de aula. Não é permitido copiar o banco de questões, os guias ou as explicações para republicar em outro site, aplicativo ou material vendido, sem autorização.</p>
<p>As imagens de placas vindas do Wikimedia Commons estão em domínio público; veja os <a href="${u('/placas/creditos/')}">créditos das imagens</a>.</p>
<h2>5. Seus dados</h2>
<p>O site não tem cadastro. O progresso fica no seu navegador, como explica a <a href="${u('/privacidade/')}">política de privacidade</a>. Se você limpar os dados do navegador, o progresso é perdido e não temos como recuperá-lo.</p>
<h2>6. Publicidade</h2>
<p>O site pode exibir anúncios e links de afiliado, sempre identificados. Eles não influenciam o conteúdo das questões nem dos guias.</p>
<h2>7. Mudanças</h2>
<p>O site e estes termos podem mudar. A data no topo indica a última atualização.</p>`,
  };
}

export { sobre, contato, termos };
