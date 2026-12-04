# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `useCopyToClipboard`: an `onSuccess` callback that threw turned a successful copy into a failure: the status became `'error'`, `onError` was called with the callback's error and `copy()` resolved `false`. The status now stays `'success'` and `copy()` rejects with the callback's error.
- `useCollapsible` / `useHunkCollapse`: `onChange` was called inside a React state updater, so an `onChange` that threw crashed the component tree during render and the collapse change was lost (and under `StrictMode` `onChange` could run twice for one change). `onChange` now runs once, after the change is applied, and its error is thrown from the `toggle()` / `expand()` / `collapse()` call.

## [1.4.4] - 2026-12-04

### Fixed

- html-dom plugin: `parseHTML()` dropped an `__proto__` attribute (it was assigned through the prototype setter), so `serializeHTML()` lost it and `diffDOM()` did not report it. `diffDOM()` read an attribute missing on one side through `Object.prototype`, so adding `constructor="x"` was reported as a change from `constructor="function Object() { [native code] }"`. Attributes are now own properties and compared as such.
- `getAlgorithm()` and `new DiffEngine({ algorithm })` treated names of `Object.prototype` members as algorithms: `algorithm: 'toString'` threw `algorithm.diff is not a function` instead of `Unknown diff algorithm: toString`, and `getAlgorithm('constructor')` returned the `Object` function instead of `undefined`.

## [1.4.3] - 2026-12-04

### Fixed

- `diffWords()`, `diffLinePair()` and `enhanceChangesWithWordDiff()`: an option passed as `undefined` (forwarded unset, e.g. `{ granularity: props.granularity }`) replaced its default, so `granularity: undefined` produced a character-level diff instead of the default word-level one. `undefined` options now keep their defaults.

## [1.4.2] - 2026-12-03

### Security

- The syntax tokenizers took time quadratic in the length of a line on some inputs (a markdown
  line of 50,000 `[` took about 4 s, a python line of spaces about the same), so one long line in
  a diff could block the event loop. Lines longer than 10,000 characters are now returned as one
  plain token; shorter lines are highlighted as before.

### Fixed

- `parsePatch` and `parseUnifiedDiffFull` read the C-quoted file names that `git diff` writes for names with non-ASCII, tab, `"` or `\` characters (`diff --git "a/\303\274.txt" "b/\303\274.txt"`). Before, such a file was not recognised as a git file entry: its name came back as the raw quoted text (or `/dev/null`) and `isNew`/`isDeleted`/`isRenamed` were lost.
- `toUnifiedString()` / `hunksToUnifiedString()` end a file name that contains a space with a tab, as git does. GNU `patch` cuts an unterminated name at the first space, so `toUnifiedString('a/my file.txt', 'b/my file.txt')` could not be applied with `patch` (`can't find file to patch`). Names without spaces, and names that already carry a tab and timestamp, are written as before.
- `parsePatch` sets `isNew` for a file whose `---` line is `/dev/null` and `isDeleted` for one whose `+++` line is `/dev/null`. Before, only git's `new file mode` / `deleted file mode` lines set them, so a plain unified diff (or `git diff --no-prefix`, whose `diff --git` line is not parsed) that creates or deletes a file reported both as `false`.

## [1.4.1] - 2026-12-02

### Fixed

- `HTMLRendererOptions.theme` (used by `new HTMLRenderer()`, `renderToHTML()` and `result.toHTML()`) is now typed `Theme | string`, as the README documents. A Theme object (for example from `createTheme()`) already worked at runtime, but passing one failed to compile (TS2322).

### Documentation

- README: the Algorithms examples (`createDiff(old, new, ...)`) and the `DiffEngine` API
  example (`engine.diff(old, new)`) used `new` as a variable name, which is a syntax error.
  They now use `oldText` and `newText`.

### Internal

- Every TypeScript/TSX example of the README runs as a test (`tests/readme/`), with a drift
  guard that fails when a README example changes without the test.

## [1.4.0] - 2026-12-02

### Added

