# @oxog/diffkit

Universal diff toolkit with zero dependencies - compare anything, customize everything.

[![npm version](https://badge.fury.io/js/%40oxog%2Fdiffkit.svg)](https://www.npmjs.com/package/@oxog/diffkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue.svg)](https://www.typescriptlang.org/)

## Features

- **Zero Runtime Dependencies** - Lightweight and self-contained
- **Multiple Diff Algorithms** - Myers (default), Patience, and Histogram
- **Multiple View Modes** - Unified, Split, and Inline
- **Syntax Highlighting** - Built-in support for JavaScript, TypeScript, Python, CSS, HTML, JSON, and Markdown
- **Theming System** - Pre-built themes (GitHub Dark/Light, VSCode Dark/Light, Monokai) with CSS variables
- **Plugin Architecture** - Extensible with syntax, HTML DOM, HTML text, and Markdown plugins
- **React Components** - Ready-to-use React components with hooks
- **Full TypeScript Support** - Complete type definitions included

## Installation

```bash
npm install @oxog/diffkit
```

## Quick Start

### Basic Usage

```typescript
import { createDiff } from '@oxog/diffkit';

const diff = createDiff(
  'Hello World',
  'Hello DiffKit'
);

console.log(diff.stats);
// { additions: 1, deletions: 1, changes: 2, oldLineCount: 1, newLineCount: 1 }

// Get unified diff string (accepted by `patch` and `git apply`)
console.log(diff.toUnifiedString('a/greeting.txt', 'b/greeting.txt'));

// Get HTML output (mode: 'unified' | 'split' | 'inline')
console.log(diff.toHTML({ mode: 'split' }));
```

### Applying patches

```typescript
import { createDiff, parseUnifiedDiffFull, applyDiff, reverseDiff } from '@oxog/diffkit';

const patch = createDiff(oldText, newText).toUnifiedString();
const parsed = parseUnifiedDiffFull(patch);

applyDiff(oldText, parsed) === newText; // true, byte for byte
applyDiff(newText, reverseDiff(parsed)) === oldText; // true
```

`applyDiff` checks every context and deleted line and throws if the patch does
not match the content, instead of silently producing a corrupted result.

### Line endings

Lines are compared together with their terminators, like `diff` and `git`:
a CRLF line differs from the same LF line, and a missing newline at the end of
the file is a change (shown as `\ No newline at end of file` in unified output).
Pass `ignoreLineEndings: true` to treat CRLF and LF as equal and ignore the final
newline. `ignoreWhitespace` and `trimLines` also ignore line terminators.

### Using DiffEngine

```typescript
import { DiffEngine, syntaxPlugin } from '@oxog/diffkit';

const engine = new DiffEngine({
  algorithm: 'patience',
  granularity: 'line',
  context: 3,
});

// Add syntax highlighting plugin
engine.use(syntaxPlugin({ language: 'javascript' }));

const result = engine.diff(oldCode, newCode);
```

### React Components

```tsx
import { DiffView, ThemeProvider } from '@oxog/diffkit/react';

function App() {
  return (
    <ThemeProvider theme="github-dark">
      <DiffView
        old={oldContent}
        new={newContent}
        mode="split"
        lineNumbers
      />
    </ThemeProvider>
  );
}
```

Errors thrown by your callbacks reach the call that ran them: a plugin's `onBeforeDiff` / `onAfterDiff` throws from
`createDiff()` / `engine.diff()`, a hook's `onChange` throws from the `toggle()` / `expand()` / `collapse()` call (after
the state change is applied), and `useCopyToClipboard`'s `onSuccess` rejects `copy()` without turning the copy into a
failure. Callbacks run by components (`onScroll`, `onVisibleRangeChange`) follow React's rules for errors in event
handlers and effects.

## Algorithms

### Myers (Default)
The classic O(ND) diff algorithm; always produces a minimal diff. It uses the
linear-space variant, so memory is O(N + M). Lines that occur on only one side
are set aside before the search, so even fully rewritten 100k-line files diff in
milliseconds. The worst case is many changes among lines that repeat on both
sides (for example a 20k-line file compared with its reversal), which takes
seconds; Patience and Histogram are much faster there.

```typescript
createDiff(oldText, newText, { algorithm: 'myers' });
```

### Patience
Uses unique lines as anchors for better readability. Ideal for code diffs.

```typescript
createDiff(oldText, newText, { algorithm: 'patience' });
```

### Histogram
Optimized for large files with many repeated lines.

```typescript
createDiff(oldText, newText, { algorithm: 'histogram' });
```

## View Modes

### Unified View
Single column with +/- prefixes.

```typescript
const html = diff.toHTML({ mode: 'unified' });
```

### Split View
Two columns side-by-side.

```typescript
import { HTMLRenderer } from '@oxog/diffkit';

const renderer = new HTMLRenderer({ mode: 'split' });
const html = renderer.render(diff);
```

### Inline View
Changes highlighted inline within the text.

```typescript
const renderer = new HTMLRenderer({ mode: 'inline' });
const html = renderer.render(diff);
```

## Plugins

### Syntax Plugin
Provides a syntax tokenizer for supported languages.

```typescript
import { syntaxPlugin } from '@oxog/diffkit';

const syntax = syntaxPlugin({ language: 'typescript' });
engine.use(syntax);

const tokens = syntax.tokenize!('const a = 1;'); // [{ value: 'const', type: 'keyword', ... }, ...]
```

Note: the built-in HTML and React renderers do not apply these tokens yet, so
registering the plugin does not change their output; use `tokenize` to build
your own highlighting.

Supported languages: `javascript`, `typescript`, `python`, `css`, `html`, `json`, `markdown`, `go`, `rust`, `java`, `cpp`, `sql`

Lines longer than 10,000 characters are returned as one `plain`
token, like editors cap tokenization, so one very long minified or hostile line cannot stall it.

### HTML DOM Plugin
Structure-aware HTML diffing.

```typescript
import { htmlDomPlugin } from '@oxog/diffkit';

engine.use(htmlDomPlugin({
  ignoreComments: true,
  ignoreAttributes: ['class'],
  preserveWhitespace: false, // default: collapse insignificant whitespace
}));
```

The HTML is parsed and re-serialized with one block-level element per line, so
the diff points at the block that changed.

### HTML Text Plugin
Text-based HTML diffing with tag stripping (line breaks are kept).

```typescript
import { htmlTextPlugin } from '@oxog/diffkit';

engine.use(htmlTextPlugin({
  stripTags: true,
  decodeEntities: true,
}));
```

### Markdown Plugin
Markdown normalization before diffing.

```typescript
import { markdownPlugin } from '@oxog/diffkit';

// Re-serialize the parsed blocks (normalizes list markers, spacing, ...)
engine.use(markdownPlugin({ ignoreFormatting: true }));

// Diff only the plain text (inline formatting, links and images removed)
engine.use(markdownPlugin({ preserveStructure: false, ignoreFormatting: true }));
```

With the default options (`preserveStructure: true, ignoreFormatting: false`)
the content is diffed unchanged.

## Theming

### Built-in Themes
- `github-dark` (default)
- `github-light`
- `vscode-dark`
- `vscode-light`
- `monokai`

### Using Themes

```typescript
import { HTMLRenderer, getTheme } from '@oxog/diffkit';

const renderer = new HTMLRenderer({
  theme: 'github-dark',
});
```

### Creating Custom Themes

```typescript
import { createTheme } from '@oxog/diffkit';

const customTheme = createTheme({
  name: 'my-theme',
  extends: 'github-dark',
  colors: {
    background: '#1a1a1a',
    addedBackground: '#1a3d1a',
    deletedBackground: '#3d1a1a',
  },
});
```

### CSS Variables

```typescript
import { generateCSSVars, cssVarsToString } from '@oxog/diffkit';

const vars = generateCSSVars(theme);
const styleString = cssVarsToString(vars);
```

## API Reference

### createDiff(old, new, options?)

Creates a diff result between two strings.

**Options:**
- `algorithm`: `'myers'` | `'patience'` | `'histogram'` (default: `'myers'`)
- `granularity`: `'line'` | `'word'` | `'char'` (default: `'line'`). Hunks are
  always line based; with `'word'` or `'char'`, changed lines that pair with a
  similar line on the other side get intra-line `segments`.
- `context`: number (default: 3)
- `ignoreCase`: boolean (default: false)
- `ignoreWhitespace`: boolean | `'all'` | `'leading'` | `'trailing'` | `'collapse'` (default: false)
- `trimLines`: boolean (default: false)
- `ignoreBlankLines`: boolean (default: false). Changes consisting only of blank lines are not reported.
- `ignoreLineEndings`: boolean (default: false)

Hunks always show the original lines, even when comparison ignores case or whitespace.
An unchanged line whose old and new text differ only in what was ignored keeps the
old text in `content` and the new text in `newContent`; split views show
`newContent` in the new column. Unified and inline views have a single column and
show the old text for such lines, like `diff -w` (and `toUnifiedString()` writes
the old text as the context line, as `diff -w -u` does).

The React views (`DiffView`, `UnifiedView`, `SplitView`, `InlineView`,
`VirtualizedUnifiedView`) and `useDiff` accept `ignoreWhitespace`, `ignoreCase`
and `trimLines` with the same meaning.

**Returns:** `DiffResult` with methods:
- `toJSON()` - Get serializable object
- `toUnifiedString(oldFileName?, newFileName?)` - Get unified diff string
- `toHTML(options?)` - Get HTML output (same options as `HTMLRenderer`)

### DiffEngine

```typescript
const engine = new DiffEngine(options);
engine.use(plugin);
engine.setAlgorithm('patience');
engine.setGranularity('word');
engine.setTheme('github-dark');
const result = engine.diff(oldText, newText);
```

### HTMLRenderer

```typescript
const renderer = new HTMLRenderer({
  mode: 'unified' | 'split' | 'inline',
  theme: string | Theme,
  lineNumbers: boolean,
  wrapLines: boolean,
});

const html = renderer.render(result);
const htmlWithWordDiff = renderer.renderWithWordDiff(result);
```

The selected theme is applied as CSS variables on the root element. All line
content is HTML-escaped.

## Browser Support

- Chrome 80+
- Firefox 75+
- Safari 14+
- Edge 80+

## License

MIT - see [LICENSE](./LICENSE)

## Author

Ersin Koc

## Links

- [Website](https://diffkit.oxog.dev)
- [GitHub](https://github.com/ersinkoc/DiffKit)
- [NPM](https://www.npmjs.com/package/@oxog/diffkit)
