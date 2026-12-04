/**
 * Simple DOM parser for HTML diffing
 * Zero dependencies - built from scratch
 */

import type { DOMNode } from '../types.js';

/**
 * Parse HTML string into DOM tree
 */
export function parseHTML(html: string): DOMNode[] {
  const nodes: DOMNode[] = [];
  let pos = 0;

  while (pos < html.length) {
    const result = parseNode(html, pos);
    if (result) {
      nodes.push(result.node);
      pos = result.end;
    } else {
      pos++;
    }
  }

  return nodes;
}

/**
 * Parse a single node starting at position
 */
function parseNode(html: string, start: number): { node: DOMNode; end: number } | null {
  // Skip whitespace
  while (start < html.length && /\s/.test(html[start]!)) {
    start++;
  }

  if (start >= html.length) {
    return null;
  }

  // Check for comment
  if (html.slice(start, start + 4) === '<!--') {
    return parseComment(html, start);
  }

  // Check for element
  if (html[start] === '<') {
    // Check for closing tag
    if (html[start + 1] === '/') {
      return null;
    }
    return parseElement(html, start);
  }

  // Text node
  return parseText(html, start);
}

/**
 * Parse comment node
 */
function parseComment(html: string, start: number): { node: DOMNode; end: number } | null {
  const endIndex = html.indexOf('-->', start + 4);
  if (endIndex === -1) {
    return {
      node: {
        type: 'comment',
        content: html.slice(start + 4),
      },
      end: html.length,
    };
  }

  return {
    node: {
      type: 'comment',
      content: html.slice(start + 4, endIndex),
    },
    end: endIndex + 3,
  };
}

/**
 * Parse element node
 */
