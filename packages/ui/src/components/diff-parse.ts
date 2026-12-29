/** One line of a hunk. `no-newline` says that the line before it is the last one and has no line end. */
export type DiffLine =
  | { kind: 'context' | 'added' | 'removed'; text: string }
  | { kind: 'no-newline'; text?: never };

/** Changed lines with some unchanged lines around them. */
export interface DiffHunk {
  /** The number of its first line in the old file. */
  oldStart: number;
  /** The number of its first line in the new file. */
  newStart: number;
  /** Where it is, for example the name of a function. */
  title?: string;
  lines: readonly DiffLine[];
}

export type DiffStatus = 'changed' | 'added' | 'removed' | 'renamed';

interface DiffFacts {
  /** Empty if the text has only hunks. */
  path: string;
  /** The path before the file got a new name. */
  oldPath?: string;
  status: DiffStatus;
  /** The number of added lines. */
  added: number;
  /** The number of removed lines. */
  removed: number;
}

/** One file. These are also properties of `Diff`: `<Diff {...file} />`. */
export type DiffFile = DiffFacts &
  (
    | { state: 'ready'; hunks: readonly DiffHunk[] }
    /** `binary`: the file is not a text. `unchanged`: it has only a new name, or it is empty. */
    | { state: 'binary' | 'unchanged'; hunks?: never }
  );

export interface DiffFault {
  /**
   * `no-diff`: the text is something else. `wrong-line`: a hunk has a line that does not belong there. `incomplete`:
   * the text ends in the middle of a hunk.
   */
  reason: 'no-diff' | 'wrong-line' | 'incomplete';
  /** The line of the text, from one. */
  line: number;
}

export interface ParsedDiff {
  files: DiffFile[];
  /** What is wrong. The files have all that comes before it. */
  fault?: DiffFault;
}

// A patch comes from outside. So each expression needs a time that grows only with the length of the line, and `.` is
// not right for a line, because it stops at U+2028.
const hunkHead = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?([^]*)$/;

interface OpenFile extends DiffFacts {
  binary: boolean;
  hunks: DiffHunk[];
}

/** Reads a unified diff, also in the format of git and with more than one file. It never throws. */
export function parseDiff(text: string): ParsedDiff {
  const found: OpenFile[] = [];
  const fault = read(text, found);
  const files = found.map(({ binary, hunks, ...facts }): DiffFile => {
    if (binary) return Object.assign(facts, { state: 'binary' as const });
    if (hunks.length === 0) return Object.assign(facts, { state: 'unchanged' as const });
    return Object.assign(facts, { state: 'ready' as const, hunks });
  });
  return fault ? { files, fault } : { files };
}

