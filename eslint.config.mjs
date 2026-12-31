// Base comum dos sites estáticos. A folga pontual fica no arquivo que precisa, com o motivo ao lado.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';

export default [
  { ignores: ['**/dist*/**', '**/coverage/**', '**/node_modules/**'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },
  // Código que roda no navegador: sem as globais do Node, para um "process" esquecido virar erro.
  {
    files: ['src/js/**'],
    languageOptions: {
      globals: { ...Object.fromEntries(Object.keys(globals.node).map(g => [g, 'off'])), ...globals.browser },
    },
    rules: { 'no-console': 'error' },
  },
  { files: ['tests/**'], rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' } },
  // O e2e também é teste, e os trechos dentro de page.evaluate rodam no navegador.
  {
    files: ['scripts/e2e.mjs'],
    languageOptions: { globals: { ...globals.browser } },
    rules: { 'max-lines': 'off', 'max-lines-per-function': 'off' },
  },
  prettier,
];
