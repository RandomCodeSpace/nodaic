import { isUnsureLine } from './markdown-runs.ts';
import type { Structure } from './markdown-structure.ts';

// The last block of a text that grows. Without this, `**bold` shows its stars until the next stars come, and then all words
// after it move. So what is not decided yet waits, and what is open gets its end.

export interface ReadyText {
  /** For the parser. Empty if there is nothing to show yet. */
  text: string;
  /** The place in this text where the known text ends. A name or an address that touches it can still grow. */
  end: number;
}

/** Only signs: the start of a list, of a line, of a title under it, of a task, of a note. Or a number that can start a list. */
const onlySigns =
  /^(?:>[ \t>]*\[![a-z]*|[ \t>]*(?:[-+*=_#`~:|$\\ \t]+|(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)?(?:\d{1,9}[.)]?|\[[ xX]?\]?|!\[?))?)[ \t]*$/i;
/** A longer line is not the start of something. */
const longest = 200;
const opensFence = /^[ \t>]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)*(?:`{3,}[^`]*|~{3,}.*|(?:\${2,}|\\\[)[ \t]*)$/;
const endsFence = /^[ \t>]*(?:`+|~+|\$+|\\\]?)$/;
const address = /^[ \t>]*\[(?!\^)[^\]]+\]:/;
/** A line that does not go on with the text above it. */
const startsText = /^[ \t]*(?:>|#{1,6}[ \t]|(?:[-+*]|\d{1,9}[.)])[ \t]|\||\[\^[^\]]+\]:)/;
const isWord = (letter: string | undefined): boolean => letter !== undefined && /[A-Za-z\d]/.test(letter);
const isSpace = (letter: string | undefined): boolean => letter === undefined || /\s/.test(letter);

const withoutLastLine = (text: string): string => text.slice(0, Math.max(0, text.lastIndexOf('\n')));
const lastLine = (text: string): string => text.slice(text.lastIndexOf('\n') + 1);

/** Where the paragraph, the item or the title starts that the end of the text is in. */
function lastTextIn(text: string): number {
  let start = text.lastIndexOf('\n') + 1;
  for (let end = text.length; ;) {
    const line = text.slice(start, end);
    if (start === 0 || startsText.test(line)) return start;
    const before = text.lastIndexOf('\n', start - 2) + 1;
    if (/^[ \t>]*$/.test(text.slice(before, start - 1))) return start;
    end = start - 1;
    start = before;
  }
}

interface Open {
  sign: string;
  count: number;
  at: number;
}

/** The same number of signs again, for the end of code or of a formula. */
function sameRun(text: string, sign: string, count: number, from: number): number {
  for (let at = text.indexOf(sign, from); at !== -1; at = text.indexOf(sign, at)) {
    const start = at;
    while (text[at] === sign) at += 1;
    if (at - start === count) return start;
  }
  return -1;
}

/** Where the address of a link ends, after its `(`. A title in quotes can have a bracket. */
function endOfAddress(text: string, from: number): number {
  let depth = 0;
  let quote = '';
  for (let at = from; at < text.length; at += 1) {
    const letter = text[at] ?? '';
    if (letter === '\\') at += 1;
    else if (quote) quote = letter === quote ? '' : quote;
    else if (letter === '"' && isSpace(text[at - 1])) quote = letter;
    else if (letter === '(') depth += 1;
    else if (letter === ')' && depth === 0) return at;
    else if (letter === ')') depth -= 1;
  }
  return -1;
}

/** Gives each open sign of the last text its end. */
function closeSigns(source: string, from: number): ReadyText {
  let text = source.trimEnd();
  const open: Open[] = [];
  const brackets: { at: number; image: boolean }[] = [];
  let ending = '';
  const cutAt = (at: number): void => {
    text = text.slice(0, at);
  };

  for (let at = from; at < text.length;) {
    const letter = text[at] ?? '';
    const next = text[at + 1];
    if (letter === '\\') {
      const end = next === '(' ? '\\)' : next === '[' ? '\\]' : '';
      const close = end ? text.indexOf(end, at + 2) : at;
      if (next === undefined || close === -1) cutAt(at);
      at = close + 2;
      if (close === -1) break;
    } else if (letter === '`' || (letter === '$' && next === '$')) {
      let end = at;
      while (text[end] === letter) end += 1;
      const close = sameRun(text, letter, end - at, end);
      if (close === -1) {
        const code = withoutSigns(text.slice(end), '`');
        const isCode = letter === '`' && code.trim() !== '';
        if (isCode) {
          ending = letter.repeat(end - at);
          text = text.slice(0, end) + code;
        } else cutAt(at);
        break;
      }
      at = close + end - at;
    } else if (letter === '*' || letter === '_' || letter === '~') {
      let end = at;
      while (text[end] === letter) end += 1;
      let count = end - at;
      const before = text[at - 1];
      const after = text[end];
      const isInWord = isWord(before) && isWord(after);
      if (!isSpace(before) && !(letter === '_' && isInWord))
        for (let index = open.length - 1; index >= 0 && count > 0; index -= 1) {
          const one = open[index];
          if (one?.sign !== letter) continue;
          // `**bold*` waits for its second star.
          if (after === undefined && count < one.count) break;
          const taken = Math.min(count, one.count);
          one.count -= taken;
          count -= taken;
          open.length = one.count === 0 ? index : index + 1;
        }
      if (count > 0 && after === undefined) {
        cutAt(end - count);
        break;
      }
      // One wave is also "about". A star between two letters is often a product.
      if (count > 0 && !isSpace(after) && !isWord(before) && !(letter === '~' && count === 1))
        open.push({ sign: letter, count, at: end - count });
      at = end;
    } else if (letter === '[') {
      brackets.push({ at: text[at - 1] === '!' ? at - 1 : at, image: text[at - 1] === '!' });
      at += 1;
    } else if (letter === ']') {
      const bracket = brackets.pop();
      const isAddress = next === '(';
      // Without a start, it is no link. A search for its end each time would be slow in a long row of them.
      const close = isAddress && bracket ? endOfAddress(text, at + 2) : at;
      if (bracket && (close === -1 || (next === undefined && text[bracket.at + 1] !== '^'))) {
        const words = text.slice(bracket.at + 1, at);
        text = text.slice(0, bracket.at) + (bracket.image ? '' : words);
        break;
      }
      at = Math.max(at, close) + 1;
    } else if (letter === '<') {
      const rest = text.slice(at);
      const comment = rest.startsWith('<!--') ? text.indexOf('-->', at) : at;
      if (comment === -1 || /^<(?:!-?|\/?[a-z][^\s<>]*)?$/i.test(rest)) {
        cutAt(at);
        break;
      }
      at = comment + 1;
    } else at += 1;
  }

  const last = brackets.at(-1);
  if (last && last.at < text.length) {
    if (last.image) cutAt(last.at);
    // Without it, a list as `items[0` would lose its bracket.
    else if (!isWord(text[last.at - 1])) text = text.slice(0, last.at) + text.slice(last.at + 1);
  }
  text = text.trimEnd();
  // After a space, the last name is complete.
  const end =
    text.length + (/\s$/.test(source) && source.startsWith(text) && source.trimEnd() === text ? 1 : 0);
  for (const { sign, count, at } of open.toReversed()) {
    // A sign without a word after it
    if (at + count >= text.length && ending === '') text = text.slice(0, at).trimEnd();
    else ending += sign.repeat(count);
  }
  return { text: text + ending, end };
}

/** The text without these signs at its end. A regular expression would start again at each sign of a long row. */
function withoutSigns(text: string, sign: string): string {
  let end = text.length;
  while (text[end - 1] === sign) end -= 1;
  return text.slice(0, end);
}

/** The last block of a text that grows, as the page shows it now. */
export function closeEnd(source: string, { leaf, kind, isEnd }: Structure): ReadyText {
  let text = source;
  const lastOne = lastLine(text);
  if (leaf === 'fence') {
    // The first line gives the language, and the last one can be the start of its end.
    if (opensFence.test(lastOne)) text = withoutLastLine(text);
    else if (endsFence.test(lastOne)) text = `${withoutLastLine(text)}\n`;
    return { text, end: text.length };
  }
  if (leaf === 'table') {
    // All rows are complete.
    if (lastOne !== '') text = `${withoutLastLine(text)}\n`;
    return { text, end: text.length + 1 };
  }
  if (leaf === 'html' || leaf === 'code') return { text, end: text.length };
  if (isEnd || (leaf === 'none' && lastOne === '')) return { text, end: text.length + 1 };
  const line = lastOne.trimStart();
  if (line !== '' && ((line.length < longest && onlySigns.test(line)) || address.test(line)))
    text = withoutLastLine(text);
  else if (kind === 'text' && isUnsureLine(text)) text = withoutLastLine(text);
  if (kind === 'text' && /^ {0,3}\|/.test(text)) {
    // The head of a table, and then the line below it
    const [, second, third] = source.split('\n', 3);
    if (third === undefined && /^[ \t|:-]*$/.test(second ?? '')) return { text: '', end: 0 };
  }
  return closeSigns(text, lastTextIn(text));
}
