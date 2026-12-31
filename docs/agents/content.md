# Conteúdo

O formato de cada arquivo está no `README.md`, seção "Formato do conteúdo". Aqui, o que costuma dar errado.

- **Questões** (`conteudo/questoes/<modulo>.json`): `correta` é o índice no arquivo. A tela embaralha as alternativas, então
  nenhuma pode citar outra ("todas as anteriores", "alternativa B").
- **Distribuição da resposta:** cada posição fica entre 15% e 35% das corretas do arquivo. O validador reprova fora disso e
  avisa quando a certa é quase sempre a mais longa.
- **Base legal:** cite a norma em vigor e confira o texto no Planalto ou no gov.br. As normas já conferidas, e as revogadas que
  não devem voltar, estão em `NOTAS.md`.
- **`semPontos: true`** em `conteudo/tabelas.json` marca a infração que suspende direto e por isso não soma pontos.
- **Guias** (`conteudo/guias/<slug>.md`): terminam com "Perguntas frequentes" e "Fontes". HTML é recusado; link é `https://` ou
  interno, e o interno precisa existir.
- **Placas:** nome, significado e dica em `src/placas/catalogo.mjs`; desenho próprio em `src/placas/desenhos.mjs`; arquivo do
  Wikimedia só pelo `scripts/importar-placas.mjs`, que confere licença e sha1.
- **Data:** ao rever o conteúdo, atualize `conferidoEm`. Ela aparece no rodapé, no sitemap e na política de privacidade.

Depois de editar: `npm run validar && npm test && npm run build && npm run check`.
