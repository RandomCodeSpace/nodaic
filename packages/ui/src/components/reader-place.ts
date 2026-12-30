// Where a reader stands: beside the list with its row, so that a person can read the list and one entry of it.

import { boxOf, elementOf, seenBox, type Box, type PopupAnchor } from './anchor.ts';
import { lift } from './lift.ts';
import { shadeOf } from './shades.ts';
import { follow, inside, isRtl, mark, onPhone, page, putAt, setPixels } from './window-place.ts';

/** A reader is never lower than this, also if there is less room above and below its anchor. */
const leastReader = 352;
/** Beside its anchor, a reader is never narrower than this. */
const leastWidth = 480;
/** Between a reader and its row or the column of its row. The frame of the row takes 4 px of it. */
const gap = 12;

/**
 * Puts a reader beside the column that holds its row, so that the list stays readable. Without room at a side, and for a
 * button, it is above or below. With `lifted`, the row stands above the shade.
 */
export function readBeside(
  popup: HTMLElement,
  anchor: PopupAnchor | null | undefined,
  lifted: boolean,
): () => void {
  const { control, row } = rowOf(anchor);
  const target = row ?? control;
  const at = anchor instanceof Range || !target ? anchor : target;
  const holder = target?.closest('.nd-modal');
  const column = row && columnOf(row, holder);
  const dim = shadeOf(popup);
  const up = lifted && dim && at instanceof HTMLElement ? lift(at, dim, holder ? null : dim) : undefined;
  let last: string | null = null;
  const update = (event?: Event): void => {
    if (event?.target instanceof Node && popup.contains(event.target)) return;
    const box = onPhone() ? null : seenBox(at);
    // The window of the row has a shade, and the row needs its window.
    mark(popup, box ? 'reader' : null, box !== null && Boolean(holder));
    up?.place(box);
    // The natural size
    setPixels(popup, '--nd-beside-room', null);
    setPixels(popup, '--nd-beside-width', null);
    popup.removeAttribute('data-over');
    if (!box) return;
    if (column && putOutside(popup, column, box)) return;
    // It lies on its window, and no shade is between them.
    popup.toggleAttribute('data-over', Boolean(holder));
    const all = page();
    const room = Math.max(all.bottom - box.bottom, box.top) - gap - 16;
    setPixels(popup, '--nd-beside-room', Math.max(room, leastReader));
    putAt(popup, target, box, all, { gap, space: 16 });
  };
  // A list can get a different order while a person reads, and no event says that.
  let frame = 0;
  const watch = (): void => {
    const box = boxOf(at);
    const now = box ? `${box.left} ${box.top} ${box.right} ${box.bottom}` : '';
    if (last !== null && now !== last) update();
    last = now;
    frame = requestAnimationFrame(watch);
  };
  const stop = follow(popup, [target, column], update);
  watch();
  return () => {
    cancelAnimationFrame(frame);
    stop();
    up?.end();
  };
}

/**
 * The row of the anchor. A press on a row comes from its button, but the complete row is the anchor. An element that is no
 * control is a row too. The names are in template texts, because a window does not need the styles of these parts, and the
 * build looks for the names in the normal texts.
 */
function rowOf(anchor: PopupAnchor | null | undefined): { control: Element | null; row: Element | null } {
  const control = elementOf(anchor);
  if (!control || anchor instanceof Range) return { control, row: null };
  const inList = control.closest(`.nd-row, tr, [role="row"]`);
  if (inList) return { control, row: inList };
  // In a bar, for example at the bottom of a message field, there is no list to keep readable.
  if (control.closest('form, footer, [role="toolbar"]')) return { control, row: null };
  const item = control.closest('li, [role="listitem"]');
  return { control, row: item ?? (control.matches('a, button, input, [role="button"]') ? null : control) };
}

/** The window or the side column with the row, or the nearest box that scrolls, or the row itself. */
function columnOf(row: Element, holder: Element | null | undefined): Element {
  const side =
    holder ?? row.closest(`.nd-workspace-sidebar, .nd-workspace-panel, .nd-shell-rail, .nd-shell-panel`);
  if (side) return side;
  for (let part = row.parentElement; part && part !== document.body; part = part.parentElement)
    if (/auto|scroll/.test(getComputedStyle(part).overflowY)) return part;
  return row;
}

/** Outside of the column, with its top at the row. The result is false if no side has room. */
function putOutside(popup: HTMLElement, column: Element, row: Box): boolean {
  const { left, right } = column.getBoundingClientRect();
  const { right: clientWidth, bottom: clientHeight } = page();
  const [before, after] = [left - gap - 16, clientWidth - right - gap - 16];
  const wide = popup.offsetWidth;
  // The side of the end, or the one with more room
  const onRight = isRtl(column) ? before < wide && after > before : after >= wide || after >= before;
  const room = onRight ? after : before;
  if (room < Math.min(leastWidth, wide)) return false;
  setPixels(popup, '--nd-beside-width', Math.floor(room));
  setPixels(popup, '--nd-left', onRight ? right + gap : left - gap - popup.offsetWidth);
  setPixels(popup, '--nd-top', inside(row.top, popup.offsetHeight, 16, clientHeight - 16));
  return true;
}
