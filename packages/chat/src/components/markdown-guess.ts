import type { TextBlock } from './text-format.ts';
import type { MarkdownBlock } from './markdown-cut.ts';
import { looksLikeRows } from './markdown-forms.ts';

// Heights in pixels for a `compact` and `large` text, the one of an answer. A test compares them with a browser.
const line = 25;
const space = 10;
/** The middle width of a letter */
const letter = 7.2;
const codeLine = 21;
const codeLetter = 8.1;
/** A block of code with more lines than this scrolls. */
const mostCode = 384;
const mostTable = 510;
const row = 37;

/** The lines of a text that wraps. Signs such as `**` and addresses need no room. */
function linesOf(text: string, width: number): number {
  const perLine = Math.max(8, Math.floor(width / letter));
  const words = text.replaceAll(/\]\([^()\s]*\)|[*_`[\]]/g, '');
  return Math.max(1, Math.ceil(words.length / perLine));
}

function codeHeight(lines: readonly string[], width: number): number {
  const perLine = Math.max(8, Math.floor((width - 28) / codeLetter));
  const count = lines.reduce((sum, one) => sum + Math.max(1, Math.ceil(one.length / perLine)), 0);
  return Math.min(mostCode, count * codeLine) + 20;
}

/** The height of a block without a layout, with the space after it. */
export function guess(given: TextBlock, width: number): number {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
  const { source, kind, notes, parts, form } = given as MarkdownBlock;
  if (kind === 'notes')
    return (notes ?? []).reduce(
      (sum, { block }) => sum + linesOf(block.source, width - 24) * line + 3,
      space,
    );
  if (kind === 'index')
    return (
      (source === '' ? 0 : linesOf(source, width - 32) * 19 + 4) + (parts?.length ?? 0) * 32 + 30 + space
    );
  const lines = source.split('\n');
  switch (kind) {
    case 'heading':
      return linesOf(source, width) * 19 + 20;
    case 'rule':
      return space + 1;
    case 'code':
      return codeHeight(lines, width) + space;
    case 'fence': {
      const code = lines.slice(1, /^ {0,3}(?:`{3,}|~{3,})\s*$/.test(lines.at(-1) ?? '') ? -1 : undefined);
      // With a language, there is a line for its name.
      return codeHeight(code, width) + (/^\W*(?!math\b)\w/i.test(lines[0] ?? '') ? 33 : 0) + space;
    }
    case 'table': {
      const all = lines.filter((one) => one.trim() !== '').length - 1;
      return Math.min(mostTable, all * row) + space;
    }
    case 'list':
    case 'quote':
    case 'note': {
      const texts = lines.filter((one) => one.trim() !== '');
      const height = texts.reduce((sum, one) => sum + linesOf(one, width - 24) * line, 0);
      if (kind !== 'list') return height + space;
      return height + (looksLikeRows(source) ? texts.length * 13 : (texts.length - 1) * 3) + space;
    }
    default:
      // The name stands above the text, and a line is below it.
      if (form === 'summary') return linesOf(source, width) * line + 28 + space * 2;
      if (form === 'pair') return lines.length * line + (width < 480 ? 28 : 4);
      // A line break in a paragraph is only a space.
      return linesOf(source, width) * line + space;
  }
}
