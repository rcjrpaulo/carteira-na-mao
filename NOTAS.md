# Notas do projeto

Conferência feita em 30/12/2026. Todas as fontes abaixo foram consultadas nessa data.

## O que foi confirmado sobre a prova teórica

Fonte principal: Resolução Contran nº 1.020, de 1º/12/2025 (lida inteira).
https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf

- Múltipla escolha, 4 alternativas, uma correta, sem consulta (art. 31).
- 30 questões tiradas do Banco Nacional de Questões da Senatran (art. 33, caput e § 1º).
- Tempo mínimo de 1 hora, em dobro para dislexia, TDAH e TEA (art. 33, § 2º).
- Aprovação com no mínimo 20 acertos; sem limite de tentativas; a segunda pode ser sem nova taxa (art. 34).
- Formato (eletrônico ou físico; presencial, híbrido ou remoto) definido por cada Detran (art. 32).
- Curso teórico sem carga horária mínima, com opção gratuita da Senatran (arts. 20 e 21).
- Aulas práticas: mínimo de 2 horas (art. 38). Exame prático: nota a partir de zero, faltas com pesos
  1, 2, 4 e 6, aprovado com até 10 pontos (arts. 41 a 47). PPD de 1 ano (arts. 48 a 51).

Conteúdo da prova: Portaria Senatran nº 923/2025, quatro blocos (sinalização viária; infrações; normas de
circulação, conduta e direção defensiva; meio ambiente e primeiros socorros).
https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf

Outras fontes:

- CTB compilado (Lei nº 9.503/1997): https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm
  Valores das multas (art. 258): gravíssima R$ 293,47; grave R$ 195,23; média R$ 130,16; leve R$ 88,38.
  Pontos (art. 259): 7, 5, 4 e 3. Suspensão (art. 261): 20, 30 ou 40 pontos. Velocidades: art. 61.
- Portaria Senatran nº 927/2025 (exames médico e psicológico, soma de até R$ 180,00):
  https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9272025.pdf
- Resolução Contran nº 913/2022, art. 4º (sulco mínimo do pneu, 1,6 mm):
  https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao9132022.pdf
- Programa CNH do Brasil (aplicativo, curso gratuito): https://www.gov.br/transportes/pt-br/cnh-do-brasil
- Lei nº 15.428/2026 (renovação automática): https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15428.htm
- Leis nº 15.153/2025 (toxicológico na primeira habilitação A e B) e nº 15.503/2026 (categoria B até 4.250 kg
  em elétricos e híbridos): conferidas no texto do CTB compilado.
- Sites dos 27 Detrans: endereços testados em 30/12/2026 (25 responderam 200; GO respondeu 503 e SE
  recusa acesso automático, mas os endereços são os oficiais).

## Decisões

- **Questões originais.** Não encontramos arquivo oficial do Banco Nacional de Questões com licença de
  reuso. A resolução diz que o banco "estará disponível para a sociedade", mas não achamos onde. Nada foi
  copiado do banco oficial nem de outros sites.
- **Seis módulos de estudo** dentro dos quatro blocos oficiais, para o treino ficar mais fino.
- **Distribuição do simulado (6, 9, 5, 5, 3, 2)** é escolha do site. A Senatran não publicou os critérios.
- **Placas:** regulamentação e exemplos de indicação desenhados por código (obra própria). Advertência e
  seis de regulamentação vêm do Wikimedia Commons, todas marcadas como domínio público (autores DNIT e
  Denatran). A licença de cada arquivo está em `conteudo/placas/LICENCAS.json`. O arquivo `A-41b.svg` foi
  importado mas não aparece no catálogo, porque não confirmamos o nome oficial dessa variante.
- **Sem agendamento diário no deploy.** A questão do dia é calculada no navegador pela data.
- **Página por estado** só com o link oficial do Detran e as regras nacionais. Nenhum valor de taxa
  estadual foi publicado, porque não conferimos nenhum.
- **Triângulo a 30 metros** (Resolução Contran 36/1998): não confirmamos se continua em vigor, então nenhuma
  questão usa essa distância.

## Segurança e LGPD

- **Sem backend, sem banco, sem login.** É decisão de segurança: a superfície de ataque é só a de um site
  estático. Nenhuma porta ou serviço foi aberto em servidor algum. O servidor de teste escuta só em 127.0.0.1.
