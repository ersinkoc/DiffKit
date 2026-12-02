/**
 * HTML text diff plugin
 * Simple text-based HTML diffing with optional tag stripping
 */

import type { DiffPlugin, HTMLTextPluginOptions } from '../types.js';

export {};

/**
 * HTML entities map
 */
const htmlEntities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&copy;': '©',
  '&reg;': '®',
  '&trade;': '™',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
  '&lsquo;': '\u2018',
  '&rsquo;': '\u2019',
  '&ldquo;': '\u201C',
  '&rdquo;': '\u201D',
  '&bull;': '•',
  '&middot;': '·',
  '&deg;': '°',
  '&plusmn;': '±',
  '&times;': '×',
  '&divide;': '÷',
  '&frac12;': '½',
  '&frac14;': '¼',
  '&frac34;': '¾',
};

/**
 * Create HTML text plugin
 */
export function htmlTextPlugin(options: HTMLTextPluginOptions = {}): DiffPlugin {
  const { stripTags = false, decodeEntities = true } = options;

  return {
    name: 'html-text',
    version: '1.0.0',

    onBeforeDiff(content: string): string {
      let result = content;

      if (stripTags) {
        result = stripHtmlTags(result);
      }

      if (decodeEntities) {
        result = decodeHtmlEntities(result);
      }

      return result;
    },
  };
}

/**
 * Strip HTML tags from content
 */
export function stripHtmlTags(html: string): string {
  // Remove script and style content
  let result = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  result = result.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

  // Remove comments
  result = result.replace(/<!--[\s\S]*?-->/g, '');

  // Remove all tags ("[^<>]" keeps this linear on input with many "<")
  result = result.replace(/<[^<>]+>/g, '');

  // Normalize whitespace but keep line breaks, so the line-based diff still
  // sees separate lines instead of one huge line
  result = result
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return result;
}

/**
 * Decode HTML entities
 */
export function decodeHtmlEntities(html: string): string {
  // Single pass: "&amp;lt;" decodes to "&lt;", not "<"
  return html.replace(/&(#\d+|#x[a-fA-F0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, body: string) => {
    if (body[0] === '#') {
      const code =
        body[1] === 'x' || body[1] === 'X'
          ? parseInt(body.slice(2), 16)
          : parseInt(body.slice(1), 10);
      // Valid Unicode scalar values only (no lone surrogates, no out-of-range)
      if (
        Number.isFinite(code) &&
        code >= 0 &&
        code <= 0x10ffff &&
        (code < 0xd800 || code > 0xdfff)
      ) {
        return String.fromCodePoint(code);
      }
      return match;
    }
    const named = `&${body};`;
    return Object.prototype.hasOwnProperty.call(htmlEntities, named) ? htmlEntities[named]! : match;
  });
}

/**
 * Encode special characters as HTML entities
 */
export function encodeHtmlEntities(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Extract text content from HTML
 */
export function extractTextContent(html: string): string {
  const stripped = stripHtmlTags(html);
  return decodeHtmlEntities(stripped);
}

/**
 * Check if string contains HTML
 */
export function containsHtml(text: string): boolean {
  return /<[a-zA-Z][^<>]*>/.test(text);
}

/**
 * Get visible text from HTML preserving some structure
 */
export function getVisibleText(html: string): string {
  let result = html;

  // Add line breaks for block elements
  result = result.replace(/<\/(p|div|h[1-6]|li|tr|br)[^>]*>/gi, '\n');
  result = result.replace(/<br\s*\/?>/gi, '\n');

  // Add spaces for inline elements
  result = result.replace(/<\/(span|a|em|strong|b|i)[^>]*>/gi, ' ');

  // Strip remaining tags
  result = stripHtmlTags(result);

  // Decode entities
  result = decodeHtmlEntities(result);

  // Clean up whitespace
  result = result.replace(/[ \t]+/g, ' ');
  result = result.replace(/\n\s*\n/g, '\n\n');
  result = result.trim();

  return result;
}

export default htmlTextPlugin;
