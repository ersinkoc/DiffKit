import reactHooks from 'eslint-plugin-react-hooks';
import { oxogConfig } from './eslint.base.mjs';

export default [
  // Browser globals: the React renderer and the html-dom plugin use window/document.
  ...oxogConfig({ browser: true }),
  {
    // Repo policy kept from the 1.x config: no stray console output.
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    rules: { 'no-console': 'warn' },
  },
  {
    // The classic hooks rules (rules-of-hooks, exhaustive-deps) for the React renderer
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];
