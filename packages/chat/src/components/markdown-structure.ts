// Finds the lines where a new block starts at the top level. It reads only the containers of a line and the start of its text,
// with the rules of the parser (CommonMark, tables and footnotes of GitHub). A test compares both on random texts.

interface Box {
  kind: 'quote' | 'item' | 'note';
  /** The sign of a list. A different sign starts a new list. */
  mark: string;
  /** The columns before the text of an item. */
  width: number;
  /** An item without a text yet. After an empty line, it gets none. */
  empty: boolean;
  over: boolean;
}

/** What the last line left open. `fence` is also a block of math. */
export type Leaf = 'none' | 'text' | 'table' | 'code' | 'fence' | 'html';

export type BlockKind =
  | 'text'
  | 'heading'
  | 'code'
  | 'fence'
  | 'table'
  | 'list'
  | 'quote'
  | 'html'
  | 'rule'
  | 'note';

/** No answer needs more. A deeper block is an attack, and it is drawn as plain text. */
export const mostBoxes = 50;

const blockNames =
  'address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|' +
  'fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|' +
  'menuitem|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul';
const htmlBlock = new RegExp(`^</?(?:${blockNames})(?:[ >]|/>|$)`, 'i');
/** The other elements only if the tag is alone in its line. */
const htmlTag =
  /^<(?:[a-z][a-z\d-]*(?: +[a-z_:][\w.:-]*(?: *= *(?:[^ "'=<>`]+|'[^']*'|"[^"]*"))?)* *\/?|\/[a-z][a-z\d-]* *)> *$/i;
/** HTML that also takes empty lines, and what ends it. One of the ends is enough, also in capital letters. */
const htmlLong: readonly (readonly [start: RegExp, ends: readonly string[]])[] = [
  [/^<(?:pre|script|style|textarea)(?:[\s>]|$)/i, ['</pre>', '</script>', '</style>', '</textarea>']],
  [/^<!--/, ['-->']],
  [/^<\?/, ['?>']],
  [/^<!\[CDATA\[/, [']]>']],
  [/^<![a-z]/i, ['>']],
];

const rule = /^(?:(?:\* *){3,}|(?:- *){3,}|(?:_ *){3,})$/;
const underline = /^(?:=+|-+) *$/;
const heading = /^#{1,6}(?: |$)/;
const fence = /^(?:(`{3,})[^`]*|(~{3,}).*)$/;
const math = /^(?:\${2,}|\\\[) *$/;
const item = /^(?:([-+*])|(\d{1,9})([.)]))( +|$)/;
const note = /^\[\^(?:[^\]\\ ]|\\.){1,999}\]: */;
const delimiters = /^\|? *:?-+:? *(?:\| *:?-+:? *)*(?:\| *)?$/;

/** What costs the parser more time than its length: it compares each of these signs in a paragraph with the others. */
const pairs = /[*_~[\]]/g;
/** As many comparisons as 2,000 signs in one paragraph need. No answer has them, and 100,000 signs would stop the page. */
const mostPairs = 4_000_000;

/** If the parser would need too long for this text. */
export function isTooDense(text: string): boolean {
  if (text.length ** 2 < mostPairs || (text.match(pairs)?.length ?? 0) ** 2 < mostPairs) return false;
  const structure = new Structure();
  let sum = 0;
  let count = 0;
  for (const line of text.split('\n')) {
    structure.read(line);
    if (structure.isNew) {
      sum += count ** 2;
      count = 0;
    }
    count += line.match(pairs)?.length ?? 0;
  }
  return sum + count ** 2 >= mostPairs;
}

/** The cells of a row. A `\|` is a sign in a cell. */
function cellsIn(row: string): number {
  const text = row.includes('\\') ? row.trim().replaceAll(/\\[\\|]/g, 'x') : row.trim();
  return (
    text.split('|').length - (text.startsWith('|') ? 1 : 0) - (text.length > 1 && text.endsWith('|') ? 1 : 0)
  );
}

/** The parser counts columns, and a tab goes to the next fourth one. */
function withoutTabs(line: string): string {
  let result = '';
  for (const part of line.split(/(\t)/)) result += part === '\t' ? ' '.repeat(4 - (result.length % 4)) : part;
  return result;
}

function skipSpaces(line: string, from: number): number {
  let at = from;
  while (line.charCodeAt(at) === 32) at += 1;
  return at;
}

const isLetter = (code: number): boolean =>
  (code > 96 && code < 123) || (code > 64 && code < 91) || code > 191;

export class Structure {
  boxes: Box[] = [];
  leaf: Leaf = 'none';
  /** The kind of the block at the top level that the last line belongs to. */
  kind: BlockKind = 'text';
  /** This block can have the address of a link, or a footnote. */
  defines = false;
  /** The most containers in each other in this block. */
  depth = 0;
  /** The last line started a text, and did not go on with the one above it. */
  isNew = false;
  /** The last line was the end of a block of code, of a formula or of HTML. */
  isEnd = false;
  /** Ends the open fence, formula or HTML. An empty line ends HTML without it. */
  #end: string | readonly string[] | undefined;
  /** The cells of the last line, if it can be the head of a table. */
  #head = '';
  // Only for the present line:
  /** `defines`, if it starts a new block */
  #canDefine = false;
  /** The kind of the first thing that it starts */
  #kind: BlockKind | undefined;
  /** How many containers go on, and if these are all */
  #matched = 0;
  #isInside = true;
  /** The signs of its last quote or footnote */
  #skipped = 0;

  copy(): Structure {
    const copy = new Structure();
    copy.boxes = this.boxes.map((box) => ({ ...box }));
    copy.leaf = this.leaf;
    copy.kind = this.kind;
    copy.defines = this.defines;
    copy.depth = this.depth;
    copy.#end = this.#end;
    copy.#head = this.#head;
    return copy;
  }

  /** Reads one line without its end. True if it starts a new block at the top level. */
  read(source: string): boolean {
    this.#canDefine = false;
    this.isNew = true;
    this.isEnd = false;
    const line = (source.includes('\t') ? withoutTabs(source) : source).trimEnd();
    const top = this.boxes[0];
    const [at, matched] = this.#match(line);
    this.#matched = matched;
    this.#isInside = matched === this.boxes.length;
    this.#kind = undefined;
    if (this.#isInside && (this.leaf === 'fence' || this.leaf === 'html')) {
      this.isEnd = this.#isEndOf(line.slice(at));
      if (this.isEnd) this.leaf = 'none';
      return false;
    }
    if (skipSpaces(line, at) >= line.length) {
      // Only code with spaces before it goes on after an empty line.
      if (!this.#isInside || this.leaf !== 'code') this.leaf = 'none';
      this.boxes.length = matched;
      return false;
    }
    const start = this.#start(line, at);
    this.isNew = start !== undefined || this.leaf === 'table';
    const first = this.boxes[0];
    const sameList = top?.kind === 'item' && first?.kind === 'item' && top.mark === first.mark;
    if (start === undefined || matched > 0 || sameList) {
      this.depth = Math.max(this.depth, this.boxes.length);
      return false;
    }
    this.kind = start;
    this.depth = this.boxes.length;
    this.defines = this.#canDefine;
    return true;
  }

  /** The containers that go on in this line, and where their text starts. */
  #match(line: string): [at: number, matched: number] {
    let at = 0;
    let matched = 0;
    for (const box of this.boxes) {
      const next = skipSpaces(line, at);
      const blank = next >= line.length;
      if (box.kind === 'quote') {
        if (blank || next - at > 3 || line[next] !== '>') break;
        at = next + (line[next + 1] === ' ' ? 2 : 1);
      } else if (blank) {
        box.over ||= box.empty;
      } else {
        if (box.over || next - at < box.width) break;
        box.empty = false;
        at += box.width;
      }
      matched += 1;
    }
    return [Math.min(at, line.length), matched];
  }

  /** Closes what does not go on, one time for each line. The first kind is the one of the block. */
  #open(kind: BlockKind): BlockKind {
    if (this.#kind !== undefined) return this.#kind;
    this.boxes.length = this.#matched;
    this.leaf = 'none';
    this.#kind = kind;
    return kind;
  }

  /** The line can go on with the text of the line above. */
  #isInText(): boolean {
    return this.#kind === undefined && this.leaf === 'text';
  }

  /** Opens what this line starts, and says its first kind. Without a kind, the line goes on with the open text. */
  #start(line: string, from: number): BlockKind | undefined {
    let at = from;
    for (;;) {
      const next = skipSpaces(line, at);
      if (next >= line.length) return this.#kind;
      if (next - at > 3) {
        if (this.#isInText()) return undefined;
        if (this.#kind === undefined && this.#isInside && this.leaf === 'code') return undefined;
        const kind = this.#open('code');
        this.leaf = 'code';
        return kind;
      }
      const text = line.slice(next);
      // Most lines. A letter starts nothing but a text, and the row of a table.
      if (isLetter(text.charCodeAt(0))) return this.#textAt(text);
      const box = this.#boxAt(text, next - at);
      if (!box) return this.#leafAt(text);
      this.#open(box.kind === 'item' ? 'list' : box.kind);
      this.boxes.push(box);
      if (box.kind === 'note') this.#define();
      at = box.kind === 'item' ? Math.min(at + box.width, line.length) : next + this.#skipped;
    }
  }

  #define(): void {
    this.#canDefine = true;
    this.defines = true;
  }

  #boxAt(text: string, before: number): Box | undefined {
    if (text.startsWith('>')) {
      this.#skipped = text[1] === ' ' ? 2 : 1;
      return { kind: 'quote', mark: '', width: 0, empty: false, over: false };
    }
    const footnote = text.startsWith('[^') ? note.exec(text) : null;
    if (footnote) {
      this.#skipped = footnote[0].length;
      return { kind: 'note', mark: '', width: 4, empty: false, over: false };
    }
    const found = item.exec(text);
    if (!found || rule.test(text)) return undefined;
    const [all, bullet, number = '', delimiter = '', spaces = ''] = found;
    const empty = all.length === text.length;
    // In a paragraph, and in code with spaces before it, only a list with a text that starts at 1.
    const interrupts =
      this.#isInside && (this.#isInText() || (this.#kind === undefined && this.leaf === 'code'));
    if (interrupts && (empty || (bullet === undefined && number !== '1'))) return undefined;
    const sign = all.length - spaces.length;
    const width = before + sign + (empty || spaces.length > 4 ? 1 : spaces.length);
    return { kind: 'item', mark: bullet ?? delimiter, width, empty, over: false };
  }

  #leafAt(text: string): BlockKind | undefined {
    if (this.#isInside && this.#isInText() && underline.test(text)) {
      this.leaf = 'none';
      return undefined;
    }
    if (rule.test(text)) return this.#open('rule');
    if (heading.test(text)) return this.#open('heading');
    const signs = fence.exec(text);
    if (signs || math.test(text)) {
      const kind = this.#open('fence');
      this.leaf = 'fence';
      this.#end = signs?.[1] ?? signs?.[2] ?? (text.startsWith('$') ? '$$' : '\\]');
      return kind;
    }
    if (text.startsWith('<') && this.#htmlAt(text)) {
      const kind = this.#open('html');
      this.leaf = this.#isEndOf(text) ? 'none' : 'html';
      return kind;
    }
    return this.#textAt(text);
  }

  #textAt(text: string): BlockKind | undefined {
    if (this.#isInText()) {
      const isTable =
        this.#isInside &&
        /^[-:|]/.test(text) &&
        /[|:]/.test(text) &&
        delimiters.test(text) &&
        cellsIn(text) === cellsIn(this.#head);
      this.#head = text;
      if (!isTable) return undefined;
      this.leaf = 'table';
      if (this.boxes.length === 0) this.kind = 'table';
      return undefined;
    }
    if (this.#kind === undefined && this.#isInside && this.leaf === 'table') return undefined;
    const kind = this.#open('text');
    this.leaf = 'text';
    this.#head = text;
    if (text.startsWith('[')) this.#define();
    return kind;
  }

  #htmlAt(text: string): boolean {
    const long = htmlLong.find(([start]) => start.test(text));
    this.#end = long?.[1];
    return long !== undefined || htmlBlock.test(text) || (!this.#isInText() && htmlTag.test(text));
  }

  /** If this line ends the open fence, the open formula or the open HTML. */
  #isEndOf(line: string): boolean {
    const end = this.#end;
    if (end === undefined) return line.trim() === '';
    if (typeof end !== 'string') {
      const small = line.toLowerCase();
      return end.some((each) => small.includes(each));
    }
    const start = skipSpaces(line, 0);
    const isCode = end.startsWith('`') || end.startsWith('~');
    if (!isCode) return line.endsWith(end);
    let at = start;
    while (at < line.length && line[at] === end[0]) at += 1;
    return start < 4 && at === line.length && at - start >= end.length;
  }
}