function read(text: string, files: OpenFile[]): DiffFault | undefined {
  // An application in JavaScript can give nothing.
  const lines = typeof text === 'string' ? text.split('\n') : ['?'];
  // The end of the last line is not a line.
  if (lines.at(-1) === '') lines.pop();

  let file: OpenFile | undefined;
  const open = (path: string): OpenFile => {
    const next: OpenFile = { path, status: 'changed', added: 0, removed: 0, binary: false, hunks: [] };
    files.push(next);
    return next;
  };

  let at = 0;
  while (at < lines.length) {
    const line = clean(lines[at]);
    const head = hunkHead.exec(line);
    if (head) {
      file ??= open('');
      const [, oldStart, oldCount = '1', newStart, newCount = '1', title = ''] = head;
      let old = Number(oldCount);
      let fresh = Number(newCount);
      const own: DiffLine[] = [];
      // Without lines on a side, git gives the number of the line before the hunk.
      const hunk: DiffHunk = {
        oldStart: Number(oldStart) + (old === 0 ? 1 : 0),
        newStart: Number(newStart) + (fresh === 0 ? 1 : 0),
        lines: own,
      };
      if (title.trim()) hunk.title = title.trim();
      file.hunks.push(hunk);
      at++;
      while (at < lines.length && (old > 0 || fresh > 0 || lines[at]?.startsWith('\\'))) {
        const next = clean(lines[at]);
        const rest = next.slice(1);
        if (next.startsWith('+') && fresh > 0) {
          own.push({ kind: 'added', text: rest });
          file.added++;
          fresh--;
        } else if (next.startsWith('-') && old > 0) {
          own.push({ kind: 'removed', text: rest });
          file.removed++;
          old--;
        } else if (next.startsWith('\\')) own.push({ kind: 'no-newline' });
        // Some programs remove the space of an empty line.
        else if ((next.startsWith(' ') || next === '') && old > 0 && fresh > 0) {
          own.push({ kind: 'context', text: rest });
          old--;
          fresh--;
        } else return { reason: 'wrong-line', line: at + 1 };
        at++;
      }
      if (old > 0 || fresh > 0) return { reason: 'incomplete', line: lines.length };
      continue;
    }

    const next = clean(lines[at + 1]);
    if (line.startsWith('diff --git ')) file = open(gitPath(line.slice(11)));
    else if (line.startsWith('--- ') && next.startsWith('+++ ')) {
      if (!file || file.hunks.length > 0) file = open('');
      const [before, after] = [pathOf(line), pathOf(next)];
      if (before === null) file.status = 'added';
      else if (after === null) file.status = 'removed';
      file.path = after ?? before ?? file.path;
      at++;
    } else if (file) readHead(file, line);
    at++;
  }
  if (files.length === 0 && lines.some((line) => line.trim() !== '')) return { reason: 'no-diff', line: 1 };
  return undefined;
}

/** A line of a file from Windows ends with a second sign, which has no form. */
function clean(line: string | undefined): string {
  return line?.endsWith('\r') ? line.slice(0, -1) : (line ?? '');
}

function readHead(file: OpenFile, line: string): void {
  if (line.startsWith('new file mode ')) file.status = 'added';
  else if (line.startsWith('deleted file mode ')) file.status = 'removed';
  else if (line.startsWith('rename from ')) {
    file.status = 'renamed';
    file.oldPath = unquote(line.slice(12));
  } else if (line.startsWith('rename to ')) file.path = unquote(line.slice(10));
  else if (line.startsWith('copy from ')) file.status = 'added';
  else if (line.startsWith('copy to ')) file.path = unquote(line.slice(8));
  else if (line === 'GIT binary patch' || (line.startsWith('Binary files ') && line.endsWith(' differ')))
    file.binary = true;
}

/** The path in a `---` or a `+++` line, or `null` if there is no file on this side. */
function pathOf(line: string): string | null {
  // A tab ends the path. No regular expression, because a line of only tabs would make it slow.
  const [name = ''] = line.slice(4).split('\t', 1);
  const path = unquote(name);
  return path === '/dev/null' ? null : path.replace(/^[ab]\//, '');
}

/** The path in `a/name b/name`. The two names are equal, or other lines give them. */
function gitPath(both: string): string {
  if (both.startsWith('"')) return unquote(both.slice(0, both.indexOf('" ') + 1)).replace(/^a\//, '');
  return both.slice((both.length + 1) / 2).replace(/^b\//, '');
}

/** Git writes a path with special letters in quotes, with the bytes of each letter as `\303`. */
function unquote(path: string): string {
  if (path.length < 2 || !path.startsWith('"') || !path.endsWith('"')) return path;
  const known: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13 };
  const bytes: number[] = [];
  for (const [part, octal, letter] of path.slice(1, -1).matchAll(/\\([0-7]{3})|\\(.)|[^\\]+/gs))
    if (octal) bytes.push(Number.parseInt(octal, 8));
    else if (letter) bytes.push(known[letter] ?? letter.charCodeAt(0));
    else for (const byte of new TextEncoder().encode(part)) bytes.push(byte);
  return new TextDecoder().decode(new Uint8Array(bytes));
}
