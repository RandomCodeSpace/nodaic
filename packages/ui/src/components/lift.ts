// The row that a person reads, lifted above the shade. It is the real row: the shade has an opening there, and a frame
// above the shade gives the row an edge, a ground and some space. So a screen reader finds the row one time. The frame also has
// a part of the shade, so the row is clearly above the page, and the window is still above the row.

import type { Box } from './anchor.ts';
import { copyLook } from './copy-look.ts';

/**
 * The space between the part and the edge of its frame. A small control needs less than a row, and a main button has a color
 * of its own.
 */
const spaces = { row: 4, quiet: 2, strong: 1, words: 2 };
/** Words without a space of their own need more at their sides, or the frame ends at the letters. */
const sides = 4;

export interface Lift {
  /** Puts the frame and the opening at the visible part of the row, or takes them away. */
  place: (box: Box | null) => void;
  end: () => void;
}

export function lift(row: HTMLElement, shade: HTMLElement): Lift {
  const frame = document.createElement('div');
  frame.className = 'nd-lift nd';
  frame.setAttribute('aria-hidden', 'true');
  copyLook(row, frame);
  const own = getComputedStyle(row);
  const kind = kindOf(row, own);
  const radius = kind === 'row' ? 0 : kind === 'words' ? 2 : Number.parseFloat(own.borderTopLeftRadius) || 0;
  const space = spaces[kind];
  frame.dataset['kind'] = kind;
  frame.style.setProperty('--nd-lift-space', `${String(space)}px`);
  frame.style.setProperty('--nd-lift-radius', `${String(radius)}px`);
  return {
    place: (seen) => {
      if (!seen) {
        frame.remove();
        row.removeAttribute('data-nd-lifted');
        shade.style.clipPath = '';
        return;
      }
      const box = kind === 'words' ? lineOf(row, seen) : seen;
      row.setAttribute('data-nd-lifted', kind);
      const { style } = frame;
      style.setProperty('--nd-lift-x', `${String(box.left)}px`);
      style.setProperty('--nd-lift-y', `${String(box.top)}px`);
      style.setProperty('--nd-lift-width', `${String(box.right - box.left)}px`);
      style.setProperty('--nd-lift-height', `${String(box.bottom - box.top)}px`);
      if (kind === 'words') {
        const [left, right] = roomBeside(row, seen);
        style.setProperty('--nd-lift-left', `${String(left)}px`);
        style.setProperty('--nd-lift-right', `${String(right)}px`);
      }
      if (!frame.isConnected) shade.after(frame);
      // Below the frame, by 1 px if there is room. With less, the shade would show as a line beside the part.
      shade.style.clipPath = opening(box, radius, Math.min(1, space / 2));
    },
    end: () => {
      row.removeAttribute('data-nd-lifted');
      // The opening stays while the shade goes away, and the frame fades with it. For a different row, the shade stays.
      queueMicrotask(() => {
        const fades = shade.matches('[data-ending-style]') ? shade.getAnimations() : [];
        void Promise.allSettled(fades.map((fade) => fade.finished)).then(() => frame.remove());
      });
    },
  };
}

/**
 * A row and a quiet part get the ground of the frame, or their own state (below the pointer, pressed, chosen) would be a box
 * in the box. A strong ground stays, because the words on it need it: a main button, or a full color of the application.
 */
function kindOf(row: HTMLElement, own: CSSStyleDeclaration): keyof typeof spaces {
  if (row.matches(`.nd-row, tr`)) return 'row';
  const isStrong = row.classList.contains('nd')
    ? row.matches('[data-variant="primary"]')
    : /^rgb\(|^color\([^/]*\)$/.test(own.backgroundColor);
  if (isStrong) return 'strong';
  // One line of words, for example a number of files in a sentence
  const line = Number.parseFloat(own.lineHeight);
  const range = document.createRange();
  range.selectNodeContents(row);
  const isLine = row.textContent.trim() !== '' && range.getBoundingClientRect().height < 1.5 * line;
  return isLine && Number.parseFloat(own.paddingInlineStart) < sides ? 'words' : 'quiet';
}

/** Only as high as the line of the words, because a button around them can be higher. The CSS has the same ground. */
function lineOf(row: HTMLElement, { left, top, right, bottom }: Box): Box {
  const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(row);
  const box = row.getBoundingClientRect();
  const middle =
    (box.top + Number.parseFloat(paddingTop) + box.bottom - Number.parseFloat(paddingBottom)) / 2;
  const half = Number.parseFloat(lineHeight) / 2;
  return { left, right, top: Math.max(top, middle - half), bottom: Math.min(bottom, middle + half) };
}

/** The space at the left and at the right, so that the frame does not touch the words and the pictures beside it. */
function roomBeside(row: HTMLElement, box: Box): [number, number] {
  const free = [2 * sides, 2 * sides];
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) =>
      row.contains(node)
        ? NodeFilter.FILTER_REJECT
        : node instanceof Text
          ? node.data.trim()
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP
          : node instanceof Element && node.matches('svg, img')
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP,
  );
  for (const step of ['previousNode', 'nextNode'] as const) {
    walker.currentNode = row;
    const near = walker[step]();
    if (!near) continue;
    const range = document.createRange();
    range.selectNode(near);
    const { left, top, right, bottom } = range.getBoundingClientRect();
    if (bottom <= box.top || top >= box.bottom) continue;
    if (right <= box.left + 1) free[0] = box.left - right;
    else if (left >= box.right - 1) free[1] = left - box.right;
  }
  const [left = 0, right = 0] = free.map((room) => Math.max(1, Math.min(Math.round(room) - 2, sides)));
  return [left, right];
}

/** The complete window without the row, for a `clip-path`. Its edge is below the frame, so nobody sees it. */
function opening({ left, top, right, bottom }: Box, radius: number, under: number): string {
  const { clientWidth, clientHeight } = document.documentElement;
  const [x, y] = [left - under, top - under];
  const [width, height] = [right - left + 2 * under, bottom - top + 2 * under];
  // A squircle has more in its corner than an arc.
  const r = Math.min(radius * 0.7, width / 2, height / 2);
  const corner = (dx: number, dy: number): string => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  const [across, down] = [width - 2 * r, height - 2 * r];
  return `path(evenodd, "M0 0H${clientWidth}V${clientHeight}H0ZM${x + r} ${y}h${across}${corner(r, r)}v${down}${corner(-r, r)}h${-across}${corner(-r, -r)}v${-down}${corner(r, -r)}Z")`;
}