- **Zero requisição a terceiros por padrão**, provado no `npm run e2e` (intercepta tudo e falha se sair).
- **Consentimento opt-in** com Consent Mode v2 (padrão negado). A escolha vale 12 meses e fica só no navegador.
- **O que o GitHub Pages não permite configurar:** cabeçalhos HTTP. Por isso a CSP vai por `<meta>`, e
  ficam sem efeito lá: `frame-ancestors`/`X-Frame-Options` (o site pode ser exibido dentro de um iframe de
  outro site), `X-Content-Type-Options`, `Permissions-Policy` e HSTS próprio (o GitHub já força HTTPS em
  `github.io`). O risco é baixo porque o site não tem login nem ação sensível, e apagar dados pede dois
  cliques. Tudo isso passa a valer com o `dist/_headers` no Cloudflare Pages ou Netlify.
- **Armazenamento dividido:** em `usuario.github.io/projeto`, todos os projetos do mesmo usuário dividem o
  mesmo localStorage. O site só lê e apaga chaves `cnm:`, mas outro site do mesmo domínio poderia lê-las.
  Com domínio próprio isso deixa de existir.
- **`security.txt`** só é gerado com `emailContato`. Em `usuario.github.io/projeto` ele não fica na raiz do
  domínio, onde as ferramentas procuram; só vale de verdade com domínio próprio.
- **E-mail do autor nos commits:** os commits levam o nome e o e-mail configurados no git. Nenhum arquivo do
  repositório contém e-mail pessoal, segredo ou caminho de máquina (há teste para isso).

## Pendente ou incerto

- `emailContato` está vazio. Sem ele a política de privacidade não tem canal de contato, e o build não deixa
  ligar anúncios nem estatísticas.
- A CSP com AdSense e GA4 foi testada só com respostas simuladas. Com anúncios reais pode ser preciso
  acrescentar domínios do Google.
- Tamanho do Banco Nacional de Questões ("cerca de 1.500") só aparece em fontes secundárias.
- Dependem de cada Detran e não foram conferidos estado a estado: segunda tentativa sem taxa, prova remota,
  data de exigência do toxicológico para A e B, instrutor autônomo, teto de R$ 180 nos exames.
- A regulamentação da renovação automática (Lei 15.428/2026) ainda estava pendente; o guia de renovação
  cita também uma notícia da Agência Senado, não só o texto da lei.
- Os 12 guias foram escritos em uma passada e conferidos no formato e nas fontes citadas, não frase a frase.
- Banco com 104 questões: os simulados repetem bastante até o banco crescer.
- Linux e Windows: `npm run e2e` e `npm run og` foram rodados só no macOS.

## Acréscimos da ampliação do banco (30/12/2026)
- Equipamentos obrigatórios: a Resolução Contran 912/2022 foi revogada pelo art. 10 da Resolução Contran 993/2023. Cite a 993/2023 (e seu Anexo I); não volte a citar a 912.
- Primeiros socorros: parte das questões se apoia na cartilha "Noções de Primeiros Socorros no Trânsito" (Denatran/ABRAMET, 2005), conferida com a página atual do SAMU 192 onde há sobreposição. A questão pri-051 (exceção do remédio de uso contínuo do cardíaco) foi retirada por se apoiar só nessa cartilha antiga; o id não deve ser reaproveitado.
- Tabela de infrações: as infrações punidas de forma específica com suspensão do direito de dirigir levam `semPontos: true` em `conteudo/tabelas.json` e aparecem como "não soma pontos" (CTB, art. 259, § 4º, III).
- Sinalização: a Resolução Contran 160/2004 (antigo texto do Anexo II) foi revogada pela Resolução 973/2022, que instituiu o Manual Brasileiro de Sinalização de Trânsito. Nas questões novas a base cita o artigo do CTB e a Resolução 973/2022. As questões de gestos e apitos do agente (sin-021, sin-061 a sin-064) usam só o que é idêntico no Anexo II original e na Resolução 160; merecem revisão se sair norma nova sobre o tema.
- Placa R-32: a dica cita o art. 184, III (faixa ou via exclusiva do transporte público coletivo, incluído pela Lei 13.154/2015); os incisos I e II valem para faixa exclusiva de outros tipos de veículo.
