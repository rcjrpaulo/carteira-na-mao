// Lista de Detrans e uma página por estado, só com o site oficial e as regras nacionais.
import { esc } from '../layout.mjs';
import { cortar, FONTE_CTB } from './contexto.mjs';

/** Preposição de lugar do estado: de Goiás -> em Goiás, da Bahia -> na Bahia, do Acre -> no Acre. */
const em = e => ({ de: 'em', da: 'na' })[e.prep] || 'no';

function listaDeEstados(contexto) {
  const { u, estados, conferido } = contexto;
  return {
    caminho: '/detran/',
    titulo: 'Detran por estado: site oficial de cada um dos 27 Detrans',
    descricao:
      'Encontre o site oficial do Detran do seu estado e veja o que é regra nacional na primeira habilitação e o que depende de cada Detran.',
    migalhas: [['/detran/', 'Detran por estado']],
    conteudo: `
<h1>Detran por estado</h1>
<p class="lide">As regras da habilitação são nacionais, mas quem aplica as provas e cobra as taxas é o Detran de cada estado. Escolha o seu para ver o site oficial.</p>
<ul class="grade-estados">
${estados.map(e => `<li><a href="${u(`/detran/${e.uf.toLowerCase()}/`)}"><strong>${e.uf}</strong><span>${esc(e.nome)}</span></a></li>`).join('\n')}
</ul>
<p class="aviso">Aviso: não publicamos valores de taxas nem procedimentos estaduais, porque mudam com frequência e variam de estado para estado. Cada página traz apenas o endereço oficial do Detran, conferido em ${conferido}, e as regras nacionais.</p>`,
  };
}

function regrasNacionais(contexto) {
  const { prova } = contexto;
  return `
<ul>
<li><strong>Prova teórica:</strong> ${prova.questoes} questões de múltipla escolha, com ${prova.alternativas} alternativas, duração mínima de 1 hora e aprovação com ${prova.acertos} acertos (Resolução Contran nº 1.020/2025, arts. 31, 33 e 34).</li>
<li><strong>Reprovação:</strong> não há limite de tentativas. A Resolução prevê que a segunda tentativa pode ser feita sem taxa adicional (art. 34, § 1º).</li>
<li><strong>Curso teórico:</strong> não tem carga horária mínima e pode ser feito de graça pelo aplicativo CNH do Brasil, em autoescola ou em outras entidades autorizadas (arts. 20 e 21).</li>
<li><strong>Aulas práticas:</strong> o mínimo é de 2 horas, com instrutor autorizado, de autoescola ou autônomo (arts. 36 e 38).</li>
<li><strong>Exames médico e psicológico:</strong> a soma dos dois preços não pode passar de R$ 180,00 (Portaria Senatran nº 927/2025).</li>
<li><strong>Prazo do processo:</strong> o processo de habilitação fica aberto por tempo indeterminado (art. 13, § 1º).</li>
<li><strong>Permissão para Dirigir:</strong> vale 1 ano. A CNH definitiva depende de não cometer infração grave ou gravíssima nem repetir infração média nesse período (CTB, art. 148).</li>
</ul>`;
}

const O_QUE_CONFERIR = `
<ul>
<li>o valor das taxas estaduais (a Resolução manda cada Detran publicar a sua tabela);</li>
<li>como agendar a coleta biométrica, os exames e as provas;</li>
<li>se a prova teórica é presencial, em computador, ou se há opção remota;</li>
<li>se a segunda tentativa das provas é gratuita e qual é o intervalo entre tentativas;</li>
<li>desde quando e em que etapa é exigido o exame toxicológico para as categorias A e B;</li>
<li>a lista de clínicas credenciadas e de instrutores autorizados.</li>
</ul>`;

function estado(contexto, e) {
  const { u, config, conferido } = contexto;
  const uf = e.uf.toLowerCase();
  return {
    caminho: `/detran/${uf}/`,
    titulo: `${e.orgao}: site oficial e regras para tirar a CNH ${em(e)} ${e.nome}`,
    descricao: cortar(
      `Endereço oficial do ${e.orgao} e as regras nacionais da primeira habilitação que valem ${em(e)} ${e.nome}: prova teórica, aulas práticas, exames e prazos.`,
      165
    ),
    migalhas: [
      ['/detran/', 'Detran por estado'],
      [`/detran/${uf}/`, e.nome],
    ],
    jsonld: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: `${e.orgao}: site oficial e regras nacionais da habilitação`,
        inLanguage: 'pt-BR',
        about: {
          '@type': 'GovernmentOrganization',
          name: `Departamento Estadual de Trânsito ${e.prep} ${e.nome}`,
          alternateName: e.orgao,
          url: e.url,
        },
      },
    ],
    conteudo: `
<p class="sobretitulo">Detran por estado · ${e.uf}</p>
<h1>${esc(e.orgao)}: Departamento Estadual de Trânsito ${e.prep} ${esc(e.nome)}</h1>
<p class="cartao-oficial"><span>Site oficial do ${esc(e.orgao)}</span><a href="${esc(e.url)}" rel="noopener noreferrer external">${esc(e.url.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a><span class="suave">Endereço conferido em ${conferido}. Desconfie de sites parecidos que cobram para "agilizar" serviços.</span></p>
<h2>O que é igual em todo o Brasil</h2>
${regrasNacionais(contexto)}
<h2>O que conferir no ${esc(e.orgao)}</h2>
<p>Estes pontos dependem de cada Detran. Não publicamos essas informações aqui porque não temos como garantir que estejam atualizadas. Consulte direto no site oficial:</p>
${O_QUE_CONFERIR}
<h2>Estude para a prova</h2>
<p>O conteúdo da prova teórica é nacional. O que você estuda aqui vale ${em(e)} ${esc(e.nome)} e em qualquer outro estado.</p>
<p class="acoes"><a class="botao" href="${u('/simulado/')}">Fazer um simulado</a> <a class="botao botao-leve" href="${u('/guias/como-tirar-a-cnh/')}">Ver o passo a passo da CNH</a></p>
<p class="suave">O ${esc(config.nome)} não tem vínculo com o ${esc(e.orgao)}. Fontes das regras nacionais: <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf" rel="noopener noreferrer external">Resolução Contran nº 1.020/2025</a>, <a href="https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9272025.pdf" rel="noopener noreferrer external">Portaria Senatran nº 927/2025</a> e ${FONTE_CTB}. Veja os <a href="${u('/detran/')}">outros estados</a>.</p>`,
  };
}

export const paginasDeDetran = contexto => [
  listaDeEstados(contexto),
  ...contexto.estados.map(e => estado(contexto, e)),
];
