/**
 * Regression tests for bugs found in plugins, renderers, themes and utils.
 */
import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseMarkdown, getPlainText } from '../../src/plugins/markdown/index.js';
import { deepMerge, deepClone } from '../../src/utils/merge.js';
import { escapeHtml, unescapeHtml } from '../../src/utils/escape.js';
import { decodeHtmlEntities, stripHtmlTags, containsHtml } from '../../src/plugins/html-text/index.js';
import { htmlDomPlugin } from '../../src/plugins/html-dom/index.js';
import { parseHTML, serializeHTML } from '../../src/plugins/html-dom/dom-parser.js';
import { createTheme, getTheme, githubDark, githubLight, generateStylesheet, cssVarsToString } from '../../src/themes/index.js';
import { getTokenizer, isLanguageSupported, detectLanguage } from '../../src/plugins/syntax/languages/index.js';
import { diffJson } from '../../src/plugins/semantic/json-differ.js';
import { createDiff, DiffEngine } from '../../src/core/diff-engine.js';
import { HTMLRenderer } from '../../src/renderers/html/index.js';
import { ThemeProvider } from '../../src/renderers/react/ThemeProvider.js';
import { DiffView } from '../../src/renderers/react/DiffView.js';

describe('markdown parser', () => {
  it('terminates on CRLF input (used to loop forever)', () => {
    const blocks = parseMarkdown('# Title\r\nbody\r\n');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph']);
    expect(blocks[0]!.content).toBe('Title');
  });

  it('strips images before links in plain text', () => {
    expect(getPlainText(parseMarkdown('![logo](a.png) and [link](b)'))).toBe('logo and link');
  });
});

describe('deepMerge / deepClone', () => {
  it('keeps "__proto__" as data instead of replacing the prototype', () => {
    const source = JSON.parse('{"a":1,"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    const merged = deepMerge({ b: 2 } as Record<string, unknown>, source);
    expect((merged as { isAdmin?: boolean }).isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(merged)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(merged, '__proto__')).toBe(true);
    expect(({} as { isAdmin?: boolean }).isAdmin).toBeUndefined();

    const clone = deepClone(source);
    expect((clone as { isAdmin?: boolean }).isAdmin).toBeUndefined();
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype);
  });

  it('clones cycles, RegExp, class instances and sparse arrays', () => {
    class Point {
      constructor(public x: number) {}
    }
    const sparse: number[] = new Array<number>(3);
    sparse[0] = 1;
    sparse[2] = 3;
    const obj: Record<string, unknown> = { re: /ab+c/gi, p: new Point(2), sparse };
    obj.self = obj;
    const clone = deepClone(obj);
    expect(clone.self).toBe(clone);
    expect(clone.re).toBeInstanceOf(RegExp);
    expect((clone.re as RegExp).flags).toBe('gi');
    expect(clone.p).toBeInstanceOf(Point);
    expect(1 in (clone.sparse as unknown[])).toBe(false);
  });
});

