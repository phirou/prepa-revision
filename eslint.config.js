// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // Node scripts (CommonJS), run with `node`.
    files: ['scripts/**/*.js'],
    languageOptions: { globals: { __dirname: 'readonly' } },
  },
  {
    ignores: [
      'dist/*',
      'web-build/*',
      '.expo/*',
      'coverage/*',
      'public/content/**',
      'public/katex/**',
      'src/data/library.generated.ts',
    ],
  },
]);
