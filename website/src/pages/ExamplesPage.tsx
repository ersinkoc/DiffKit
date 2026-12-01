import { useMemo, useState } from 'react';
import { createDiff } from '@oxog/diffkit';
import { Link, Routes, Route, useLocation } from 'react-router-dom';

const examples = [
  { id: 'basic', title: 'Basic Usage', description: 'Simple text comparison' },
  { id: 'code', title: 'Code Diff', description: 'Compare source code and tokenize it' },
  { id: 'algorithms', title: 'Algorithm Comparison', description: 'Compare Myers, Patience, and Histogram algorithms' },
  { id: 'views', title: 'View Modes', description: 'Unified, Split, and Inline views' },
  { id: 'themes', title: 'Theme Showcase', description: 'All built-in themes' },
  { id: 'plugins', title: 'Plugins', description: 'Syntax, HTML and Markdown plugins' },
  { id: 'react', title: 'React Components', description: 'Using React components and hooks' },
  { id: 'custom-theme', title: 'Custom Themes', description: 'Creating custom themes' },
];

function ExampleSidebar() {
  const location = useLocation();
  const currentPath = location.pathname.replace('/examples/', '').replace('/examples', '') || 'basic';

  return (
    <nav className="w-64 flex-shrink-0 border-r border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
      <div className="p-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Examples</h2>
        <ul className="space-y-1">
          {examples.map((example) => (
            <li key={example.id}>
              <Link
                to={`/examples/${example.id}`}
                className={`block px-3 py-2 rounded-lg text-sm transition-colors ${
                  currentPath === example.id
                    ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium'
                    : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50'
                }`}
              >
                {example.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

function CodeBlock({ code, language = 'typescript' }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group">
      <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
        <code className={`language-${language}`}>{code}</code>
      </pre>
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 rounded opacity-0 group-hover:opacity-100 transition-opacity"
      >
        {copied ? 'Copied!' : 'Copy'}
      </button>
    </div>
  );
}

// Inputs for the live outputs below; the output is computed in the browser by @oxog/diffkit.
const BASIC_OLD = `Hello World
This is a test
Goodbye
`;

const BASIC_NEW = `Hello World
This is an example
Goodbye World
`;

const ALGO_OLD = `#include <stdio.h>

// Frobs foo heartily
int frobnitz(int foo)
{
    int i;
    for(i = 0; i < 10; i++)
    {
        printf("Your answer is: ");
        printf("%d\\n", foo);
    }
}

int fact(int n)
{
    if(n > 1)
    {
        return fact(n-1) * n;
    }
    return 1;
}

int main(int argc, char **argv)
{
    frobnitz(fact(10));
}
`;

const ALGO_NEW = `#include <stdio.h>

int fib(int n)
{
    if(n > 2)
    {
        return fib(n-1) + fib(n-2);
    }
    return 1;
}

// Frobs foo heartily
int frobnitz(int foo)
{
    int i;
    for(i = 0; i < 10; i++)
    {
        printf("%d\\n", foo);
    }
}

int main(int argc, char **argv)
{
    frobnitz(fib(10));
}
`;

function LiveOutput({ title, output }: { title: string; output: string }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300">{title}</h3>
      <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
        <code>{output}</code>
      </pre>
    </div>
  );
}

function BasicExample() {
  const patch = useMemo(
    () => createDiff(BASIC_OLD, BASIC_NEW).toUnifiedString('a/greeting.txt', 'b/greeting.txt'),
    []
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Basic Usage</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Learn how to perform a simple text comparison using DiffKit.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Simple Text Diff</h2>
        <CodeBlock code={`import { createDiff } from '@oxog/diffkit';

const oldText = \`Hello World
This is a test
Goodbye
\`;

const newText = \`Hello World
This is an example
Goodbye World
\`;

// Generate diff
const diff = createDiff(oldText, newText);

// A unified diff you can feed to \`patch\` or \`git apply\`
console.log(diff.toUnifiedString('a/greeting.txt', 'b/greeting.txt'));

// Or render as HTML ('unified' | 'split' | 'inline')
const html = diff.toHTML({ mode: 'unified' });
document.getElementById('diff-output')!.innerHTML = html;`} />
        <LiveOutput title="Output (computed live by @oxog/diffkit)" output={patch} />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">With Options</h2>
        <CodeBlock code={`import { createDiff } from '@oxog/diffkit';

const diff = createDiff(oldText, newText, {
  algorithm: 'patience',  // Better for code
  granularity: 'word',    // Paired changed lines get word segments
  ignoreWhitespace: true, // Ignore whitespace differences
});

const html = diff.toHTML({
  mode: 'unified',
  lineNumbers: true,
});`} />
      </div>

      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-blue-800 dark:text-blue-300 mb-2">Pro Tip</h3>
        <p className="text-sm text-blue-700 dark:text-blue-400">
          For best results with source code, use the <code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">patience</code> algorithm
          and <code className="bg-blue-100 dark:bg-blue-900/50 px-1 rounded">line</code> granularity.
        </p>
      </div>
    </div>
  );
}

function CodeExample() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Code Diff</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Compare source code and render it side by side.
        </p>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">JavaScript/TypeScript</h2>
        <CodeBlock code={`import { DiffEngine, HTMLRenderer } from '@oxog/diffkit';

const oldCode = \`function greet(name) {
  console.log("Hello, " + name);
}
\`;

const newCode = \`function greet(name: string): void {
  console.log(\\\`Hello, \\\${name}!\\\`);
}
\`;

const engine = new DiffEngine({ algorithm: 'patience' });
const result = engine.diff(oldCode, newCode);

const html = new HTMLRenderer({ mode: 'split', lineNumbers: true }).render(result);`} />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Tokenizing Code</h2>
        <p className="text-gray-600 dark:text-gray-400">
          The syntax plugin tokenizes code. The built-in renderers do not apply these tokens yet, so use
          them to build your own highlighting.
        </p>
        <CodeBlock code={`import { syntaxPlugin } from '@oxog/diffkit';

const python = syntaxPlugin({ language: 'python' });

const tokens = python.tokenize!('def calculate(x: int, y: int) -> int:');
// [{ value: 'def', line: 1, column: 1, type: 'keyword' }, ...]`} />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Supported Languages</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {['JavaScript', 'TypeScript', 'Python', 'Go', 'Rust', 'Java', 'C++', 'SQL', 'CSS', 'HTML', 'JSON', 'Markdown'].map((lang) => (
            <div key={lang} className="bg-gray-100 dark:bg-gray-800 px-3 py-2 rounded text-sm text-center">
              {lang}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const ALGORITHMS = ['myers', 'patience', 'histogram'] as const;

function AlgorithmsExample() {
  const [algorithm, setAlgorithm] = useState<(typeof ALGORITHMS)[number]>('myers');
  const output = useMemo(
    () => createDiff(ALGO_OLD, ALGO_NEW, { algorithm }).toUnifiedString('a/frob.c', 'b/frob.c'),
    [algorithm]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Algorithm Comparison</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Compare the three diff algorithms to understand when to use each one.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Myers</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            The classic O(ND) algorithm. Always finds a minimal diff. The default.
          </p>
          <CodeBlock code={`createDiff(oldText, newText, {
  algorithm: 'myers'
})`} />
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Patience</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Anchors on unique lines. Often more readable for source code.
          </p>
          <CodeBlock code={`createDiff(oldText, newText, {
  algorithm: 'patience'
})`} />
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Histogram</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Like Patience, but splits on the least frequent common lines.
          </p>
          <CodeBlock code={`createDiff(oldText, newText, {
  algorithm: 'histogram'
})`} />
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Same Input, Different Diffs</h2>
        <p className="text-gray-600 dark:text-gray-400">
          A function is moved above another and one is removed. All three diffs change 21 lines, but Myers
          matches braces and blank lines and interleaves the two functions, while Patience and Histogram keep
          whole functions together. Computed live:
        </p>
        <div className="flex gap-1">
          {ALGORITHMS.map((name) => (
            <button
              key={name}
              onClick={() => setAlgorithm(name)}
              className={`tab-button ${algorithm === name ? 'active' : ''}`}
            >
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </button>
          ))}
        </div>
        <LiveOutput title={`createDiff(old, new, { algorithm: '${algorithm}' }).toUnifiedString()`} output={output} />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">When to Use Each</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <th className="text-left py-2 px-4">Algorithm</th>
                <th className="text-left py-2 px-4">Best For</th>
                <th className="text-left py-2 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="text-gray-600 dark:text-gray-400">
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <td className="py-2 px-4 font-medium text-gray-900 dark:text-white">Myers</td>
                <td className="py-2 px-4">General text</td>
                <td className="py-2 px-4">O(ND) time, O(N + M) memory</td>
              </tr>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <td className="py-2 px-4 font-medium text-gray-900 dark:text-white">Patience</td>
                <td className="py-2 px-4">Source code</td>
                <td className="py-2 px-4">Falls back to Myers between anchors</td>
              </tr>
              <tr>
                <td className="py-2 px-4 font-medium text-gray-900 dark:text-white">Histogram</td>
                <td className="py-2 px-4">Code with repeated lines</td>
                <td className="py-2 px-4">Falls back to Myers where no split point is found</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ViewsExample() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">View Modes</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Choose the best view mode for your use case.
        </p>
      </div>

      <div className="space-y-8">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Unified View</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Single column with +/- prefixes. Best for reviewing sequential changes.
          </p>
          <CodeBlock code={`import { createDiff, renderUnified } from '@oxog/diffkit';

const result = createDiff(oldText, newText);
const html = renderUnified(result, {
  lineNumbers: true,
});`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Split View</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Two columns side-by-side. Best for comparing files visually.
          </p>
          <CodeBlock code={`import { createDiff, renderSplit } from '@oxog/diffkit';

const result = createDiff(oldText, newText);
const html = renderSplit(result, {
  lineNumbers: true,
  wrapLines: true,
});`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Inline View</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Changes highlighted inline within the text. Best for small changes.
          </p>
          <CodeBlock code={`import { createDiff, renderInline } from '@oxog/diffkit';

const result = createDiff(oldText, newText);
const html = renderInline(result);`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Word-Level Highlighting</h2>
          <CodeBlock code={`import { createDiff, HTMLRenderer } from '@oxog/diffkit';

const renderer = new HTMLRenderer({ mode: 'split' });
const html = renderer.renderWithWordDiff(createDiff(oldText, newText));`} />
        </div>
      </div>
    </div>
  );
}

function ThemesExample() {
  const themes = ['github-dark', 'github-light', 'vscode-dark', 'vscode-light', 'monokai'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Theme Showcase</h1>
        <p className="text-gray-600 dark:text-gray-400">
          DiffKit includes five built-in themes to match your application's style.
        </p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {themes.map((theme) => (
          <div key={theme} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 capitalize">
              {theme.replace('-', ' ')}
            </h3>
            <CodeBlock code={`import { getTheme } from '@oxog/diffkit';

const theme = getTheme('${theme}');`} />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Using Themes</h2>
        <CodeBlock code={`import { createDiff, renderUnified, getTheme, generateStylesheet } from '@oxog/diffkit';

// Get a built-in theme
const theme = getTheme('github-dark')!;

// Generate a stylesheet with the theme's CSS variables
const style = document.createElement('style');
style.textContent = generateStylesheet(theme);
document.head.appendChild(style);

// Render with the theme
const html = renderUnified(createDiff(oldText, newText), {}, theme);

// Or by name
const html2 = createDiff(oldText, newText).toHTML({ theme: 'monokai' });`} />
      </div>
    </div>
  );
}

function PluginsExample() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Using Plugins</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Plugins are registered on a <code>DiffEngine</code> with <code>engine.use()</code>.
        </p>
      </div>

      <div className="space-y-8">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Syntax Tokenizer</h2>
          <CodeBlock code={`import { DiffEngine, syntaxPlugin } from '@oxog/diffkit';

const engine = new DiffEngine();
const syntax = syntaxPlugin({ language: 'typescript' });
engine.use(syntax);

// Tokens for your own highlighting (the built-in renderers don't apply them yet)
const tokens = syntax.tokenize!('const answer = 42;');`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">HTML DOM Plugin</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Parses and re-serializes HTML with one block-level element per line before diffing.
          </p>
          <CodeBlock code={`import { DiffEngine, htmlDomPlugin } from '@oxog/diffkit';

const engine = new DiffEngine().use(
  htmlDomPlugin({
    ignoreAttributes: ['id', 'class'],
    ignoreComments: true,
  })
);

const result = engine.diff(
  '<div class="a"><p>One</p><p>Two</p></div>',
  '<div class="b"><p>One</p><p>2</p></div>'
);
// One changed line: <p>Two</p> -> <p>2</p> (the class change is ignored)`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Markdown Plugin</h2>
          <p className="text-gray-600 dark:text-gray-400">
            Compare Markdown by its text, ignoring inline formatting.
          </p>
          <CodeBlock code={`import { DiffEngine, markdownPlugin } from '@oxog/diffkit';

const engine = new DiffEngine().use(
  markdownPlugin({ preserveStructure: false, ignoreFormatting: true })
);

const result = engine.diff('Some **bold** text\\n', 'Some bold text\\n');
// result.stats.changes === 0`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">HTML Text Plugin</h2>
          <CodeBlock code={`import { DiffEngine, htmlTextPlugin } from '@oxog/diffkit';

const engine = new DiffEngine().use(
  htmlTextPlugin({ stripTags: true, decodeEntities: true })
);

const result = engine.diff(
  '<p>Tom &amp; Jerry</p>\\n',
  '<p><b>Tom</b> &amp; Jerry</p>\\n'
);
// result.stats.changes === 0 (only markup changed)`} />
        </div>
      </div>
    </div>
  );
}

function ReactExample() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">React Components</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Use DiffKit's React components for easy integration.
        </p>
      </div>

      <div className="space-y-8">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Basic Usage</h2>
          <CodeBlock code={`import { DiffView } from '@oxog/diffkit/react';

function MyDiff() {
  return (
    <DiffView
      old="Hello World"
      new="Hello Universe"
      mode="unified"
    />
  );
}`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">With Theme Provider</h2>
          <CodeBlock code={`import { ThemeProvider, DiffView } from '@oxog/diffkit/react';

function App({ oldCode, newCode }: { oldCode: string; newCode: string }) {
  return (
    <ThemeProvider theme="github-dark">
      <DiffView
        old={oldCode}
        new={newCode}
        mode="split"
        algorithm="patience"
        lineNumbers
      />
    </ThemeProvider>
  );
}`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Using Hooks</h2>
          <CodeBlock code={`import { useDiff, useTheme } from '@oxog/diffkit/react';

// Render inside a <ThemeProvider>
function CustomDiff({ oldText, newText }: { oldText: string; newText: string }) {
  const { result } = useDiff(oldText, newText, { algorithm: 'patience' });
  const { setTheme, cssVars } = useTheme();

  if (!result) return null;

  return (
    <div style={cssVars}>
      <div className="stats">
        Added: {result.stats.additions}, Removed: {result.stats.deletions}
      </div>
      <select onChange={(e) => setTheme(e.target.value)}>
        <option value="github-dark">GitHub Dark</option>
        <option value="github-light">GitHub Light</option>
      </select>
      <div dangerouslySetInnerHTML={{ __html: result.toHTML({ mode: 'unified' }) }} />
    </div>
  );
}`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Specific View Components</h2>
          <CodeBlock code={`import {
  UnifiedView,
  SplitView,
  InlineView
} from '@oxog/diffkit/react';

// Use a specific view component instead of <DiffView mode="...">
function Views({ oldText, newText }: { oldText: string; newText: string }) {
  return (
    <>
      <UnifiedView old={oldText} new={newText} lineNumbers />
      <SplitView old={oldText} new={newText} wrapLines />
      <InlineView old={oldText} new={newText} />
    </>
  );
}`} />
        </div>
      </div>
    </div>
  );
}

function CustomThemeExample() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Custom Themes</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Create custom themes to match your application's design.
        </p>
      </div>

      <div className="space-y-8">
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Create a Theme</h2>
          <CodeBlock code={`import { createTheme } from '@oxog/diffkit';

const myTheme = createTheme({
  name: 'my-custom-theme',
  type: 'dark',
  colors: {
    background: '#1a1a2e',
    unchangedText: '#eaeaea',
    addedText: '#00ff88',
    addedBackground: 'rgba(0, 255, 136, 0.1)',
    deletedText: '#ff4444',
    deletedBackground: 'rgba(255, 68, 68, 0.1)',
    modifiedText: '#ffaa00',
    modifiedBackground: 'rgba(255, 170, 0, 0.1)',
    lineNumber: '#666666',
    gutterBackground: '#0d0d1a',
    border: '#333333',
  },
});
// Colors you leave out come from github-dark (or the theme named in \`extends\`)`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Extend Existing Theme</h2>
          <CodeBlock code={`import { createTheme } from '@oxog/diffkit';

const myTheme = createTheme({
  name: 'my-github-variant',
  extends: 'github-light',
  colors: {
    // Only override what you need
    addedText: '#008800',
    deletedText: '#cc0000',
  },
});`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Using CSS Variables</h2>
          <CodeBlock code={`import { generateCSSVars, createTheme } from '@oxog/diffkit';

const theme = createTheme({ name: 'my-theme', colors: { background: '#1a1a2e' } });
const cssVars = generateCSSVars(theme);

// Output:
// { '--diffkit-bg': '#1a1a2e', '--diffkit-gutter-bg': '#161b22', ... }

// Use in your CSS:
// .diff-container {
//   background: var(--diffkit-bg);
// }`} />
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Use the Theme</h2>
          <CodeBlock code={`import { createDiff, HTMLRenderer } from '@oxog/diffkit';
import { DiffView } from '@oxog/diffkit/react';

// HTML renderer
const renderer = new HTMLRenderer({ mode: 'unified' });
renderer.setTheme(myTheme);
const html = renderer.render(createDiff(oldText, newText));

// React
<DiffView old={oldText} new={newText} theme={myTheme} />`} />
        </div>
      </div>
    </div>
  );
}

function ExampleIndex() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Examples</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Explore practical examples to learn how to use DiffKit effectively.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {examples.map((example) => (
          <Link
            key={example.id}
            to={`/examples/${example.id}`}
            className="block p-6 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg hover:border-blue-500 dark:hover:border-blue-400 transition-colors"
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              {example.title}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              {example.description}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function ExamplesPage() {
  return (
    <div className="flex min-h-[calc(100vh-64px)]">
      <ExampleSidebar />
      <main className="flex-1 p-8 overflow-auto">
        <div className="max-w-4xl">
          <Routes>
            <Route index element={<ExampleIndex />} />
            <Route path="basic" element={<BasicExample />} />
            <Route path="code" element={<CodeExample />} />
            <Route path="algorithms" element={<AlgorithmsExample />} />
            <Route path="views" element={<ViewsExample />} />
            <Route path="themes" element={<ThemesExample />} />
            <Route path="plugins" element={<PluginsExample />} />
            <Route path="react" element={<ReactExample />} />
            <Route path="custom-theme" element={<CustomThemeExample />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