describe('HTML entity handling', () => {
  it('unescapeHtml decodes in one pass', () => {
    expect(unescapeHtml(escapeHtml('&lt;b&gt;'))).toBe('&lt;b&gt;');
    expect(unescapeHtml('&amp;lt;')).toBe('&lt;');
  });

  it('decodeHtmlEntities decodes in one pass and supports astral code points', () => {
    expect(decodeHtmlEntities('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;');
    expect(decodeHtmlEntities('&#128512; &#x1F600;')).toBe('😀 😀');
    expect(decodeHtmlEntities('&#xD800; &#99999999; &unknown;')).toBe('&#xD800; &#99999999; &unknown;');
  });
});

describe('HTML plugins keep line structure', () => {
  it('stripHtmlTags keeps line breaks so only the changed line differs', () => {
    expect(stripHtmlTags('<ul>\n  <li>one</li>\n  <li>two</li>\n</ul>')).toBe('one\ntwo');
  });

  it('htmlDomPlugin puts block elements on their own lines', () => {
    const engine = new DiffEngine().use(htmlDomPlugin());
    const result = engine.diff('<ul><li>one</li><li>two</li></ul>', '<ul><li>one</li><li>TWO</li></ul>');
    const changed = result.hunks.flatMap((h) => h.changes).filter((c) => c.type !== 'normal');
    expect(changed.map((c) => c.content)).toEqual(['<li>two</li>', '<li>TWO</li>']);
  });

  it('serializeHTML escapes attribute values', () => {
    const html = serializeHTML(parseHTML(`<a title='x" onmouseover="alert(1)'>hi</a>`));
    expect(html).toBe('<a title="x&quot; onmouseover=&quot;alert(1)">hi</a>');
  });

  it('parsing and tag stripping stay fast on pathological input', () => {
    const start = performance.now();
    parseHTML('<div>' + '<b>x</b>'.repeat(20000) + '</div>');
    stripHtmlTags('<'.repeat(50000));
    containsHtml('<a'.repeat(30000));
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe('themes', () => {
  it('createTheme extends any preset and never shares objects with it', () => {
    const theme = createTheme({ name: 'mine', extends: 'github-light' });
    expect(theme.type).toBe('light');
    expect(theme.colors.background).toBe(githubLight.colors.background);
    theme.colors.background = '#ff0000';
    theme.colors.syntax.keyword = '#ff0000';
    theme.fonts.size = '99px';
    expect(githubLight.colors.background).not.toBe('#ff0000');
    expect(githubLight.colors.syntax.keyword).not.toBe('#ff0000');
    expect(githubLight.fonts.size).not.toBe('99px');
    expect(createTheme({ name: 'x' }).colors).not.toBe(githubDark.colors);
  });

  it('getTheme ignores Object.prototype keys', () => {
    expect(getTheme('__proto__')).toBeUndefined();
    expect(getTheme('constructor')).toBeUndefined();
  });

  it('generated CSS cannot be broken out of by theme values', () => {
    const theme = createTheme({
      name: 'a{}</style><script>',
      colors: { background: 'red;}</style><img src=x onerror=alert(1)>' },
    });
    const css = generateStylesheet(theme);
    expect(css).not.toContain('<');
    expect(css).toContain('.diffkit-theme-a----style--script- {');
    expect(cssVarsToString({ '--x': 'red;}<' })).toBe('--x: red');
  });

  it('HTMLRenderer applies the selected theme', () => {
    const result = createDiff('a\n', 'b\n');
    const dark = new HTMLRenderer({ theme: 'github-dark' }).render(result);
    const light = new HTMLRenderer({ theme: 'github-light' }).render(result);
    expect(dark).not.toBe(light);
    expect(light).toContain('data-theme="github-light"');
    expect(light).toContain(`--diffkit-bg: ${githubLight.colors.background}`);
  });
});

describe('syntax languages', () => {
  it('lookups ignore Object.prototype keys', () => {
    expect(isLanguageSupported('__proto__')).toBe(false);
    expect(isLanguageSupported('constructor')).toBe(false);
    expect(Array.isArray(getTokenizer('__proto__')('a b'))).toBe(true);
    expect(detectLanguage('file.constructor')).toBeUndefined();
  });

  it('keeps per-pattern regex flags (case-insensitive SQL keywords)', () => {
    const tokens = getTokenizer('sql')('select id from t');
    const keywords = tokens.filter((t) => t.type === 'keyword').map((t) => t.value);
    expect(keywords).toEqual(['select', 'from']);
  });
});

describe('semantic JSON diff ignorePaths', () => {
  it('treats glob patterns literally except for * and ?', () => {
    const changes = diffJson({ users: [{ age: 1 }], aXb: 1 }, { users: [{ age: 2 }], aXb: 2 }, {
      ignorePaths: ['users[0].age', 'a.b', 'a('],
      detectMoves: false,
    });
    expect(changes.changes.map((c) => c.path)).toEqual(['aXb']);
  });
});

describe('React components', () => {
  it('DiffView without a theme prop uses the ThemeProvider theme', () => {
    const html = renderToStaticMarkup(
      createElement(ThemeProvider, { theme: 'github-light', children: createElement(DiffView, { old: 'a\n', new: 'b\n' }) })
    );
    const backgrounds = [...html.matchAll(/--diffkit-bg:([^;"]+)/g)].map((m) => m[1]!.trim());
    expect(backgrounds.length).toBeGreaterThan(1);
    expect(new Set(backgrounds)).toEqual(new Set([githubLight.colors.background]));
  });
});

describe('syntaxPlugin', () => {
  it('uses the configured language without being registered on an engine', async () => {
    const { syntaxPlugin } = await import('../../src/plugins/syntax/index.js');
    const tokens = syntaxPlugin({ language: 'typescript' }).tokenize!('const a = 1;');
    expect(tokens[0]).toMatchObject({ value: 'const', type: 'keyword' });
  });
});
