/**
 * Markdown block parser: multi-line blocks, serialization and plain text.
 */

import {
  parseMarkdown,
  serializeMarkdown,
  getPlainText,
} from '../../src/plugins/markdown/index.js';

describe('parseMarkdown multi-line blocks', () => {
  it('keeps a blockquote together across a blank line followed by more quote', () => {
    expect(parseMarkdown('> a\n\n> b\nafter')).toEqual([
      {
        type: 'blockquote',
        content: 'a\n\nb',
        children: [
          { type: 'paragraph', content: 'a' },
          { type: 'paragraph', content: 'b' },
        ],
      },
      { type: 'paragraph', content: 'after' },
    ]);
  });

  it('joins indented continuation lines and blank-separated items into one list', () => {
    expect(parseMarkdown('- one\n  more\n\n- two\n\nend')).toEqual([
      {
        type: 'list',
        content: '',
        ordered: false,
        children: [
          { type: 'listItem', content: 'one\nmore' },
          { type: 'listItem', content: 'two' },
        ],
      },
      { type: 'paragraph', content: 'end' },
    ]);
  });

  it('parses ordered lists', () => {
    const [list] = parseMarkdown('1. a\n2. b');
    expect(list).toMatchObject({ type: 'list', ordered: true });
    expect(list?.children?.map((item) => item.content)).toEqual(['a', 'b']);
  });

  it('reads an HTML block until its tags are balanced', () => {
    expect(parseMarkdown('<div>\n<p>x</p>\n<br/>\n</div>\nafter')).toEqual([
      { type: 'html', content: '<div>\n<p>x</p>\n<br/>\n</div>' },
      { type: 'paragraph', content: 'after' },
    ]);
  });

  it('ends an HTML block after a self-closing tag', () => {
    expect(parseMarkdown('<img src="a"/>\nnext')).toEqual([
      { type: 'html', content: '<img src="a"/>' },
      { type: 'paragraph', content: 'next' },
    ]);
  });

  it('reads a table until the first blank line', () => {
    expect(parseMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\npara')).toEqual([
      { type: 'table', content: '| a | b |\n|---|---|\n| 1 | 2 |' },
      { type: 'paragraph', content: 'para' },
    ]);
  });

  it('ends a paragraph at a blockquote', () => {
    expect(parseMarkdown('para\n> quote').map((block) => block.type)).toEqual([
      'paragraph',
      'blockquote',
    ]);
  });
});

describe('serializeMarkdown and getPlainText', () => {
  const source = [
    '# T',
    'para *x*',
    '```js\nc\n```',
    '> q',
    '- a\n- b',
    '1. x',
    '---',
    '<div>h</div>',
    '| a | b |\n|---|---|',
  ].join('\n\n');

  it('serializes every block type back to markdown', () => {
    expect(serializeMarkdown(parseMarkdown(source))).toBe(source);
  });

  it('serializes stand-alone list items and unknown blocks', () => {
    expect(
      serializeMarkdown([
        { type: 'listItem', content: 'item' },
        { type: 'heading', content: 'no level' },
        { type: 'code', content: 'plain' },
        { type: 'list', content: '' },
        { type: 'custom' as 'paragraph', content: 'raw' },
      ])
    ).toBe('- item\n\n# no level\n\n```\nplain\n```\n\n\n\nraw');
  });

  it('extracts plain text without markup, html or tables', () => {
    expect(getPlainText(parseMarkdown(source))).toBe('T\n\npara x\n\nc\n\nq\n\na\n\nb\n\nx');
  });

  it('falls back to the block content when a quote or list has no children', () => {
    expect(
      getPlainText([
        { type: 'blockquote', content: '**bold** quote' },
        { type: 'list', content: 'ignored' },
        { type: 'listItem', content: '`code` item' },
      ])
    ).toBe('bold quote\n\ncode item');
  });
});