- React views (`DiffView`, `UnifiedView`, `SplitView`, `InlineView`,
  `VirtualizedUnifiedView`) accept `ignoreWhitespace`, `ignoreCase` and `trimLines`,
  and `useDiff`/`useDiffAsync` accept `trimLines` and the `ignoreWhitespace` modes
  (new `UseDiffOptions` type). They were dropped before, so the React split view
  could not show `newContent`.

### Fixed

- **Pairing changed lines could take seconds**: with `granularity: 'word'` or
  `'char'` (and in `findLinePairs`), every deleted x added line pair of a block was
  scored with an unlimited word diff. Lines made of a few words repeated many times
  made each score slow: 20 x 20 lines of 1,000 words took about 2 s. Scoring now has
  a shared work budget (each line is also tokenized once); past it, the score is
  estimated from the words both lines share. Small inputs get the same scores as before.

### Changed

- README: unified and inline views (and `toUnifiedString()`) show the old text of
  lines whose difference was ignored, like `diff -w`; only split views show the new text.

## [1.3.0] - 2026-12-02

### Fixed

- **`applyDiff` applied truncated patches**: a hunk whose body had fewer lines than
  its `@@ -a,b +c,d @@` header announced (for example a patch cut off in transit)
  was applied as far as it went, so `applyDiff('a\nb\n', parsed)` with a missing
  `+B` line returned `'A\n'` instead of failing. Such hunks now throw an Error
  ("truncated or malformed"), as `patch` and `git apply` reject them.
- **Inline character diff split emoji**: `HTMLRenderer.renderWithWordDiff` in
  `inline` mode could cut an emoji or other astral character in half when two
  lines differed only in its second UTF-16 unit (e.g. 😀 vs 😁), rendering
  replacement characters (�) around the `<del>`/`<ins>` marks. Changed characters
  are now always highlighted whole.
- **Split view showed the old text in the new column**: with `ignoreWhitespace`,
  `ignoreCase` or `trimLines`, a line treated as unchanged showed its old text on
  both sides (e.g. `    a` instead of `a`). Such lines now carry the new text in
  `Change.newContent`, which the HTML and React split views show in the new column,
  and `reverseDiff` swaps it with `content`.
- **Inline and split HTML views highlighted different words than the word diff**:
  the split word view compared the n-th word of each line (so one inserted word
  marked the rest of the line as changed) and the inline view only trimmed a
  common start and end (so two separate edits marked the whole line). Both now use
  the same word/char diff as `diffWords` and `Change.segments`, honouring the
  diff's `granularity` and `ignoreCase`.
- **Character diff of long lines could take seconds**: with `granularity: 'char'`
  (and in `diffWords`), two long, heavily rewritten lines that still paired up
  were diffed character by character with no limit (about 3 s for a 24k-character
  line). The intra-line diff now has a work budget: past it, it falls back to word
  tokens, then to marking the changed middle as one deletion and one insertion.

### Removed

- The unfinished semantic JSON/YAML diff module (`diffJson`, `diffYaml`, ...). It
  was never reachable from any package entry point or documented; it only added
  dead code to the bundle.

## [1.2.0] - 2026-12-02

### Changed

- Built with tsup instead of two tsc passes. Each entry point is now bundled
  (shared code in chunks, so every entry still uses one instance of the core,
  plugin registry and themes): `dist/<entry>.js` (ESM) with `.d.ts` and
  `dist/<entry>.cjs` (CommonJS) with `.d.cts`, where `<entry>` is `index`,
  `react/index`, `plugins/{syntax,html-dom,html-text,markdown}/index` and
  `themes/index`. `import` and `require` of `@oxog/diffkit` and every subpath work
  as before and expose the same exports. `main` is now `./dist/index.cjs`, `module`
  `./dist/index.js` and `types` `./dist/index.d.cts`. The per-module files under
  `dist/esm/` and `dist/cjs/` are no longer shipped; they were never reachable through
  the `exports` map, so only tools that ignore `exports` and deep-import them are affected.
- `typesVersions` maps the subpaths (`react`, `plugins/*`, `themes`) to their
  declarations for TypeScript's `node10` (`moduleResolution: "node"`) resolution.
