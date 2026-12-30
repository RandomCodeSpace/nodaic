/** The cells of a table as texts. The first line is the head. */
export type Texts = readonly (readonly string[])[];

const oneLine = (text: string): string => text.replaceAll(/\s+/g, ' ').trim();

/** For a spreadsheet: a tab between the cells. */
export function toTsv(lines: Texts): string {
  return lines.map((cells) => cells.map(oneLine).join('\t')).join('\n');
}

/**
 * The same, but a cell that starts as a formula gets an apostrophe before it. A program wrote the texts, and a
 * spreadsheet would run the formula. A number stays a number.
 */
export function toSheet(lines: Texts): string {
  return toTsv(
    lines.map((cells) =>
      cells.map((cell) => {
        const text = oneLine(cell);
        return /^[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(text) && !/^[-+][\d.,]+ ?%?$/.test(text)
          ? `'${text}`
          : text;
      }),
    ),
  );
}

const markdownLine = (cells: readonly string[]): string =>
  `| ${cells.map((cell) => oneLine(cell).replaceAll(/[\\|]/g, String.raw`\$&`)).join(' | ')} |`;

export function toMarkdown([head = [], ...rows]: Texts): string {
  return [markdownLine(head), markdownLine(head.map(() => '---')), ...rows.map(markdownLine)].join('\n');
}

const signs: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

function htmlLine(cells: readonly string[], tag: 'td' | 'th'): string {
  const parts = cells.map((cell) => oneLine(cell).replaceAll(/[&<>]/g, (sign) => signs[sign] ?? ''));
  return `<tr>${parts.map((part) => `<${tag}>${part}</${tag}>`).join('')}</tr>`;
}

function toHtml([head = [], ...rows]: Texts): string {
  return `<table>${htmlLine(head, 'th')}${rows.map((row) => htmlLine(row, 'td')).join('')}</table>`;
}

/** A spreadsheet reads a number only with the short sign. */
function plainMinus(text: string): string {
  return text.replace(/^−(?=[\d.])/, '-');
}

/** The part of a cell that a person selected. */
function touches(range: Range, cell: Element): boolean {
  if (!range.intersectsNode(cell)) return false;
  const part = range.cloneRange();
  const all = document.createRange();
  all.selectNodeContents(cell);
  if (part.compareBoundaryPoints(Range.START_TO_START, all) < 0) part.setStart(all.startContainer, 0);
  if (part.compareBoundaryPoints(Range.END_TO_END, all) > 0) part.setEnd(all.endContainer, all.endOffset);
  // The end of a selection is often at the start of the next cell, with nothing of it. An empty cell in the middle counts.
  return String(part) !== '' || (cell.textContent === '' && !part.collapsed) || cell.childNodes.length === 0;
}

/**
 * Puts the selected cells into the clipboard: as lines with tabs, as a table and as Markdown. A selection in one cell,
 * or one that goes out of the table, stays as the browser copies it.
 */
export function copyCells(table: HTMLTableElement, names: readonly string[], data: DataTransfer): boolean {
  const selection = getSelection();
  if (!selection || selection.isCollapsed) return false;
  const ranges = Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index));
  if (ranges.some((range) => !table.contains(range.commonAncestorContainer))) return false;
  let head = false;
  const chosen: Map<number, string>[] = [];
  for (const row of table.rows) {
    const isHead = row.parentElement === table.tHead;
    // The head of a group is no row.
    if (!isHead && row.dataset['row'] === undefined) continue;
    if (!ranges.some((range) => range.intersectsNode(row))) continue;
    const cells = new Map<number, string>();
    for (const [index, cell] of [...row.cells].entries())
      if (ranges.some((range) => touches(range, cell))) cells.set(index, plainMinus(cell.textContent ?? ''));
    if (isHead) head = cells.size > 0;
    else if ([...cells.values()].some((text) => text !== '')) chosen.push(cells);
  }
  const used = new Set(chosen.flatMap((cells) => [...cells.keys()]));
  if (used.size * (chosen.length + Number(head)) < 2) return false;
  const columns = [...used].toSorted((a, b) => a - b);
  const top = columns.map((index) => names[index] ?? '');
  const body = chosen.map((cells) => columns.map((index) => cells.get(index) ?? ''));
  data.setData('text/plain', toTsv(head ? [top, ...body] : body));
  data.setData('text/html', toHtml([top, ...body]));
  data.setData('text/markdown', toMarkdown([top, ...body]));
  return true;
}
