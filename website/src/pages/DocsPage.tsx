import { Routes, Route, Link, useLocation } from 'react-router-dom';

const sections = [
  { path: '', title: 'Getting Started' },
  { path: 'algorithms', title: 'Algorithms' },
  { path: 'view-modes', title: 'View Modes' },
  { path: 'word-diff', title: 'Word-Level Diff' },
  { path: 'plugins', title: 'Plugins' },
  { path: 'themes', title: 'Themes' },
  { path: 'react', title: 'React Components' },
  { path: 'api', title: 'API Reference' },
];

function DocsPage() {
  const location = useLocation();
  const currentPath = location.pathname.replace('/docs', '').replace(/^\//, '');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex gap-8">
        {/* Sidebar */}
        <nav className="w-64 flex-shrink-0">
          <div className="sticky top-24">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4">
              Documentation
            </h2>
            <ul className="space-y-2">
              {sections.map((section) => (
                <li key={section.path}>
                  <Link
                    to={`/docs/${section.path}`}
                    className={`block px-3 py-2 rounded-lg transition-colors ${
                      currentPath === section.path
                        ? 'bg-brand-50 text-brand-600 font-medium'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {section.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        {/* Content */}
        <main className="flex-1 min-w-0">
          <Routes>
            <Route index element={<GettingStarted />} />
            <Route path="algorithms" element={<Algorithms />} />
            <Route path="view-modes" element={<ViewModes />} />
            <Route path="word-diff" element={<WordDiff />} />
            <Route path="plugins" element={<Plugins />} />
            <Route path="themes" element={<Themes />} />
            <Route path="react" element={<ReactDocs />} />
            <Route path="api" element={<APIReference />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function DocSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="prose prose-gray max-w-none">
      <h1 className="text-3xl font-bold mb-8">{title}</h1>
      {children}
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="bg-gray-900 text-gray-100 rounded-lg p-4 overflow-x-auto my-4">
      <code>{code}</code>
    </pre>
  );
}

function GettingStarted() {
  return (
    <DocSection title="Getting Started">
      <h2 className="text-2xl font-semibold mt-8 mb-4">Installation</h2>
      <CodeBlock code="npm install @oxog/diffkit" />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Quick Start</h2>
      <p className="text-gray-600 mb-4">
        The simplest way to create a diff is using the <code>createDiff</code> function:
      </p>
      <CodeBlock code={`import { createDiff } from '@oxog/diffkit';

const diff = createDiff(
  'Hello World',
  'Hello DiffKit'
);

// Get statistics
console.log(diff.stats);
// { additions: 1, deletions: 1, changes: 2, oldLineCount: 1, newLineCount: 1 }

// Get a unified diff (accepted by GNU patch and git apply)
console.log(diff.toUnifiedString('a/greeting.txt', 'b/greeting.txt'));
// --- a/greeting.txt
// +++ b/greeting.txt
// @@ -1 +1 @@
// -Hello World
// \\ No newline at end of file
// +Hello DiffKit
// \\ No newline at end of file

// Get HTML output (mode: 'unified' | 'split' | 'inline')
console.log(diff.toHTML({ mode: 'split' }));`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Applying Patches</h2>
      <p className="text-gray-600 mb-4">
        Patches can be parsed, applied and reversed. <code>applyDiff</code> checks every context and
        deleted line and throws if the patch does not match, instead of producing corrupted output.
      </p>
      <CodeBlock code={`import { createDiff, parseUnifiedDiffFull, applyDiff, reverseDiff } from '@oxog/diffkit';

const oldText = 'one\\ntwo\\nthree\\n';
const newText = 'one\\n2\\nthree\\n';

const patch = createDiff(oldText, newText).toUnifiedString();
const parsed = parseUnifiedDiffFull(patch);

applyDiff(oldText, parsed) === newText; // true, byte for byte
applyDiff(newText, reverseDiff(parsed)) === oldText; // true`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Using DiffEngine</h2>
      <p className="text-gray-600 mb-4">
        For more control, use the <code>DiffEngine</code> class:
      </p>
      <CodeBlock code={`import { DiffEngine, syntaxPlugin } from '@oxog/diffkit';

const engine = new DiffEngine({
  algorithm: 'patience',
  granularity: 'line',
  context: 3,
});

// Add syntax highlighting
engine.use(syntaxPlugin({ language: 'javascript' }));

const result = engine.diff(oldCode, newCode);`} />
      <p className="text-gray-600 mb-4">
        The syntax plugin provides a tokenizer; the built-in HTML and React renderers do not apply
        its tokens yet, so registering it does not change their output.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Options</h2>
      <ul className="list-disc pl-6 text-gray-600 space-y-2">
        <li><code>algorithm</code>: <code>'myers'</code> | <code>'patience'</code> | <code>'histogram'</code> (default: <code>'myers'</code>)</li>
        <li><code>granularity</code>: <code>'line'</code> | <code>'word'</code> | <code>'char'</code> (default: <code>'line'</code>)</li>
        <li><code>context</code>: Number of context lines (default: 3)</li>
        <li><code>ignoreCase</code>: Ignore case differences (default: false)</li>
        <li><code>ignoreWhitespace</code>: <code>boolean</code> | <code>'all'</code> | <code>'leading'</code> | <code>'trailing'</code> | <code>'collapse'</code> | <code>'ignore'</code> (default: false; <code>true</code> and <code>'ignore'</code> ignore all whitespace)</li>
        <li><code>trimLines</code>: Trim lines before comparing (default: false)</li>
        <li><code>ignoreBlankLines</code>: Do not report changes that consist only of blank lines (default: false)</li>
        <li><code>ignoreLineEndings</code>: Treat CRLF and LF as equal and ignore a missing final newline (default: false)</li>
      </ul>
      <p className="text-gray-600 mt-4">
        Hunks are always line based and show the original lines, even when the comparison ignores case or
        whitespace. With <code>granularity: 'word'</code> or <code>'char'</code>, changed lines that pair
        with a similar line on the other side get intra-line <code>segments</code>. Line terminators are
        compared by default, like <code>diff</code> and <code>git</code>: a CRLF line differs from the same
        LF line, and a missing newline at the end of the file is a change.
      </p>
    </DocSection>
  );
}

function Algorithms() {
  return (
    <DocSection title="Algorithms">
      <p className="text-gray-600 mb-8">
        DiffKit provides three diff algorithms, each optimized for different use cases.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Myers Algorithm</h2>
      <p className="text-gray-600 mb-4">
        The default algorithm. Classic O(ND) diff algorithm that produces minimal edit scripts.
        DiffKit uses the linear-space variant, so memory is O(N + M); running time grows with the
        number of differences D.
      </p>
      <CodeBlock code={`createDiff(oldText, newText, { algorithm: 'myers' });`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Patience Algorithm</h2>
      <p className="text-gray-600 mb-4">
        Uses unique lines as anchors for better readability. Produces more human-friendly diffs,
        especially for code. Used by Git for the "patience diff" option.
      </p>
      <CodeBlock code={`createDiff(oldText, newText, { algorithm: 'patience' });`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Histogram Algorithm</h2>
      <p className="text-gray-600 mb-4">
        Like Patience, but it counts line occurrences and splits on the least frequent common lines, so it
        also works when few lines are unique. Falls back to Myers where no split point is found.
      </p>
      <CodeBlock code={`createDiff(oldText, newText, { algorithm: 'histogram' });`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">When to Use Each</h2>
      <table className="w-full border-collapse mt-4">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-gray-200 px-4 py-2 text-left">Algorithm</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Best For</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-gray-200 px-4 py-2">Myers</td>
            <td className="border border-gray-200 px-4 py-2">General text; the smallest possible diff</td>
          </tr>
          <tr>
            <td className="border border-gray-200 px-4 py-2">Patience</td>
            <td className="border border-gray-200 px-4 py-2">Source code, structured content</td>
          </tr>
          <tr>
            <td className="border border-gray-200 px-4 py-2">Histogram</td>
            <td className="border border-gray-200 px-4 py-2">Code with many repeated lines (braces, blank lines)</td>
          </tr>
        </tbody>
      </table>
    </DocSection>
  );
}

function ViewModes() {
  return (
    <DocSection title="View Modes">
      <p className="text-gray-600 mb-8">
        DiffKit supports three view modes for displaying diffs, plus virtual scrolling for large files.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Unified View</h2>
      <p className="text-gray-600 mb-4">
        Single column with +/- prefixes. The most common format, used by git diff.
      </p>
      <CodeBlock code={`import { HTMLRenderer } from '@oxog/diffkit';

const renderer = new HTMLRenderer({ mode: 'unified' });
const html = renderer.render(diff);`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Split View</h2>
      <p className="text-gray-600 mb-4">
        Two columns side-by-side. Old content on the left, new content on the right.
        Great for code review.
      </p>
      <CodeBlock code={`const renderer = new HTMLRenderer({ mode: 'split' });
const html = renderer.render(diff);`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Inline View</h2>
      <p className="text-gray-600 mb-4">
        Changes highlighted inline within the text. Best for prose or when space is limited.
      </p>
      <CodeBlock code={`const renderer = new HTMLRenderer({ mode: 'inline' });
const html = renderer.render(diff);`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Virtual Scrolling (React)</h2>
      <p className="text-gray-600 mb-4">
        For large diffs, use virtualized components that only render visible lines for better performance.
      </p>
      <CodeBlock code={`import { VirtualizedUnifiedView } from '@oxog/diffkit/react';

<VirtualizedUnifiedView
  old={oldContent}
  new={newContent}
  containerHeight={600}
  lineHeight={22}
  virtualize="auto" // true | false | 'auto'
  virtualizeThreshold={500}
/>`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Renderer Options</h2>
      <CodeBlock code={`const renderer = new HTMLRenderer({
  mode: 'unified',
  theme: 'github-dark',
  lineNumbers: true,
  wrapLines: false,
});`} />
      <p className="text-gray-600 mb-4">
        The selected theme is applied as CSS variables on the root element. All line content is HTML-escaped.
      </p>
    </DocSection>
  );
}

function WordDiff() {
  return (
    <DocSection title="Word-Level Diff">
      <p className="text-gray-600 mb-8">
        DiffKit provides word and character-level diffing to highlight exactly what changed within modified lines.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Basic Usage</h2>
      <CodeBlock code={`import { diffWords } from '@oxog/diffkit';

const result = diffWords(
  'Hello world',
  'Hello there'
);

// result.oldSegments: [{ text: 'Hello ', type: 'equal' }, { text: 'world', type: 'delete' }]
// result.newSegments: [{ text: 'Hello ', type: 'equal' }, { text: 'there', type: 'insert' }]
// result.hasDifferences: true`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Character-Level Diff</h2>
      <p className="text-gray-600 mb-4">
        For finer granularity, use character-level diffing:
      </p>
      <CodeBlock code={`const result = diffWords('cat', 'bat', {
  granularity: 'char'
});

// result.oldSegments: [{ text: 'c', type: 'delete' }, { text: 'at', type: 'equal' }]
// result.newSegments: [{ text: 'b', type: 'insert' }, { text: 'at', type: 'equal' }]`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Enhance Line Diffs</h2>
      <p className="text-gray-600 mb-4">
        Automatically pair and enhance delete/add line pairs with word-level segments:
      </p>
      <CodeBlock code={`import { enhanceChangesWithWordDiff, type Change } from '@oxog/diffkit';

const changes: Change[] = [
  { type: 'delete', content: 'const x = 1;', oldLineNumber: 1 },
  { type: 'add', content: 'const x = 2;', newLineNumber: 1 },
];

const enhanced = enhanceChangesWithWordDiff(changes);
enhanced[0].segments
// [{ text: 'const x = ', type: 'equal' }, { text: '1;', type: 'delete' }]
enhanced[1].segments
// [{ text: 'const x = ', type: 'equal' }, { text: '2;', type: 'insert' }]
enhanced[0].hasPairedChange    // true
enhanced[0].pairedChangeIndex  // 1`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Render to HTML</h2>
      <CodeBlock code={`import { diffWords, segmentsToHtml } from '@oxog/diffkit';

const result = diffWords('Hello world', 'Hello there');

const html = segmentsToHtml(result.newSegments, {
  deleteClass: 'my-delete-class',
  insertClass: 'my-insert-class',
  equalClass: 'my-equal-class',
});
// <span class="my-equal-class">Hello </span><span class="my-insert-class">there</span>`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">In a Line Diff</h2>
      <p className="text-gray-600 mb-4">
        <code>createDiff</code> with <code>granularity: 'word'</code> or <code>'char'</code> attaches
        <code> segments</code> to changed lines it can pair with a similar line on the other side:
      </p>
      <CodeBlock code={`import { createDiff } from '@oxog/diffkit';

const diff = createDiff('return true;\\n', 'return greeting;\\n', {
  granularity: 'word',
});

diff.hunks[0].changes[0].segments;
// [{ text: 'return ', type: 'equal' }, { text: 'true;', type: 'delete' }]
diff.hunks[0].changes[1].segments;
// [{ text: 'return ', type: 'equal' }, { text: 'greeting;', type: 'insert' }]`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Options</h2>
      <ul className="list-disc pl-6 text-gray-600 space-y-2">
        <li><code>granularity</code>: <code>'word'</code> | <code>'char'</code> (default: <code>'word'</code>)</li>
        <li><code>ignoreWhitespace</code>: Ignore whitespace differences</li>
        <li><code>ignoreCase</code>: Case-insensitive comparison</li>
        <li><code>minMatchLength</code>: Minimum length of an equal run to keep</li>
      </ul>
    </DocSection>
  );
}

function Plugins() {
  return (
    <DocSection title="Plugins">
      <p className="text-gray-600 mb-8">
        Extend DiffKit with plugins for specialized diffing.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Syntax Plugin</h2>
      <p className="text-gray-600 mb-4">
        Provides a syntax tokenizer for supported languages. The built-in HTML and React renderers do not
        apply these tokens yet, so registering the plugin does not change their output; use
        <code> tokenize</code> to build your own highlighting.
      </p>
      <CodeBlock code={`import { syntaxPlugin } from '@oxog/diffkit';

const syntax = syntaxPlugin({ language: 'typescript' });
engine.use(syntax);

const tokens = syntax.tokenize!('const a = 1;');
// [{ value: 'const', line: 1, column: 1, type: 'keyword' }, ...]`} />
      <p className="text-gray-600 mb-4">
        <strong>Supported languages:</strong> javascript, typescript, python, go, rust, java, cpp, css, html, json, markdown, sql
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">HTML DOM Plugin</h2>
      <p className="text-gray-600 mb-4">
        Structure-aware HTML diffing. The HTML is parsed and re-serialized with one block-level element
        per line, so the diff points at the block that changed.
      </p>
      <CodeBlock code={`import { htmlDomPlugin } from '@oxog/diffkit';

engine.use(htmlDomPlugin({
  ignoreComments: true,
  ignoreAttributes: ['class'],
  preserveWhitespace: false, // default: collapse insignificant whitespace
}));`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">HTML Text Plugin</h2>
      <p className="text-gray-600 mb-4">
        Text-based HTML diffing with tag stripping (line breaks are kept).
      </p>
      <CodeBlock code={`import { htmlTextPlugin } from '@oxog/diffkit';

engine.use(htmlTextPlugin({
  stripTags: true,
  decodeEntities: true,
}));`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Markdown Plugin</h2>
      <p className="text-gray-600 mb-4">
        Markdown normalization before diffing. With the default options
        (<code>preserveStructure: true, ignoreFormatting: false</code>) the content is diffed unchanged.
      </p>
      <CodeBlock code={`import { markdownPlugin } from '@oxog/diffkit';

// Re-serialize the parsed blocks (normalizes list markers, spacing, ...)
engine.use(markdownPlugin({ ignoreFormatting: true }));

// Diff only the plain text (inline formatting, links and images removed)
engine.use(markdownPlugin({ preserveStructure: false, ignoreFormatting: true }));`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Plugin Lifecycle</h2>
      <p className="text-gray-600 mb-4">
        A plugin is an object with a <code>name</code>, a <code>version</code> and optional hooks that
        <code> DiffEngine</code> calls:
      </p>
      <ul className="list-disc pl-6 text-gray-600 space-y-2">
        <li><code>onInit(engine)</code>: Called when the plugin is registered with <code>engine.use()</code></li>
        <li><code>onBeforeDiff(content)</code>: Transform each input before diffing</li>
        <li><code>onAfterDiff(result)</code>: Transform the result after diffing</li>
      </ul>
      <CodeBlock code={`import { DiffEngine, type DiffPlugin } from '@oxog/diffkit';

const lowercase: DiffPlugin = {
  name: 'lowercase',
  version: '1.0.0',
  onBeforeDiff: (content) => content.toLowerCase(),
};

const result = new DiffEngine().use(lowercase).diff('Hello\\n', 'HELLO\\n');
// result.stats.changes === 0`} />
    </DocSection>
  );
}

function Themes() {
  return (
    <DocSection title="Themes">
      <p className="text-gray-600 mb-8">
        DiffKit includes a complete theming system with pre-built themes and custom theme support.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Built-in Themes</h2>
      <ul className="list-disc pl-6 text-gray-600 space-y-2 mb-4">
        <li><code>github-dark</code> (default)</li>
        <li><code>github-light</code></li>
        <li><code>vscode-dark</code></li>
        <li><code>vscode-light</code></li>
        <li><code>monokai</code></li>
      </ul>

      <h2 className="text-2xl font-semibold mt-8 mb-4">Using Themes</h2>
      <CodeBlock code={`import { HTMLRenderer, getTheme } from '@oxog/diffkit';

const renderer = new HTMLRenderer({
  theme: 'github-dark',
});

// Or get a theme object
const theme = getTheme('vscode-dark'); // Theme | undefined`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Creating Custom Themes</h2>
      <CodeBlock code={`import { createTheme } from '@oxog/diffkit';

const customTheme = createTheme({
  name: 'my-theme',
  extends: 'github-dark',
  colors: {
    background: '#1a1a1a',
    addedBackground: '#1a3d1a',
    deletedBackground: '#3d1a1a',
  },
});
// Colors you leave out come from the theme named in \`extends\``} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">CSS Variables</h2>
      <CodeBlock code={`import { getTheme, generateCSSVars, cssVarsToString, applyCSSVars } from '@oxog/diffkit';

const vars = generateCSSVars(getTheme('github-light')!);
// { '--diffkit-bg': '#ffffff', '--diffkit-gutter-bg': '#f6f8fa', ... }

const styleString = cssVarsToString(vars);
// '--diffkit-bg: #ffffff; --diffkit-gutter-bg: #f6f8fa; ...'

// Apply to an element
applyCSSVars(element, vars);`} />
    </DocSection>
  );
}

function ReactDocs() {
  return (
    <DocSection title="React Components">
      <p className="text-gray-600 mb-8">
        DiffKit provides ready-to-use React components (React 17+) and hooks for diffing, theming, keyboard
        navigation, collapsing hunks and copying.
      </p>

      <h2 className="text-2xl font-semibold mt-8 mb-4">DiffView Component</h2>
      <CodeBlock code={`import { DiffView } from '@oxog/diffkit/react';

function App() {
  return (
    <DiffView
      old={oldContent}
      new={newContent}
      mode="split"
      lineNumbers
      algorithm="patience"
      theme="github-dark"
    />
  );
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Virtualized View</h2>
      <p className="text-gray-600 mb-4">
        For large diffs with thousands of lines, use virtualized components for smooth scrolling:
      </p>
      <CodeBlock code={`import { VirtualizedUnifiedView } from '@oxog/diffkit/react';

<VirtualizedUnifiedView
  old={oldContent}
  new={newContent}
  containerHeight={600}
  lineHeight={22}
  virtualize="auto"
/>`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">ThemeProvider</h2>
      <CodeBlock code={`import { ThemeProvider, DiffView } from '@oxog/diffkit/react';

function App() {
  return (
    <ThemeProvider theme="github-dark">
      <DiffView old={oldContent} new={newContent} />
    </ThemeProvider>
  );
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Hooks</h2>

      <h3 className="text-xl font-semibold mt-6 mb-3">useDiff</h3>
      <CodeBlock code={`import { useDiff } from '@oxog/diffkit/react';

function MyComponent({ oldText, newText }: { oldText: string; newText: string }) {
  const { result, loading, error } = useDiff(oldText, newText, {
    algorithm: 'myers',
  });

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return <pre>{JSON.stringify(result?.stats, null, 2)}</pre>;
}`} />

      <h3 className="text-xl font-semibold mt-6 mb-3">useKeyboardNavigation</h3>
      <p className="text-gray-600 mb-4">
        Keyboard navigation over a list of items: <code>ArrowDown</code>/<code>j</code> and
        <code> ArrowUp</code>/<code>k</code> move, <code>Home</code>/<code>End</code> jump, <code>Enter</code>/
        <code>Space</code> select and <code>Escape</code> cancels. The returned props include
        <code> role</code>, <code>aria-selected</code> and <code>aria-activedescendant</code>.
      </p>
      <CodeBlock code={`import type { RefObject } from 'react';
import { useKeyboardNavigation } from '@oxog/diffkit/react';

function DiffWithKeyboard({ lines }: { lines: string[] }) {
  const { focusedIndex, containerRef, containerProps, getItemProps } =
    useKeyboardNavigation(lines.length, {
      onSelect: (index) => console.log('Selected line:', index),
    });

  return (
    // The cast is only needed with @types/react 18 (its ref prop rejects RefObject<T | null>)
    <div ref={containerRef as RefObject<HTMLDivElement>} {...containerProps}>
      {lines.map((line, i) => (
        <div
          key={i}
          {...getItemProps(i)}
          className={i === focusedIndex ? 'selected' : ''}
        >
          {line}
        </div>
      ))}
    </div>
  );
}`} />

      <h3 className="text-xl font-semibold mt-6 mb-3">useCollapsible</h3>
      <p className="text-gray-600 mb-4">
        Manage collapsible hunks with auto-collapse for large sections:
      </p>
      <CodeBlock code={`import type { Hunk } from '@oxog/diffkit';
import { useCollapsible } from '@oxog/diffkit/react';

function CollapsibleDiff({ hunks }: { hunks: Hunk[] }) {
  const {
    isCollapsed,
    toggle,
    expandAll,
    collapseAll,
  } = useCollapsible(hunks, {
    defaultState: 'auto',
    autoCollapseThreshold: 50,
  });

  return (
    <div>
      <button onClick={expandAll}>Expand All</button>
      <button onClick={collapseAll}>Collapse All</button>
      {hunks.map((hunk, i) => (
        <div key={i}>
          <button onClick={() => toggle(i)}>
            {isCollapsed(i) ? 'Expand' : 'Collapse'}
          </button>
          {!isCollapsed(i) && <pre>{hunk.changes.map((c) => c.content).join('\\n')}</pre>}
        </div>
      ))}
    </div>
  );
}`} />

      <h3 className="text-xl font-semibold mt-6 mb-3">useCopyToClipboard</h3>
      <p className="text-gray-600 mb-4">
        Copy diff content with various formatting options:
      </p>
      <CodeBlock code={`import type { Hunk } from '@oxog/diffkit';
import { useCopyToClipboard } from '@oxog/diffkit/react';

function CopyableDiff({ hunks }: { hunks: Hunk[] }) {
  const {
    status,
    copyAllHunks,
    copyAdditions,
    copyAsUnifiedDiff,
  } = useCopyToClipboard();

  return (
    <div>
      <button onClick={() => copyAllHunks(hunks)}>
        {status === 'success' ? 'Copied!' : 'Copy All'}
      </button>
      <button onClick={() => copyAdditions(hunks)}>
        Copy Additions Only
      </button>
      <button onClick={() => copyAsUnifiedDiff(hunks)}>
        Copy as Unified Diff
      </button>
    </div>
  );
}`} />

      <h3 className="text-xl font-semibold mt-6 mb-3">useTheme</h3>
      <p className="text-gray-600 mb-4">
        Reads and changes the theme of the surrounding <code>ThemeProvider</code>:
      </p>
      <CodeBlock code={`import { useTheme } from '@oxog/diffkit/react';

function ThemedComponent() {
  const { theme, setTheme, cssVars } = useTheme();

  return (
    <div style={cssVars}>
      Current theme: {theme.name}
      <button onClick={() => setTheme('monokai')}>
        Switch to Monokai
      </button>
    </div>
  );
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Accessibility</h2>
      <p className="text-gray-600 mb-4">
        The view components render plain markup without keyboard handling of their own. Use
        <code> useKeyboardNavigation</code> (or <code>useHunkNavigation</code> / <code>useChangeNavigation</code>)
        to add focus management and the ARIA attributes it returns.
      </p>
    </DocSection>
  );
}

function APIReference() {
  return (
    <DocSection title="API Reference">
      <h2 className="text-2xl font-semibold mt-8 mb-4">createDiff(old, new, options?)</h2>
      <p className="text-gray-600 mb-4">Creates a diff result between two strings.</p>
      <CodeBlock code={`createDiff(oldContent: string, newContent: string, options?: {
  algorithm?: 'myers' | 'patience' | 'histogram'
  granularity?: 'line' | 'word' | 'char'
  context?: number
  ignoreWhitespace?: boolean | 'all' | 'leading' | 'trailing' | 'collapse' | 'ignore'
  ignoreCase?: boolean
  trimLines?: boolean
  ignoreBlankLines?: boolean
  ignoreLineEndings?: boolean
}): DiffResult`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">DiffEngine</h2>
      <CodeBlock code={`class DiffEngine {
  constructor(options?: DiffEngineOptions)
  use(plugin: DiffPlugin): this
  setAlgorithm(algorithm: AlgorithmType): this
  setGranularity(granularity: GranularityType): this
  setTheme(theme: string | Theme): this
  diff(oldContent: string, newContent: string): DiffResult
  getPlugins(): DiffPlugin[]
  getTheme(): Theme | undefined
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">DiffResult</h2>
      <CodeBlock code={`interface DiffResult {
  oldContent: string
  newContent: string
  hunks: Hunk[]
  stats: DiffStats
  options: DiffOptions
  toJSON(): DiffJSON
  toUnifiedString(oldFileName?: string, newFileName?: string): string
  toHTML(options?: HTMLRendererOptions): string
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Patches</h2>
      <CodeBlock code={`parseUnifiedDiffFull(diff: string): ParsedUnifiedDiff
parsePatch(patch: string): ParsedPatch // multi-file patches
isValidUnifiedDiff(diff: string): boolean
applyDiff(content: string, parsed: ParsedUnifiedDiff): string // throws if the patch does not match
reverseDiff(parsed: ParsedUnifiedDiff): ParsedUnifiedDiff`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">HTMLRenderer</h2>
      <CodeBlock code={`class HTMLRenderer {
  constructor(options?: HTMLRendererOptions)
  setMode(mode: 'unified' | 'split' | 'inline'): void
  setTheme(theme: Theme | string): void
  render(result: DiffResult): string
  renderWithWordDiff(result: DiffResult): string
}`} />

      <h2 className="text-2xl font-semibold mt-8 mb-4">Theme Functions</h2>
      <CodeBlock code={`createTheme(options: CreateThemeOptions): Theme
validateTheme(theme: unknown): theme is Theme
cloneTheme(theme: Theme, newName: string): Theme
generateCSSVars(theme: Theme): Record<string, string>
cssVarsToString(vars: Record<string, string>): string
applyCSSVars(element: HTMLElement, vars: Record<string, string>): void
generateStylesheet(theme: Theme): string
getTheme(name: string): Theme | undefined
listThemes(): string[]`} />
    </DocSection>
  );
}

export default DocsPage;
