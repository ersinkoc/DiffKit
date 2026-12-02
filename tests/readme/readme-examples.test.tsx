/**
 * README examples, verbatim. Every ```typescript / ```tsx block of README.md is
 * reproduced below between `README` markers (imports omitted: they are hoisted
 * to the top of this file and point at the package source) and run. Names the
 * examples take for granted (`oldText`, `engine`, `diff`, `theme`, ...) are
 * declared just before each block; the React example is rendered with
 * `renderToString`. The drift guard at the bottom fails when the README
 * changes without this file, and checks that every name a README block
 * imports is exported by the entry it is imported from.
 */
/* eslint-disable no-console, @typescript-eslint/no-unused-expressions -- README examples log results and show expressions with their values */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { renderToString } from 'react-dom/server';
import {
  createDiff,
  parseUnifiedDiffFull,
  applyDiff,
  reverseDiff,
  DiffEngine,
  syntaxPlugin,
  htmlDomPlugin,
  htmlTextPlugin,
  markdownPlugin,
  HTMLRenderer,
  getTheme,
  createTheme,
  generateCSSVars,
  cssVarsToString,
  type DiffOptions,
} from '../../src/index.js';
import { DiffView, ThemeProvider } from '../../src/renderers/react/index.js';

const oldText = 'line 1\nline 2\nline 3\n';
const newText = 'line 1\nline two\nline 3\nline 4\n';

afterEach(() => {
  vi.restoreAllMocks();
});

function captureLogs(): unknown[][] {
  const logs: unknown[][] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args);
  });
  return logs;
}

/** The content lines of a diff result, with their type. */
function lines(result: ReturnType<typeof createDiff>) {
  return result.hunks.flatMap((hunk) => hunk.changes.map((change) => `${change.type}:${change.content}`));
}

