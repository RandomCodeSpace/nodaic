// The row that a person reads, lifted above the shade. It is the real row: the shade has an opening there, and a frame
// above the shade gives the row an edge, a ground and some space. So a screen reader finds the row one time.

import type { Box } from './anchor.ts';
import { copyLook } from './copy-look.ts';

/**
 * The space between the part and the edge of its frame. A small control needs less than a row, and a main button has a color
 * of its own. Words without a space of their own need as much as a row, or the frame ends at the letters.
 */
const spaces = { row: 4, quiet: 2, strong: 1 };
const words = 4;

export interface Lift {
  /** Puts the frame and the opening at the visible part of the row, or takes them away. */
  place: (box: Box | null) => void;
  end: () => void;
}

/** `shade` is the one that covers the row. Without it, the row is in a bright window and needs only its frame. */
export function lift(row: HTMLElement, layer: HTMLElement, shade: HTMLElement | null): Lift {
  const frame = document.createElement('div');
  frame.className = 'nd-lift nd';
  frame.setAttribute('aria-hidden', 'true');
  copyLook(row, frame);
  const own = getComputedStyle(row);
  const kind = kindOf(row, own.backgroundColor);
  const radius = kind === 'row' ? 0 : Number.parseFloat(own.borderTopLeftRadius) || 0;
  const isTight = kind === 'quiet' && Number.parseFloat(own.paddingInlineStart) < words;
  const space = isTight ? words : spaces[kind];
  if (kind !== 'row') frame.setAttribute('data-small', '');
  frame.style.setProperty('--nd-lift-space', `${String(space)}px`);
  frame.style.setProperty('--nd-lift-radius', `${String(radius)}px`);
  return {
    place: (box) => {
      if (!box) {
        frame.remove();
        row.removeAttribute('data-nd-lifted');
        if (shade) shade.style.clipPath = '';
        return;
      }
      row.setAttribute('data-nd-lifted', kind);
      const { style } = frame;
      style.setProperty('--nd-lift-x', `${String(box.left)}px`);
      style.setProperty('--nd-lift-y', `${String(box.top)}px`);
      style.setProperty('--nd-lift-width', `${String(box.right - box.left)}px`);
      style.setProperty('--nd-lift-height', `${String(box.bottom - box.top)}px`);
      if (!frame.isConnected) layer.after(frame);
      if (shade) shade.style.clipPath = opening(box, radius, space / 4);
    },
    end: () => {
      // The opening stays while the shade goes away.
      frame.remove();
      row.removeAttribute('data-nd-lifted');
    },
  };
}

/**
 * A row and a quiet part get the ground of the frame, or their own state (below the pointer, pressed, chosen) would be a box
 * in the box. A strong ground stays, because the words on it need it: a main button, or a full color of the application.
 */
function kindOf(row: HTMLElement, ground: string): keyof typeof spaces {
  if (row.matches(`.nd-row, tr`)) return 'row';
  if (row.classList.contains('nd')) return row.matches('[data-variant="primary"]') ? 'strong' : 'quiet';
  return /^rgb\(|^color\([^/]*\)$/.test(ground) ? 'strong' : 'quiet';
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
