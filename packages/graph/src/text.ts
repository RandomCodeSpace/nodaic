import { measureText } from './mermaid/measure.ts';
import type { GraphItem, GraphSize } from './types.ts';

/** The normal size of a node, from the design. */
export const nodeSize: GraphSize = { width: 142, height: 56 };

/** The size of the letters in a node, and the height of a line. They are also in the CSS. */
const letter = 13;
export const lineHeight = 15;
/** The dot, the icon and the space at the sides of a name. */
const beside = 44;
/** A name gets more lines before it gets wider than this. */
const widest = 196;
/** The difference between two widths. The widest name fits in three steps. */
const step = 34;

/**
 * The space for a text. The fonts of the looks have only Latin letters. For all other letters the system selects
 * a font, and it can be wider. Some fonts for China and Japan also round each sign up to a full pixel.
 */
export function textWidth(text: string, size: number, bold = false): number {
  let more = 0;
  for (const sign of text) if (sign >= '\u0250') more += sign < '\u1100' ? 0.12 : 0.07;
  return measureText(text, size, bold) + more * size;
}

/** The lines of a text. It breaks between words, and in a word only if the word alone has no space. */
export function wrap(text: string, width: number, size: number, bold = false): string[] {
  const lines: string[] = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (const word of part.trim().split(/\s+/)) {
      const next = line === '' ? word : `${line} ${word}`;
      if (textWidth(next, size, bold) <= width) {
        line = next;
        continue;
      }
      if (line !== '') lines.push(line);
      line = '';
      for (const sign of word) {
        if (line !== '' && textWidth(line + sign, size, bold) > width) {
          lines.push(line);
          line = '';
        }
        line += sign;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** A step in a text to read, for example in an answer. It is as large as its name, without the space for a dot. */
const reading = {
  /** The space at both sides of a name in a card. */
  sides: 28,
  /** The space for the sign of its kind, and between it and the name. */
  sign: 22,
  /** A station with its name beside it. */
  station: 36,
} as const;
/** These forms are the form of the card, so they need no sign. */
export const isRound = (kind: GraphItem['kind']): boolean =>
  kind === 'terminal' || kind === 'circle' || kind === 'double-circle';

const besideName = (kind: GraphItem['kind'], down: boolean): number =>
  Math.max(reading.sides + (kind && !isRound(kind) ? reading.sign : 0), down ? reading.station : 0);

/**
 * The size of a step in a text to read. A station of a graph to the side has its name above it, so it is higher.
 * `isTight`: for a narrow place, a name gets its second line earlier.
 */
export function readingSize(
  { label, kind }: Pick<GraphItem, 'label' | 'kind'>,
  down: boolean,
  isTight = false,
): GraphSize {
  const full = Math.max(...label.split('\n').map((line) => textWidth(line, letter, true)));
  const [oneLine, least] = isTight ? [100, 80] : [160, 120];
  const limit = full <= oneLine ? full : Math.min(widest, Math.max(least, full / 2 + 24));
  const lines = wrap(label, Math.ceil(limit), letter, true);
  const text = Math.max(...lines.map((line) => textWidth(line, letter, true)), 0);
  return {
    // Even numbers, so that the middle is on a full pixel.
    width: Math.max(56, Math.ceil((text + 1 + besideName(kind, down)) / 2) * 2),
    height: down ? 25 + lineHeight * lines.length : 26 + 2 * lineHeight * lines.length,
  };
}

/** The lines of a name in a step for reading. Its size is from `readingSize`. */
export const readingLines = (
  label: string,
  kind: GraphItem['kind'],
  down: boolean,
  width: number,
): string[] => wrap(label, width - besideName(kind, down), letter, true);

/** The space above and below the card of a step for reading, in a graph to the side. */
export function cardInset({ label, detail, kind, size = nodeSize }: GraphItem): number {
  const lines = readingLines(label, kind, false, size.width).length + (detail === undefined ? 0 : 1);
  return Math.max(0, (size.height - 25 - lineHeight * lines) / 2);
}

/** The lines of a name in a node of this size. A name that is too long loses its end. */
export function nameLines(label: string, detail: boolean, { width, height }: GraphSize = nodeSize): string[] {
  const lines = wrap(label, width - beside, letter, true);
  const space = Math.max(1, Math.floor((height - (detail ? lineHeight : 0) - 6) / lineHeight));
  // The CSS cuts the last line.
  return lines.length > space ? [...lines.slice(0, space - 1), lines.slice(space - 1).join(' ')] : lines;
}

/** The size that shows the complete name, as a card and as a station with the name above it. */
export function sizeOf({ label, detail, size }: Pick<GraphItem, 'label' | 'detail' | 'size'>): GraphSize {
  if (size) return size;
  const full = Math.max(...label.split('\n').map((line) => textWidth(line, letter, true)));
  // Two short lines are easier to read than one long line.
  const limit = full <= 150 ? full : Math.min(widest, Math.max(110, full / 2 + 24));
  const lines = wrap(label, Math.ceil(limit), letter, true);
  const text = Math.max(...lines.map((line) => textWidth(line, letter, true)), 0);
  const below = detail === undefined ? 0 : textWidth(detail, 11.5);
  const needed = Math.max(text, Math.min(below, widest)) + beside + 1;
  return {
    // Only a few widths, so that the nodes below each other look like a column.
    width: nodeSize.width + Math.max(0, Math.ceil((needed - nodeSize.width) / step)) * step,
    // A station is in the middle of the box. The space between two rows has room for one more line.
    height: Math.max(nodeSize.height, 26 + 2 * lineHeight * (lines.length - 1)),
  };
}

/** The size of the text of a connection. */
export const labelLetter = 11.5;

export function labelLines(label: string): string[] {
  return wrap(label, 150, labelLetter);
}

/** The space that a layout keeps for the text of a connection. */
export function labelSize(label: string): GraphSize {
  const lines = labelLines(label);
  return {
    width: Math.ceil(Math.max(...lines.map((line) => textWidth(line, labelLetter)))) + 16,
    height: lines.length * lineHeight + 5,
  };
}