describe('README examples', () => {
  it('Basic Usage', () => {
    const logs = captureLogs();
    // README:begin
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
    // README:end
    expect(logs[0]).toEqual([
      { additions: 1, deletions: 1, changes: 2, oldLineCount: 1, newLineCount: 1 },
    ]);
    expect(logs[1]![0]).toBe(
      [
        '--- a/greeting.txt',
        '+++ b/greeting.txt',
        '@@ -1 +1 @@',
        '-Hello World',
        '\\ No newline at end of file',
        '+Hello DiffKit',
        '\\ No newline at end of file',
        '',
      ].join('\n')
    );
    expect(logs[2]![0]).toContain('Hello World');
    expect(logs[2]![0]).toContain('Hello DiffKit');
    expect(logs).toHaveLength(3);
  });

  it('Applying patches', () => {
    // README:begin
    const patch = createDiff(oldText, newText).toUnifiedString();
    const parsed = parseUnifiedDiffFull(patch);

    applyDiff(oldText, parsed) === newText; // true, byte for byte
    applyDiff(newText, reverseDiff(parsed)) === oldText; // true
    // README:end
    expect(applyDiff(oldText, parsed)).toBe(newText);
    expect(applyDiff(newText, reverseDiff(parsed))).toBe(oldText);
    // A patch that does not match the content throws
    expect(() => applyDiff('something else\n', parsed)).toThrow();
  });

  it('Using DiffEngine', () => {
    const oldCode = 'const a = 1;\nconst b = 2;\n';
    const newCode = 'const a = 1;\nconst b = 3;\n';
    // README:begin
    const engine = new DiffEngine({
      algorithm: 'patience',
      granularity: 'line',
      context: 3,
    });

    // Add syntax highlighting plugin
    engine.use(syntaxPlugin({ language: 'javascript' }));

    const result = engine.diff(oldCode, newCode);
    // README:end
    expect(result.stats).toMatchObject({ additions: 1, deletions: 1 });
    expect(lines(result)).toEqual([
      'normal:const a = 1;',
      'delete:const b = 2;',
      'add:const b = 3;',
    ]);
  });

  it('React Components', () => {
    const oldContent = 'Hello World\n';
    const newContent = 'Hello DiffKit\n';
    // README:begin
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
    // README:end
    const html = renderToString(<App />);
    expect(html).toContain('Hello World');
    expect(html).toContain('Hello DiffKit');
  });

  it('Algorithms: Myers', () => {
    // README:begin
    createDiff(oldText, newText, { algorithm: 'myers' });
    // README:end
    expect(applyDiff(oldText, parseUnifiedDiffFull(createDiff(oldText, newText, { algorithm: 'myers' }).toUnifiedString()))).toBe(newText);
  });

  it('Algorithms: Patience', () => {
    // README:begin
    createDiff(oldText, newText, { algorithm: 'patience' });
    // README:end
    expect(lines(createDiff(oldText, newText, { algorithm: 'patience' }))).toEqual(
      lines(createDiff(oldText, newText))
    );
  });

  it('Algorithms: Histogram', () => {
    // README:begin
    createDiff(oldText, newText, { algorithm: 'histogram' });
    // README:end
    expect(lines(createDiff(oldText, newText, { algorithm: 'histogram' }))).toEqual(
      lines(createDiff(oldText, newText))
    );
  });

  it('Unified View', () => {
    const diff = createDiff(oldText, newText);
    // README:begin
    const html = diff.toHTML({ mode: 'unified' });
    // README:end
    expect(html).toContain('line two');
    expect(html).not.toBe(diff.toHTML({ mode: 'split' }));
  });

  it('Split View', () => {
    const diff = createDiff(oldText, newText);
    // README:begin
    const renderer = new HTMLRenderer({ mode: 'split' });
    const html = renderer.render(diff);
    // README:end
    expect(html).toBe(diff.toHTML({ mode: 'split' }));
  });

  it('Inline View', () => {
    const diff = createDiff(oldText, newText);
    // README:begin
    const renderer = new HTMLRenderer({ mode: 'inline' });
    const html = renderer.render(diff);
    // README:end
    expect(html).toBe(diff.toHTML({ mode: 'inline' }));
  });

  it('Syntax Plugin', () => {
    const engine = new DiffEngine();
    // README:begin
    const syntax = syntaxPlugin({ language: 'typescript' });
    engine.use(syntax);

    const tokens = syntax.tokenize!('const a = 1;'); // [{ value: 'const', type: 'keyword', ... }, ...]
    // README:end
    expect(tokens[0]).toMatchObject({ value: 'const', type: 'keyword' });
    expect(tokens.map((token) => token.value).join('')).toBe('const a = 1;');
  });

  it('HTML DOM Plugin', () => {
    const engine = new DiffEngine();
    // README:begin
    engine.use(htmlDomPlugin({
      ignoreComments: true,
      ignoreAttributes: ['class'],
      preserveWhitespace: false, // default: collapse insignificant whitespace
    }));
    // README:end
    const result = engine.diff(
      '<div class="a"><p>One</p><!-- note --><p>Two</p></div>',
      '<div class="b"><p>One</p>\n  <p>Three</p></div>'
    );
    expect(result.stats).toMatchObject({ additions: 1, deletions: 1 });
    expect(lines(result).filter((line) => !line.startsWith('normal:'))).toEqual([
      expect.stringMatching(/^delete:.*Two/),
      expect.stringMatching(/^add:.*Three/),
    ]);
  });

  it('HTML Text Plugin', () => {
    const engine = new DiffEngine();
    // README:begin
    engine.use(htmlTextPlugin({
      stripTags: true,
      decodeEntities: true,
    }));
    // README:end
    const result = engine.diff('<p>Fish &amp; chips</p>\n<p>Tea</p>', '<p>Fish &amp; chips</p>\n<p>Coffee</p>');
    expect(lines(result)).toEqual(['normal:Fish & chips', 'delete:Tea', 'add:Coffee']);
  });

  it('Markdown Plugin', () => {
    const engine = new DiffEngine();
    // README:begin
    // Re-serialize the parsed blocks (normalizes list markers, spacing, ...)
    engine.use(markdownPlugin({ ignoreFormatting: true }));

    // Diff only the plain text (inline formatting, links and images removed)
    engine.use(markdownPlugin({ preserveStructure: false, ignoreFormatting: true }));
    // README:end
    const result = engine.diff('Some **bold** [link](https://a.example)\n', 'Some bold link\n');
    expect(result.stats).toMatchObject({ additions: 0, deletions: 0 });
  });

  it('Using Themes', () => {
    // README:begin
    const renderer = new HTMLRenderer({
      theme: 'github-dark',
    });
    // README:end
    const html = renderer.render(createDiff(oldText, newText));
    expect(html).toContain(getTheme('github-dark')!.colors.background);
  });

  it('Creating Custom Themes', () => {
    // README:begin
    const customTheme = createTheme({
      name: 'my-theme',
      extends: 'github-dark',
      colors: {
        background: '#1a1a1a',
        addedBackground: '#1a3d1a',
        deletedBackground: '#3d1a1a',
      },
    });
    // README:end
    expect(customTheme.name).toBe('my-theme');
    expect(customTheme.colors).toMatchObject({
      ...getTheme('github-dark')!.colors,
      background: '#1a1a1a',
      addedBackground: '#1a3d1a',
      deletedBackground: '#3d1a1a',
    });
  });

  it('CSS Variables', () => {
    const theme = getTheme('github-dark')!;
    // README:begin
    const vars = generateCSSVars(theme);
    const styleString = cssVarsToString(vars);
    // README:end
    expect(styleString).toContain(theme.colors.background);
    expect(styleString).toMatch(/^--[\w-]+: [^;]+;/);
  });

  it('API Reference: DiffEngine', () => {
    const options: DiffOptions = { context: 1 };
    const plugin = htmlTextPlugin();
    // README:begin
    const engine = new DiffEngine(options);
    engine.use(plugin);
    engine.setAlgorithm('patience');
    engine.setGranularity('word');
    engine.setTheme('github-dark');
    const result = engine.diff(oldText, newText);
    // README:end
    expect(result.stats).toMatchObject({ additions: 2, deletions: 1 });
  });

  it('API Reference: HTMLRenderer (option types; README fragment, see the drift guard)', () => {
    const result = createDiff('a b c\n', 'a x c\n', { granularity: 'word' });
    const renderer = new HTMLRenderer({
      mode: 'unified',
      theme: 'github-dark',
      lineNumbers: true,
      wrapLines: true,
    });
    expect(renderer.render(result)).toContain('a b c');
    // The README lists `theme: string | Theme`: the constructor and setTheme() take both.
    const light = getTheme('github-light')!;
    expect(new HTMLRenderer({ theme: light }).render(result)).toContain(light.colors.background);
    renderer.setTheme(light);
    expect(renderer.render(result)).toContain(light.colors.background);
    expect(renderer.renderWithWordDiff(result)).toContain('x');
  });
});

