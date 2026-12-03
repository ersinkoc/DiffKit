/**
 * Language-agnostic tokenizer for syntax highlighting
 */

import type { Token } from '../types.js';

/**
 * Token pattern definition
 */
export interface TokenPattern {
  type: string;
  pattern: RegExp;
}

/**
 * Lines longer than this are not highlighted: they become one plain token. The
 * token patterns can take time quadratic in the length of a line, so a single
 * very long (e.g. minified or hostile) line could block for seconds. Editors cap
 * tokenization the same way (VS Code's `editor.maxTokenizationLineLength`).
 */
export const MAX_HIGHLIGHT_LINE_LENGTH = 10_000;

/**
 * Create a tokenizer for a set of patterns
 */
export function createTokenizer(patterns: TokenPattern[]): (content: string) => Token[] {
  // Flags other than g/m (e.g. "i" for case-insensitive SQL keywords) cannot
  // be expressed in one combined regex, so such pattern sets are matched one
  // pattern at a time with sticky regexes (same "first alternative wins at the
  // earliest position" semantics).
  const needsPerPatternFlags = patterns.some((p) => /[^gmy]/.test(p.pattern.flags));
  if (needsPerPatternFlags) {
    return createStickyTokenizer(patterns);
  }

  // Combine all patterns into a single regex with named groups
  const combinedPattern = patterns.map((p, i) => `(?<g${i}>${p.pattern.source})`).join('|');

  const regex = new RegExp(combinedPattern, 'gm');

  return (content: string): Token[] => {
    const tokens: Token[] = [];
    const lines = content.split('\n');

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum]!;
      if (line.length > MAX_HIGHLIGHT_LINE_LENGTH) {
        pushLineEnd(tokens, line, lineNum, 0, lines.length);
        continue;
      }
      let lastIndex = 0;
      let match: RegExpExecArray | null;

      // Reset regex state
      regex.lastIndex = 0;

      while ((match = regex.exec(line)) !== null) {
        if (match[0].length === 0) {
          // Never loop on an empty match
          regex.lastIndex++;
          continue;
        }

        // Add plain text before match
        if (match.index > lastIndex) {
          tokens.push({
            value: line.slice(lastIndex, match.index),
            line: lineNum + 1,
            column: lastIndex + 1,
            type: 'plain',
          });
        }

        // Find which group matched
        let matchedType = 'plain';
        if (match.groups) {
          for (let i = 0; i < patterns.length; i++) {
            if (match.groups[`g${i}`] !== undefined) {
              matchedType = patterns[i]!.type;
              break;
            }
          }
        }

        tokens.push({
          value: match[0],
          line: lineNum + 1,
          column: match.index + 1,
          type: matchedType,
        });

        lastIndex = match.index + match[0].length;
      }

      pushLineEnd(tokens, line, lineNum, lastIndex, lines.length);
    }

    return tokens;
  };
}

function pushLineEnd(
  tokens: Token[],
  line: string,
  lineNum: number,
  lastIndex: number,
  lineCount: number
): void {
  // Add remaining text
  if (lastIndex < line.length) {
    tokens.push({
      value: line.slice(lastIndex),
      line: lineNum + 1,
      column: lastIndex + 1,
      type: 'plain',
    });
  }

  // Add newline token (except for last line)
  if (lineNum < lineCount - 1) {
    tokens.push({
      value: '\n',
      line: lineNum + 1,
      column: line.length + 1,
      type: 'newline',
    });
  }
}

function createStickyTokenizer(patterns: TokenPattern[]): (content: string) => Token[] {
  const sticky = patterns.map((p) => ({
    type: p.type,
    regex: new RegExp(p.pattern.source, p.pattern.flags.replace(/[gy]/g, '') + 'y'),
  }));

  return (content: string): Token[] => {
    const tokens: Token[] = [];
    const lines = content.split('\n');

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum]!;
      if (line.length > MAX_HIGHLIGHT_LINE_LENGTH) {
        pushLineEnd(tokens, line, lineNum, 0, lines.length);
        continue;
      }
      let lastIndex = 0;
      let pos = 0;

      while (pos < line.length) {
        let matched: { type: string; value: string } | null = null;
        for (const { type, regex } of sticky) {
          regex.lastIndex = pos;
          const match = regex.exec(line);
          if (match && match[0].length > 0) {
            matched = { type, value: match[0] };
            break;
          }
        }

        if (!matched) {
          pos++;
          continue;
        }

        if (pos > lastIndex) {
          tokens.push({
            value: line.slice(lastIndex, pos),
            line: lineNum + 1,
            column: lastIndex + 1,
            type: 'plain',
          });
        }
        tokens.push({
          value: matched.value,
          line: lineNum + 1,
          column: pos + 1,
          type: matched.type,
        });
        pos += matched.value.length;
        lastIndex = pos;
      }

      pushLineEnd(tokens, line, lineNum, lastIndex, lines.length);
    }

    return tokens;
  };
}

/**
 * Simple tokenizer that splits by whitespace
 */
export function simpleTokenize(content: string): Token[] {
  const tokens: Token[] = [];
  const lines = content.split('\n');

  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const line = lines[lineNum]!;
    let column = 1;

    // Split by word boundaries
    const parts = line.split(/(\s+)/);

    for (const part of parts) {
      if (part.length > 0) {
        tokens.push({
          value: part,
          line: lineNum + 1,
          column,
          type: /^\s+$/.test(part) ? 'whitespace' : 'text',
        });
        column += part.length;
      }
    }

    // Add newline
    if (lineNum < lines.length - 1) {
      tokens.push({
        value: '\n',
        line: lineNum + 1,
        column,
        type: 'newline',
      });
    }
  }

  return tokens;
}

/**
 * Merge adjacent tokens of the same type
 */
export function mergeTokens(tokens: Token[]): Token[] {
  if (tokens.length === 0) return [];

  const merged: Token[] = [];
  let current = { ...tokens[0]! };

  for (let i = 1; i < tokens.length; i++) {
    const token = tokens[i]!;

    if (token.type === current.type && token.line === current.line) {
      current.value += token.value;
    } else {
      merged.push(current);
      current = { ...token };
    }
  }

  merged.push(current);
  return merged;
}

/**
 * Get tokens for a specific line
 */
export function getLineTokens(tokens: Token[], lineNumber: number): Token[] {
  return tokens.filter((t) => t.line === lineNumber && t.type !== 'newline');
}
