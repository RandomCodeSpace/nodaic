/** The cells of the head. */
function heads(table: HTMLTableElement): HTMLTableCellElement[] {
  return [...(table.tHead?.rows[0]?.cells ?? [])];
}

/**
 * Keeps the present widths of the columns, because a filter or a page with other texts would move the head below the
 * pointer. A longer word can still make its column wider. The widths go through the CSSOM, because the content policy
 * blocks `style` attributes.
 */
export function keepWidths(table: HTMLTableElement): void {
  const cells = heads(table);
  if (cells.some((cell) => cell.style.width !== '')) return;
  const widths = cells.map((cell) => {
    const { boxSizing, paddingLeft, paddingRight } = getComputedStyle(cell);
    const { width } = cell.getBoundingClientRect();
    // A page often sets this for all elements.
    if (boxSizing === 'border-box') return width;
    return width - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight);
  });
  for (const [index, cell] of cells.entries()) cell.style.width = `${String(widths[index])}px`;
}

export function freeWidths(table: HTMLTableElement): void {
  for (const cell of heads(table)) cell.style.width = '';
}
