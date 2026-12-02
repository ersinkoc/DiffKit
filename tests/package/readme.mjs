// README examples, run against the installed package (ESM).
import assert from 'node:assert/strict';
import {
  createDiff,
  DiffEngine,
  syntaxPlugin,
  htmlDomPlugin,
  htmlTextPlugin,
  markdownPlugin,
  HTMLRenderer,
  createTheme,
  generateCSSVars,
  cssVarsToString,
  getTheme,
  parseUnifiedDiffFull,
  applyDiff,
  githubDark,
} from '@oxog/diffkit';
import * as themesEntry from '@oxog/diffkit/themes';
import { DiffView, ThemeProvider } from '@oxog/diffkit/react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Quick start
const diff = createDiff('Hello World', 'Hello DiffKit');
assert.deepEqual(diff.stats, {
  additions: 1,
  deletions: 1,
  changes: 2,
  oldLineCount: 1,
  newLineCount: 1,
});
assert.equal(
  diff.toUnifiedString(),
  '--- a\n+++ b\n@@ -1 +1 @@\n-Hello World\n\\ No newline at end of file\n+Hello DiffKit\n\\ No newline at end of file\n'
);
assert.match(diff.toHTML(), /diffkit-unified/);
assert.match(diff.toHTML({ mode: 'split' }), /diffkit-split/);

// Patches round-trip exactly
for (const [a, b] of [
  ['a\r\nb\r\n', 'a\nb\n'],
  ['x\n', 'x'],
  ['', 'new\n'],
]) {
  assert.equal(applyDiff(a, parseUnifiedDiffFull(createDiff(a, b).toUnifiedString())), b);
}

// DiffEngine
const oldCode = 'const a = 1;\nconsole.log(a);\n';
const newCode = 'const a = 2;\nconsole.log(a);\n';
const engine = new DiffEngine({ algorithm: 'patience', granularity: 'line', context: 3 });
engine.use(syntaxPlugin({ language: 'javascript' }));
const result = engine.diff(oldCode, newCode);
assert.equal(result.stats.changes, 2);
engine.setAlgorithm('histogram').setGranularity('word').setTheme('github-dark');
assert.equal(engine.getTheme(), githubDark);
assert.ok(engine.diff(oldCode, newCode).hunks[0].changes.some((c) => c.segments));

// Renderers
for (const mode of ['unified', 'split', 'inline']) {
  const renderer = new HTMLRenderer({
    mode,
    theme: 'github-light',
    lineNumbers: true,
    wrapLines: true,
  });
  assert.match(renderer.render(result), new RegExp(`diffkit-${mode}`));
  assert.match(renderer.renderWithWordDiff(result), /diffkit-diff/);
}
assert.ok(
  !new HTMLRenderer().render(createDiff('<img src=x onerror=alert(1)>', 'x')).includes('<img')
);

// Plugins
new DiffEngine().use(htmlDomPlugin({ ignoreComments: true })).diff('<p>a</p>', '<p>b</p>');
new DiffEngine()
  .use(htmlTextPlugin({ stripTags: true, decodeEntities: true }))
  .diff('<p>a &amp; b</p>', '<p>a</p>');
new DiffEngine().use(markdownPlugin({ preserveStructure: true })).diff('# A\r\n', '# B\r\n');

// Themes
const custom = createTheme({
  name: 'my-theme',
  extends: 'github-dark',
  colors: { background: '#1a1a1a' },
});
assert.equal(custom.colors.background, '#1a1a1a');
assert.match(cssVarsToString(generateCSSVars(custom)), /--diffkit-bg: #1a1a1a/);
assert.equal(
  getTheme('github-dark'),
  themesEntry.githubDark,
  'root and ./themes share one module instance'
);

// React
const html = renderToStaticMarkup(
  createElement(
    ThemeProvider,
    { theme: 'github-dark' },
    createElement(DiffView, { old: 'a\n', new: 'b\n', mode: 'split', lineNumbers: true })
  )
);
assert.match(html, /diffkit-split/);

console.log('README examples ok');

// Syntax plugin tokenizer (README)
const syntax = syntaxPlugin({ language: 'typescript' });
assert.equal(syntax.tokenize('const a = 1;')[0].type, 'keyword');
