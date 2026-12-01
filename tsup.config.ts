import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'react/index': 'src/renderers/react/index.ts',
    'plugins/syntax/index': 'src/plugins/syntax/index.ts',
    'plugins/html-dom/index': 'src/plugins/html-dom/index.ts',
    'plugins/html-text/index': 'src/plugins/html-text/index.ts',
    'plugins/markdown/index': 'src/plugins/markdown/index.ts',
    'themes/index': 'src/themes/index.ts',
  },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Same syntax level as the 1.x tsc builds.
  target: 'es2022',
  // Class expressions would otherwise be renamed (e.g. `_DiffEngine`).
  keepNames: true,
  // Shared modules live in chunks, so every entry point (in both formats) uses one
  // instance of the core, the plugin registry and the themes.
  splitting: true,
  sourcemap: false,
  treeshake: false,
});