- `@types/react` is declared as an optional peer dependency (the `./react` declarations
  import `react`).
- `engines.node` is written `>=18` (was `>=18.0.0`; same range).

### Internal

- Tooling: adopted oxog-standard. Lint is ESLint 10 with typescript-eslint
  recommended-type-checked; managed CI (Node 18 to 26) and Trusted Publishing release
  workflow; packed-archive checks with publint and Are The Types Wrong.

## [1.1.1] - 2026-12-01

### Fixed

- **`useKeyboardNavigation().containerRef` could not be used as a `ref` with
  @types/react 18**: it was typed `RefObject<HTMLDivElement | null>`, so
  `<div ref={containerRef}>` failed to compile (TS2322) and needed a cast. It is
  now typed `RefObject<HTMLDivElement>` (what `useRef<HTMLDivElement>(null)`
  returns), which `<div ref={...}>` accepts with both @types/react 18 and 19.
  Runtime behavior is unchanged.

## [1.1.0] - 2026-11-30

### Fixed

- **CommonJS build was unusable**: `require('@oxog/diffkit')` (and every subpath)
  failed with `Cannot find module './core/diff-engine.js'` because the CommonJS
  output was loaded as ESM. CommonJS consumers now get real CommonJS, and
  TypeScript resolves separate declarations for `import` and `require`.
- **Myers diff ran out of memory** on large inputs: it stored a full copy of its
  state for every edit step (O(D·(N+M)) memory), so comparing two rewritten
  8,000-line files crashed Node with "heap out of memory". It now uses the
  linear-space variant (O(N+M) memory), skips lines that occur on only one side,
  and builds its output in linear time. Patience/Histogram, which fall back to
  Myers, benefit as well; Histogram picks split points so its recursion stays shallow.
- **Patience diff produced invalid edit scripts** (lines both kept and deleted,
  wrong indices) when unique lines were reordered, e.g. `a,c,d` → `d,a,c`.
- **Unified diff output was not a valid patch**: missing final newline, no
  `\ No newline at end of file` markers, `-1,0` instead of `-0,0` for empty
  files and an off-by-one start line for pure insertions. `patch` rejected it
  ("malformed patch"); it now applies with GNU `patch` and `git apply`.
- **Trailing-newline and CRLF/LF changes were invisible**: `createDiff('a\n', 'a')`
  and `createDiff('a\r\n', 'a\n')` reported no changes and produced an empty patch.
- **Parsing unified diffs**: deleted lines starting with `-- ` (or added lines
  starting with `++ `) were taken for file headers, and a trailing newline after
  the last hunk added a phantom context line. Hunks are now parsed by their
  header counts; CRLF lines and `\ No newline at end of file` are understood.
- **`applyDiff` silently corrupted content** when the patch did not match; it now
  verifies context/deleted lines and throws. It also reproduces line endings
  exactly and handles insertions into empty files.
- **`ignoreCase` / `ignoreWhitespace` showed normalized text** (lower-cased or
  whitespace-stripped) in hunks instead of the original lines.
- **`ignoreBlankLines` produced wrong line numbers and hunk headers.**
- **`granularity: 'word' | 'char'` was ignored**; changed line pairs now get
  intra-line `segments`.
- `toHTML(options)` ignored its options; `DiffEngine#getTheme()` returned
  `undefined` for theme names; `HTMLRenderer({ theme })` had no effect on the output.
- Word-level diff used an O(m·n) table per line (out of memory on very long lines).
- Markdown parser hung forever (and grew memory) on CRLF input; images were
  turned into `!alt` in plain text.
- `deepMerge`/`deepClone` replaced the result's prototype for `__proto__` keys;
  `deepClone` overflowed the stack on cycles and lost RegExp/class prototypes.
- `unescapeHtml` and the HTML text plugin decoded `&amp;lt;` to `<` (double
  decoding); numeric entities above U+FFFF were broken.
- HTML DOM plugin: attribute values were serialized unescaped (attribute
  injection), the whole document became one line (diffs were useless), and
  parsing was quadratic. HTML text plugin removed all line breaks.
