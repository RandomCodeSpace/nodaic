// The keys and the one tab stop of a `RowList`. It works on the elements, so a row has no listener and no state for it.

import type { KeyboardEvent } from 'react';
import { onPage } from './page-events.ts';
import { isRtl } from './direction.ts';
import { isOff } from './off.ts';

const row = '.nd-row-main:is(button, a)';
const chosen = `${row}:is([aria-current], [aria-pressed="true"])`;
/** The small buttons of a row, in the order of the page */
const action = '.nd-row-toggle, .nd-row-more > button, .nd-row-actions > :is(button, a)';

/** The content of an open row can have rows too. They are no part of this list. */
function isOwn(element: Element, list: Element): boolean {
  const card = element.closest('.nd-open-card');
  return !card || !list.contains(card);
}

function rowsOf(list: Element): HTMLElement[] {
  return [...list.querySelectorAll<HTMLElement>(row)].filter((element) => isOwn(element, list));
}

function usable(element: HTMLElement): boolean {
  return !element.matches(':disabled') && !isOff(element) && element.getClientRects().length > 0;
}

/**
 * It can be the tab stop. There is no measurement, because that is slow while the page is new. The keys leave out what CSS
 * hides. Only the inside of the list counts: a part around it can be closed now, and nothing tells the list when it opens.
 */
function possible(element: HTMLElement, list: HTMLElement): boolean {
  const off = element.closest('[hidden], [inert]');
  return !element.matches(':disabled') && (off === null || off.contains(list));
}

function chosenOf(list: HTMLElement): HTMLElement | undefined {
  return [...list.querySelectorAll<HTMLElement>(chosen)].find(
    (element) => isOwn(element, list) && possible(element, list),
  );
}

function isChoice(attribute: string | null): boolean {
  return attribute === 'aria-current' || attribute === 'aria-pressed';
}

function isRow(target: Node): boolean {
  return target instanceof Element && target.matches(row);
}

/** The row of the list that has the element, also in its content. */
function rowAround(element: Element, list: Element): Element | null {
  let line = element.closest('.nd-row');
  while (line && !isOwn(line, list)) line = line.parentElement?.closest('.nd-row') ?? null;
  return line;
}

/** Keeps one tab stop, and the focus if the row with it goes away. */
export function followRows(list: HTMLElement): () => void {
  let stop: HTMLElement | undefined;
  /** The stop had the focus. Before that, the chosen row is the stop, also if it comes later. */
  let used = false;
  /** The row with the focus, and its place in the list. */
  let focused: HTMLElement | undefined;
  let place = 0;

  const set = (next: HTMLElement | undefined): void => {
    for (const element of rowsOf(list)) {
      const index = element === next ? 0 : -1;
      if (element.tabIndex !== index || !element.hasAttribute('tabindex')) element.tabIndex = index;
    }
    stop = next;
  };
  const choose = (): void => {
    const rows = rowsOf(list);
    if (used && stop && rows.includes(stop) && possible(stop, list)) {
      set(stop);
      return;
    }
    used = false;
    set(chosenOf(list) ?? rows.find((element) => possible(element, list)));
  };
  /** The application chose a different row. In a long list, this changes only two rows. */
  const follow = (): void => {
    const next = chosenOf(list);
    if (!next || !stop) choose();
    else if (next !== stop) {
      stop.tabIndex = -1;
      next.tabIndex = 0;
      stop = next;
    }
  };
  const enter = (event: FocusEvent): void => {
    if (!(event.target instanceof Element && list.contains(event.target))) return;
    const line = rowAround(event.target, list);
    const main = line?.querySelector<HTMLElement>(row);
    if (!main) return;
    if (main !== stop) set(main);
    used = true;
    focused = main;
    place = rowsOf(list).indexOf(main);
  };
  const leave = ({ target }: FocusEvent): void => {
    if (!(target instanceof Node && list.contains(target))) return;
    // An element that the page removes also loses the focus. Then the row stays in memory for `watch`.
    queueMicrotask(() => {
      if (target instanceof HTMLElement && usable(target) && document.activeElement !== target)
        if (!list.contains(document.activeElement)) focused = undefined;
    });
  };
  const lost = (): boolean => {
    const { activeElement: active, body } = document;
    if (active === null || active === body) return true;
    return active instanceof HTMLElement && list.contains(active) && !usable(active);
  };
  const watch = new MutationObserver((changes) => {
    const about = changes.some(
      ({ type, attributeName, addedNodes, removedNodes }) =>
        (type === 'attributes' && !isChoice(attributeName)) ||
        [...addedNodes, ...removedNodes].some(
          (node) =>
            node instanceof Element && (node.matches('.nd-row, .nd-row *') || node.querySelector('.nd-row')),
        ),
    );
    if (!about) {
      if (!used && changes.some(({ type, target }) => type === 'attributes' && isRow(target))) follow();
      return;
    }
    choose();
    // The browser gives the focus to the page if its element goes away.
    if (!focused || !lost()) return;
    if (focused.isConnected && usable(focused)) focused.focus();
    else {
      const rows = rowsOf(list).filter(usable);
      rows[Math.min(place, rows.length - 1)]?.focus();
    }
  });

  choose();
  const ends = [onPage('focusin', enter), onPage('focusout', leave)];
  watch.observe(list, {
    childList: true,
    subtree: true,
    attributeFilter: ['hidden', 'inert', 'disabled', 'aria-current', 'aria-pressed'],
  });
  return () => {
    for (const end of ends) end();
    watch.disconnect();
  };
}

function levelOf(element: Element): number {
  return Number(element.closest('.nd-row')?.getAttribute('data-level') ?? 0);
}

/** Up, Down, Home and End go to a row. Right goes to the actions of a row, and Left back or to the row above in the tree. */
export function moveInRows(event: KeyboardEvent<HTMLElement>): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!(event.target instanceof Element)) return;
  const line = event.target.closest('.nd-row');
  const main = line?.querySelector<HTMLElement>(row);
  const list = event.currentTarget;
  if (!line || !main || !isOwn(line, list) || !event.target.matches(`${row}, ${action}`)) return;

  const rows = rowsOf(list).filter(usable);
  const at = rows.indexOf(main);
  const buttons = [...line.querySelectorAll<HTMLElement>(action)].filter(
    (button) => !button.matches(':disabled') && isOwn(button, list),
  );
  const button = buttons.findIndex((element) => element === event.target);
  const right = isRtl(list) ? 'ArrowLeft' : 'ArrowRight';
  let next: HTMLElement | undefined;
  switch (event.key) {
    case 'ArrowDown':
      next = rows[at + 1];
      break;
    case 'ArrowUp':
      next = rows[at - 1];
      break;
    case 'Home':
      next = rows[0];
      break;
    case 'End':
      next = rows.at(-1);
      break;
    case 'ArrowLeft':
    case 'ArrowRight':
      if (event.key === right) next = buttons[button + 1];
      else if (button >= 0) next = button === 0 ? main : buttons[button - 1];
      else next = rows.slice(0, Math.max(at, 0)).findLast((element) => levelOf(element) < levelOf(main));
      break;
    default:
      return;
  }
  // At the end of the list, the page must not scroll.
  event.preventDefault();
  next?.focus();
}
