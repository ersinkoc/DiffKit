/**
 * String escaping utilities
 */

/**
 * Escape HTML special characters
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Unescape HTML entities
 */
export function unescapeHtml(str: string): string {
  // Single pass, so "&amp;lt;" becomes "&lt;" (not "<")
  return str.replace(/&(amp|lt|gt|quot|#039|#x27|#x2F);/gi, (match, name: string) => {
    switch (name.toLowerCase()) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case '#039':
      case '#x27':
        return "'";
      case '#x2f':
        return '/';
      default:
        return match;
    }
  });
}

/**
 * Escape special characters for use in regular expressions
 */
export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Escape string for use in JSON
 */
export function escapeJson(str: string): string {
  return JSON.stringify(str).slice(1, -1);
}

/**
 * Escape string for use in CSS content
 */
export function escapeCss(str: string): string {
  return str.replace(/[\\"']/g, '\\$&');
}

/**
 * Escape string for shell command
 */
export function escapeShell(str: string): string {
  return `'${str.replace(/'/g, "'\\''")}'`;
}

/**
 * Convert special characters to their escaped form for display
 */
export function escapeForDisplay(str: string): string {
  return str
    .replace(/\t/g, '→')
    .replace(/\r/g, '↵')
    .replace(/\n/g, '↲')
    .replace(/ /g, '·');
}

/**
 * Strip ANSI escape codes from a string
 */
export function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\u001B\[[0-9;]*m/g, '');
}