- `createTheme({ extends })` ignored every base except `github-dark` and shared
  (and let you mutate) the preset's objects; theme names/values could break out
  of the generated CSS.
- `getTheme`, `getTokenizer`, `isLanguageSupported` and `detectLanguage` matched
  `Object.prototype` keys such as `__proto__` or `constructor`.
- SQL keywords in lower case were not highlighted (per-pattern regex flags were dropped);
  `syntaxPlugin({ language })` ignored the language unless registered on an engine.
- React: `DiffView`/`UnifiedView`/`SplitView`/`InlineView` overrode the
  surrounding `ThemeProvider` theme with github-dark; `useCopyToClipboard` left
  its status timer running after unmount.
- Semantic JSON diff: `ignorePaths` treated `.`, `[`, `(` as regex syntax.

### Added

- `ignoreLineEndings` option (treat CRLF/LF as equal and ignore the final newline).
- `Change.eol` and `Change.segments`; `toUnifiedString(oldFileName?, newFileName?)`.
- Property tests against a reference LCS and round-trip tests with GNU `patch` / `git apply`.
- Package verification (`npm run test:package`), CI workflow and a manual publish workflow.

### Changed

- Line terminators are now compared by default, like `diff`/`git`: CRLF vs LF
  and a missing final newline are reported as changes. Use `ignoreLineEndings: true`
  for the previous behavior. Appending a line to a file without a trailing newline
  now shows the last line as changed (`-b`, `+b`, `+c`), as `diff` does.
- Only `\n` ends a line in `DiffEngine` (a lone `\r` stays part of the line), as in `git`.
- `toUnifiedString()` ends with a newline; hunk headers for empty ranges use the
  standard "line before" start (`@@ -0,0 +1 @@`).
- `toHTML()` uses the full HTML renderer; HTML renderers add the theme's CSS
  variables (`style`) and `data-theme` to the root element.
- `stripHtmlTags`/`getVisibleText` keep line breaks.
- React: `ThemeProvider` follows later changes of its `theme` prop; `useDiff`
  no longer updates state during render (`loading` is always `false`);
  `useDiffAsync` recomputes when `ignoreWhitespace`/`ignoreCase` change.
- `deepMerge`/`shallowMerge` accept any object type (not only index-signature records).
- Package layout: `dist/esm` and `dist/cjs` each ship their own `.d.ts`;
  `dist/types` and source maps are no longer published. `./package.json` is exported.

## [1.0.0] - 2026-01-01

### Added

- Initial release of @oxog/diffkit
- Core diff engine with multiple algorithm support
  - Myers algorithm (default, classic O(ND) diff)
  - Patience algorithm (better for code diffs)
  - Histogram algorithm (optimized for large files)
- Multiple granularity levels: line, word, character
- HTML renderers with three view modes
  - Unified view (single column with +/- prefixes)
  - Split view (two columns side-by-side)
  - Inline view (changes highlighted inline)
- Plugin system with lifecycle hooks
  - Syntax highlighting plugin (JS, TS, Python, CSS, HTML, JSON, Markdown)
  - HTML DOM plugin (structure-aware HTML diffing)
  - HTML Text plugin (text-based HTML diffing)
  - Markdown plugin (structure-aware Markdown diffing)
- Complete theming system
  - Five built-in themes: github-dark, github-light, vscode-dark, vscode-light, monokai
  - CSS variables generation
  - Custom theme creation with extends support
- React components
  - DiffView (auto-selecting main component)
  - UnifiedView, SplitView, InlineView
  - ThemeProvider with context
  - useDiff and useTheme hooks
- Utility functions
  - LCS (Longest Common Subsequence)
  - Hunk generation and parsing
  - Statistics calculation
  - HTML escaping
  - Deep merge utilities
- Full TypeScript support with strict mode
- Zero runtime dependencies
- Dual package format (ESM + CommonJS)

### Technical Details

- Written in TypeScript 5.3 with strict mode
- ESM-first with CommonJS fallback
- React 17+ support (optional peer dependency)
- Node.js 18+ required