function parseElement(html: string, start: number): { node: DOMNode; end: number } | null {
  // Find tag name
  let pos = start + 1;
  const tagStart = pos;

  while (pos < html.length && /[a-zA-Z0-9-]/.test(html[pos]!)) {
    pos++;
  }

  const tagName = html.slice(tagStart, pos).toLowerCase();
  if (!tagName) {
    return null;
  }

  // Parse attributes
  const attributes: Record<string, string> = {};

  while (pos < html.length) {
    // Skip whitespace
    while (pos < html.length && /\s/.test(html[pos]!)) {
      pos++;
    }

    // Check for end of opening tag
    if (html[pos] === '>') {
      pos++;
      break;
    }

    // Check for self-closing
    if (html[pos] === '/' && html[pos + 1] === '>') {
      return {
        node: {
          type: 'element',
          tagName,
          attributes,
          children: [],
        },
        end: pos + 2,
      };
    }

    // Parse attribute
    const attrResult = parseAttribute(html, pos);
    if (attrResult) {
      // An own data property: an `__proto__` attribute must not hit the prototype setter.
      Object.defineProperty(attributes, attrResult.name, {
        value: attrResult.value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
      pos = attrResult.end;
    } else {
      pos++;
    }
  }

  // Void elements
  const voidElements = [
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ];

  if (voidElements.includes(tagName)) {
    return {
      node: {
        type: 'element',
        tagName,
        attributes,
        children: [],
      },
      end: pos,
    };
  }

  // Parse children
  const children: DOMNode[] = [];
  const closingTag = `</${tagName}>`;

  while (pos < html.length) {
    // Check for closing tag
    // Compare only the next few characters (slicing the whole remainder for
    // every child made parsing quadratic)
    if (html.slice(pos, pos + closingTag.length).toLowerCase() === closingTag) {
      pos += closingTag.length;
      break;
    }

    const childResult = parseNode(html, pos);
    if (childResult) {
      children.push(childResult.node);
      pos = childResult.end;
    } else {
      // Check if we hit a closing tag
      if (html[pos] === '<' && html[pos + 1] === '/') {
        // Find actual closing tag
        const closeEnd = html.indexOf('>', pos);
        if (closeEnd !== -1) {
          pos = closeEnd + 1;
          break;
        }
      }
      pos++;
    }
  }

  return {
    node: {
      type: 'element',
      tagName,
      attributes,
      children,
    },
    end: pos,
  };
}

/**
 * Parse attribute
 */
function parseAttribute(
  html: string,
  start: number
): { name: string; value: string; end: number } | null {
  let pos = start;

  // Parse attribute name
  const nameStart = pos;
  while (pos < html.length && /[a-zA-Z0-9-_:]/.test(html[pos]!)) {
    pos++;
  }

  const name = html.slice(nameStart, pos).toLowerCase();
  if (!name) {
    return null;
  }

  // Skip whitespace
  while (pos < html.length && /\s/.test(html[pos]!)) {
    pos++;
  }

  // Check for value
  if (html[pos] !== '=') {
    return { name, value: '', end: pos };
  }

  pos++; // Skip =

  // Skip whitespace
  while (pos < html.length && /\s/.test(html[pos]!)) {
    pos++;
  }

  // Parse value
  let value: string;
  const quote = html[pos];

  if (quote === '"' || quote === "'") {
    pos++;
    const valueStart = pos;
    while (pos < html.length && html[pos] !== quote) {
      pos++;
    }
    value = html.slice(valueStart, pos);
    pos++; // Skip closing quote
  } else {
    const valueStart = pos;
    while (pos < html.length && !/[\s>]/.test(html[pos]!)) {
      pos++;
    }
    value = html.slice(valueStart, pos);
  }

  return { name, value, end: pos };
}

/**
 * Parse text node
 */
function parseText(html: string, start: number): { node: DOMNode; end: number } | null {
  let pos = start;

  while (pos < html.length && html[pos] !== '<') {
    pos++;
  }

  const content = html.slice(start, pos);

  // Skip empty text nodes
  if (!content.trim()) {
    return null;
  }

  return {
    node: {
      type: 'text',
      content,
    },
    end: pos,
  };
}

/**
 * Serialize DOM tree back to HTML
 */
export function serializeHTML(nodes: DOMNode[], options: SerializeOptions = {}): string {
  const html = nodes.map((node) => serializeNode(node, options)).join('');
  if (!options.blockLineBreaks) {
    return html;
  }
  return html.replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
}

/**
 * Serialization options
 */
export interface SerializeOptions {
  /**
   * Put block-level elements on their own lines, so a line-based diff of the
   * serialized HTML shows which block changed instead of one huge line.
   */
  blockLineBreaks?: boolean;
}

const BLOCK_ELEMENTS = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'body',
  'dd',
  'details',
  'dialog',
  'div',
  'dl',
  'dt',
  'fieldset',
  'figcaption',
  'figure',
  'footer',
  'form',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'head',
  'header',
  'hr',
  'html',
  'li',
  'link',
  'main',
  'meta',
  'nav',
  'ol',
  'p',
  'pre',
  'section',
  'summary',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'title',
  'tr',
  'ul',
  'script',
  'style',
]);

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Serialize a single node
 */
function serializeNode(node: DOMNode, options: SerializeOptions = {}): string {
  switch (node.type) {
    case 'comment':
      return `<!--${node.content ?? ''}-->`;

    case 'text':
      return node.content ?? '';

    case 'element': {
      const attrs = Object.entries(node.attributes ?? {})
        .map(([name, value]) => (value ? `${name}="${escapeAttribute(value)}"` : name))
        .join(' ');

      const opening = attrs ? `<${node.tagName} ${attrs}>` : `<${node.tagName}>`;

      const voidElements = [
        'area',
        'base',
        'br',
        'col',
        'embed',
        'hr',
        'img',
        'input',
        'link',
        'meta',
        'param',
        'source',
        'track',
        'wbr',
      ];

      const isBlock = options.blockLineBreaks === true && BLOCK_ELEMENTS.has(node.tagName ?? '');

      if (voidElements.includes(node.tagName ?? '')) {
        return isBlock ? `\n${opening}\n` : opening;
      }

      const children = (node.children ?? []).map((child) => serializeNode(child, options)).join('');
      const html = `${opening}${children}</${node.tagName}>`;
      return isBlock ? `\n${html}\n` : html;
    }

    default:
      return '';
  }
}

/**
 * Get text content of a DOM tree
 */
export function getTextContent(nodes: DOMNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text') {
        return node.content ?? '';
      }
      if (node.type === 'element' && node.children) {
        return getTextContent(node.children);
      }
      return '';
    })
    .join('');
}
