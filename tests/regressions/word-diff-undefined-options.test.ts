/**
 * Word-level diff options passed as `undefined` (forwarded unset) keep their
 * defaults instead of replacing them (1.4.2 fell back to a character diff).
 */
import { describe, it, expect } from 'vitest';
import { diffWords, diffLinePair, enhanceChangesWithWordDiff } from '../../src/index.js';

const newSegments = (result: ReturnType<typeof diffWords>): string[] =>
  result.newSegments.map((s) => `${s.type}:${s.text}`);

describe('word diff options passed as undefined', () => {
  const wordLevel = ['equal:the ', 'insert:quack', 'equal: fox'];

  it('diffWords / diffLinePair stay word-level with granularity: undefined', () => {
    expect(
      newSegments(diffWords('the quick fox', 'the quack fox', { granularity: undefined }))
    ).toEqual(wordLevel);
    expect(
      newSegments(diffLinePair('the quick fox', 'the quack fox', { granularity: undefined }))
    ).toEqual(wordLevel);
  });

  it('enhanceChangesWithWordDiff stays word-level with granularity: undefined', () => {
    const [, added] = enhanceChangesWithWordDiff(
      [
        { type: 'delete', content: 'the quick fox' },
        { type: 'add', content: 'the quack fox' },
      ],
      { granularity: undefined, ignoreCase: undefined }
    );
    expect(added!.segments!.map((s) => `${s.type}:${s.text}`)).toEqual(wordLevel);
  });

  it("an explicit granularity: 'char' still gives a character diff", () => {
    expect(
      newSegments(diffWords('the quick fox', 'the quack fox', { granularity: 'char' }))
    ).toEqual(['equal:the qu', 'insert:a', 'equal:ck fox']);
  });
});
