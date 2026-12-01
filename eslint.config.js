import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import simpleImportSort from 'eslint-plugin-simple-import-sort';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results', '.e2e-sites'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Packages, then project modules by distance, then styles last.
      'simple-import-sort/imports': [
        'error',
        { groups: [['^\\u0000(?!.*\\.css$)'], ['^@?\\w'], ['^\\.\\.'], ['^\\.'], ['\\.css$']] },
      ],
      'simple-import-sort/exports': 'error',
    },
  },
);
