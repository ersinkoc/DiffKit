/**
 * HTMLRendererOptions.theme was typed `string`, so passing a Theme object to
 * `new HTMLRenderer({ theme })` or `result.toHTML({ theme })` failed to
 * compile even though the README documents `string | Theme` and the renderer
 * handles both at runtime.
 */
import { describe, it, expect, expectTypeOf } from 'vitest';
import { HTMLRenderer, createDiff, getTheme, createTheme } from '../../src/index.js';
import type { HTMLRendererOptions, Theme } from '../../src/index.js';

describe('HTMLRendererOptions.theme accepts a Theme object', () => {
  const result = createDiff('a\n', 'b\n');

  it('types the option as Theme | string', () => {
    expectTypeOf<HTMLRendererOptions['theme']>().toEqualTypeOf<Theme | string | undefined>();
  });

  it('renders with a Theme object passed to the constructor', () => {
    const light = getTheme('github-light')!;
    expect(new HTMLRenderer({ theme: light }).render(result)).toContain(light.colors.background);
  });

  it('renders with a custom Theme passed to toHTML()', () => {
    const custom = createTheme({ name: 'custom-bg', colors: { background: '#123456' } });
    expect(result.toHTML({ theme: custom })).toContain('#123456');
  });

  it('still accepts a theme name (control)', () => {
    const dark = getTheme('github-dark')!;
    expect(new HTMLRenderer({ theme: 'github-dark' }).render(result)).toContain(
      dark.colors.background
    );
  });
});