describe('README drift guard', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
  const blocks = [
    ...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g),
  ].map((m) => m[1]!);
  const normalize = (text: string) =>
    text
      .split('\n')
      .filter((line) => !line.startsWith('import '))
      .join('\n')
      .replace(/\s+/g, ' ')
      .trim();
  /** README blocks that are not code to run, each with the reason. */
  const FRAGMENTS = new Map([
    [
      normalize(`const renderer = new HTMLRenderer({
  mode: 'unified' | 'split' | 'inline',
  theme: string | Theme,
  lineNumbers: boolean,
  wrapLines: boolean,
});

const html = renderer.render(result);
const htmlWithWordDiff = renderer.renderWithWordDiff(result);`),
      'API reference: the option values are written as their types',
    ],
  ]);

  it('every README example is reproduced verbatim in this file', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'tests/readme/readme-examples.test.tsx'),
      'utf8'
    );
    const reproduced = [
      ...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g),
    ].map((m) => normalize(m[1]!));
    const fragments = blocks.map(normalize).filter((code) => FRAGMENTS.has(code));
    expect(fragments).toEqual([...FRAGMENTS.keys()]);
    for (const code of blocks.map(normalize)) {
      if (!FRAGMENTS.has(code)) expect(reproduced, code.slice(0, 60)).toContain(code);
    }
    expect(blocks).toHaveLength(19);
    expect(reproduced).toHaveLength(18);
  });

  it('every name a README block imports is exported by that entry point', async () => {
    const entries: Record<string, Record<string, unknown>> = {
      '@oxog/diffkit': await import('../../src/index.js'),
      '@oxog/diffkit/react': await import('../../src/renderers/react/index.js'),
    };
    const imports = blocks.flatMap((block) => [
      ...block.matchAll(/^import \{([^}]*)\} from '([^']+)';$/gm),
    ]);
    expect(imports.length).toBeGreaterThan(0);
    for (const [, names, from] of imports) {
      const entry = entries[from!];
      expect(entry, `unknown entry ${from}`).toBeDefined();
      for (const name of names!.split(',').map((n) => n.trim())) {
        if (name === '' || name.startsWith('type ')) continue;
        expect(entry, `${name} from ${from}`).toHaveProperty(name);
      }
    }
  });
});
