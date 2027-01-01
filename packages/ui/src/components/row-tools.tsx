'use client';

import { useCallback, useRef, useState, type ReactElement, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { announce } from './announce.ts';
import { IconButton, IconLink } from './button.tsx';
import type { Off } from './closed-types.ts';
import { copyText } from './copy-text.ts';
import { CheckIcon, MoreIcon } from './icons.tsx';
import { focusCameByKey, lastInput, watchInput } from './last-input.ts';
import { menuCode } from './menu-code.ts';
import { SharedMenu, type MenuLink } from './shared-menu.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

// A long list has one toolbar and one menu for all of its rows. The toolbar goes into the row where the pointer rests, or
// into the row that has the focus. A second one is there only while the focus is in the first one and the pointer is at a
// different row. A row itself costs only an attribute, and the application says what a person can do only when somebody asks.

interface ActionBase {
  value: string;
  label: string;
  /** A line is above it in the menu. */
  group?: boolean | undefined;
  /** A second line in the menu, which says more. */
  detail?: string | undefined;
  /** Quiet words at the end in the menu, for example the keys that do the same. */
  hint?: string | undefined;
  danger?: boolean | undefined;
  /** Why it is off now. */
  off?: string | undefined;
}

interface ActionPress {
  items?: undefined;
  /** The action copies this text, and the list does it itself. */
  copies?: string | (() => string) | undefined;
  /** The action is a link to this address. The browser goes there, and `onAction` does not get it. */
  href?: string | undefined;
  /** The action moves the focus itself, for example to a field. Then the menu does not give it back to the row first. */
  movesFocus?: boolean | undefined;
}

/** What a person can do with a row, a message or a step. All actions are in the menu. */
export type ItemAction = ActionBase &
  (
    | (ActionPress & {
        icon: ReactElement;
        /** It is also a small button in the row. */
        inRow?: boolean | undefined;
      })
    | (ActionPress & { icon?: undefined; inRow?: false | undefined })
    | {
        icon?: ReactElement | undefined;
        /** The actions of a second list, which this one opens. */
        items: readonly ItemAction[];
        inRow?: undefined;
        copies?: undefined;
        href?: undefined;
        movesFocus?: undefined;
      }
  );

/** The attribute of a row. Its value is the key. */
export const rowAttribute = 'data-nd-row';
/** A row has it while the toolbar is in it. */
export const usedAttribute = 'data-nd-row-used';
/** The part of a row that gets the toolbar. Without it, the row gets it. With `none`, the row has its buttons itself. */
export const toolsAttribute = 'data-nd-tools';
/** A button of the row that nobody sees. With the keyboard, the focus goes from it to the first button of the toolbar. */
export const wayAttribute = 'data-nd-way';

type ToolSize = 'tiny' | 'small';

export interface RowToolsProps {
  /** The element with the rows. */
  list: RefObject<HTMLElement | null>;
  /** The menu of all rows. A row gets `menu.area(key)`, and a button in it gets `menu.button(key)`. */
  menu: MenuLink;
  actionsOf: (key: string) => readonly ItemAction[];
  /** A few words before the buttons, for example the time of a message. `title` is their tip. */
  noteOf?: ((key: string) => { text: string; title?: string } | undefined) | undefined;
  size?: ToolSize | ((key: string) => ToolSize) | undefined;
  /** The button of the menu. `alone`: only if no action is in the row, because the row opens the same menu. */
  more?: 'always' | 'alone' | undefined;
  /** `target` is the button of the press, or the row for a press in its menu. */
  onAction: (value: string, key: string, target: HTMLElement | null) => void;
}

const row = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(`[${rowAttribute}]`) : null;

/** A list that scrolls below a pointer that rests brings no toolbar to each row on its way. */
const still = 120;
/**
 * A pointer that only goes past changes nothing in the page, also if it needs some time for a row. It gets the toolbar this time
 * after its last move up or down. A move to the side goes to the buttons, so it does not count.
 */
const rests = 60;
/** A pointer that moves up and down in one row, for example in a high message, gets it after this time. */
const longest = 300;
/** A hand is never completely still, in pixels. */
const shake = 3;

/** One toolbar. Its `place` is the element that goes from row to row. */
interface Bar {
  place: HTMLElement;
  at: 0 | 1;
  owner: HTMLElement | null;
  /** While the focus can be in the toolbar, its way is no stop. If it is one, Shift and Tab would not leave the row. */
  way?: { element: HTMLElement; tabIndex?: number } | undefined;
}

const hasFocus = ({ place }: Bar): boolean => place.contains(document.activeElement);
/** The person uses it with the keyboard. Firefox does not say it of a button that gets the focus back from a menu. */
const isByKey = (bar: Bar): boolean =>
  hasFocus(bar) && (lastInput.byKey || bar.place.querySelector(':focus-visible') !== null);
/** The menu of its button is open. The focus is in the menu, and comes back to the button. */
const hasMenu = ({ place }: Bar): boolean => place.querySelector('[aria-expanded="true"]') !== null;
const isUnderPointer = ({ owner }: Bar): boolean => owner?.matches(':hover') === true;

export function RowTools({
  list,
  menu,
  actionsOf,
  noteOf,
  size = 'small',
  more = 'always',
  onAction,
}: RowToolsProps): ReactElement | null {
  const words = useWords();
  const [keys, setKeys] = useState<readonly (string | undefined)[]>([]);
  const [copied, setCopied] = useState<{ key: string; value: string }>();
  const [bars] = useState(createBars);
  /** The bar that follows the pointer and the keyboard. */
  const now = useRef<Bar | undefined>(bars[0]);
  /** The bar that stays in its row, because the focus is in it and the pointer went to a different row. */
  const held = useRef<Bar>(undefined);
  const [entered, setEntered] = useState(0);
  const wasEntered = useRef(0);
  useLayoutEffect(() => {
    const isNew = entered !== wasEntered.current;
    wasEntered.current = entered;
    const bar = isNew ? bars.find(({ way }) => way?.element === document.activeElement) : undefined;
    const first = bar?.place.querySelector<HTMLElement>('button, a');
    if (!first || !bar?.way) return;
    bar.way.tabIndex ??= bar.way.element.tabIndex;
    bar.way.element.tabIndex = -1;
    first.focus({ preventScroll: true });
  }, [bars, entered]);

  const move = useCallback((bar: Bar, used: HTMLElement | null) => {
    const { place, owner, at } = bar;
    const part = used?.querySelector(`[${toolsAttribute}]`);
    const next = part?.getAttribute(toolsAttribute) === 'none' ? null : used;
    const to = next && (part ?? next);
    if (next === owner && (to === null || place.parentElement === to)) return;
    // The browser takes the focus from an element that moves, and gives it to nothing.
    if (hasFocus(bar)) {
      const [control] = [...(owner?.querySelectorAll<HTMLElement>('a, button') ?? [])];
      const back = control && !place.contains(control) ? control : place.closest<HTMLElement>('[tabindex]');
      back?.focus({ preventScroll: true });
    }
    owner?.removeAttribute(usedAttribute);
    if (bar.way?.tabIndex !== undefined) bar.way.element.tabIndex = bar.way.tabIndex;
    bar.way = undefined;
    next?.setAttribute(usedAttribute, '');
    bar.owner = next;
    setCopied(undefined);
    const key = next?.getAttribute(rowAttribute) ?? undefined;
    setKeys((old) => (at === 0 ? [key, old[1]] : [old[0], key]));
    // The same key can have a new element.
    if (to === null) place.remove();
    else to.append(place);
  }, []);

  /** Nobody uses the bar that stayed. */
  const letGo = useCallback(() => {
    const bar = held.current;
    held.current = undefined;
    if (bar) move(bar, null);
  }, [move]);

  useLayoutEffect(() => {
    const element = list.current;
    if (!element || !now.current) return undefined;
    watchInput();
    let scrolled = -Infinity;
    /** The row that gets the toolbar soon. */
    let next: HTMLElement | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let came = 0;
    let passed = 0;
    let last = { x: 0, y: 0 };
    const pass = ({ clientX: x, clientY: y }: PointerEvent): void => {
      const [side, down] = [Math.abs(x - last.x), Math.abs(y - last.y)];
      if (Math.max(side, down) <= shake) return;
      if (down > side) passed = performance.now();
      last = { x, y };
    };
    const stop = (): void => {
      clearTimeout(timer);
      element.removeEventListener('pointermove', pass);
      next = null;
    };
    const isMenuOpen = (): boolean => bars.some(hasMenu);
    /** The bar that the next row gets. A bar with the focus of a person who uses the keyboard stays where it is. */
    const free = (): Bar | undefined => {
      const bar = now.current;
      if (!bar || held.current || !isByKey(bar)) return bar;
      held.current = bar;
      now.current = bars.find((one) => one !== bar);
      return now.current;
    };
    const showNow = (used: HTMLElement | null): void => {
      stop();
      if (now.current) move(now.current, used);
    };
    /** For the pointer. In the row of the bar that stayed, that one is there. */
    const showAt = (used: HTMLElement | null): void => {
      stop();
      if (held.current?.owner?.isConnected === false) letGo();
      const bar = used === now.current?.owner ? now.current : free();
      if (bar) move(bar, used === held.current?.owner ? null : used);
    };
    const showNext = (): void => {
      const left = Math.min(passed + rests, came + longest) - performance.now();
      // A toolbar that comes between the two halves of a press takes the press from the row.
      if (left > 1 || next?.matches(':active')) timer = setTimeout(showNext, left > 1 ? left : rests);
      else if (next?.isConnected && !isMenuOpen()) showAt(next);
      else stop();
    };
    const showSoon = (used: HTMLElement | null, { clientX: x, clientY: y }: PointerEvent): void => {
      if (used && used === next) return;
      if (used === now.current?.owner) {
        showNow(used);
        return;
      }
      showAt(null);
      next = used;
      if (!used) return;
      came = performance.now();
      passed = came;
      last = { x, y };
      element.addEventListener('pointermove', pass, { passive: true });
      timer = setTimeout(showNext, rests);
    };
    const over = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse' || isMenuOpen()) return;
      const byKey = lastInput.byKey && element.contains(document.activeElement);
      if (event.type === 'pointerover' && (byKey || performance.now() - scrolled < still)) {
        // The page moved below the pointer. The next real move of the pointer looks again.
        element.addEventListener('pointermove', over, { passive: true, once: true });
        return;
      }
      showSoon(row(event.target), event);
    };
    const leave = (): void => {
      if (isMenuOpen()) return;
      showAt(null);
      // Without a pointer in the list, one bar is sufficient.
      if (held.current) {
        now.current = held.current;
        held.current = undefined;
      }
    };
    const focus = (event: FocusEvent): void => {
      if (!focusCameByKey()) return;
      const { target } = event;
      const used = row(target);
      if (!held.current || used !== held.current.owner) showNow(used);
      const bar = bars.find(({ owner }) => owner === used);
      if (!bar || !(target instanceof HTMLElement) || !target.hasAttribute(wayAttribute)) return;
      bar.way ??= { element: target };
      // The buttons come with the next drawing.
      setEntered((times) => times + 1);
    };
    const blur = (event: FocusEvent): void => {
      const to = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      // A row can be in a different one, for example a step in its turn.
      if (held.current && row(to) !== held.current.owner && !hasMenu(held.current)) letGo();
      // A copy without the clipboard of the browser takes the focus for a moment.
      if (element.contains(to) || isMenuOpen() || !now.current || isUnderPointer(now.current)) return;
      showNow(null);
    };
    const scroll = (): void => {
      scrolled = performance.now();
    };
    const passive = { passive: true };
    element.addEventListener('pointerover', over, passive);
    element.addEventListener('pointerleave', leave, passive);
    element.addEventListener('focusin', focus);
    element.addEventListener('focusout', blur);
    element.ownerDocument.addEventListener('scroll', scroll, { capture: true, passive: true });
    return () => {
      stop();
      element.removeEventListener('pointerover', over);
      element.removeEventListener('pointermove', over);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusin', focus);
      element.removeEventListener('focusout', blur);
      element.ownerDocument.removeEventListener('scroll', scroll, { capture: true });
      for (const { place, owner } of bars) {
        place.remove();
        owner?.removeAttribute(usedAttribute);
      }
    };
  }, [bars, letGo, list, move]);

  const run = async (action: ItemAction, own: string, button: HTMLElement | null): Promise<void> => {
    const at = button ?? list.current;
    const target =
      button ?? list.current?.querySelector<HTMLElement>(`[${rowAttribute}="${CSS.escape(own)}"]`);
    if (await runAction(action, at, words.copied, () => onAction(action.value, own, target ?? null)))
      setCopied({ key: own, value: action.value });
  };
  const contentOf = (key: string): ReactElement => {
    const note = noteOf?.(key);
    const all = actionsOf(key);
    const quick = all.filter(({ inRow }) => inRow);
    const own = typeof size === 'function' ? size(key) : size;
    return (
      <>
        {note === undefined ? null : (
          <span className="nd-row-tools-note nd" title={note.title}>
            {note.text}
          </span>
        )}
        <QuickButtons
          actions={quick}
          size={own}
          copied={copied?.key === key ? copied.value : undefined}
          onRun={(action, button) => void run(action, key, button)}
        />
        {all.length > 0 && (more === 'always' || quick.length === 0) ? (
          <IconButton
            size={own}
            label={words.moreActions}
            // In a narrow place, the words before the buttons are not in view.
            {...(note && { title: `${words.moreActions}\n${note.title ?? note.text}` })}
            {...menu.button(key)}
          >
            <MoreIcon />
          </IconButton>
        ) : null}
      </>
    );
  };
  return (
    <>
      {bars.map(({ place, at }) => {
        const key = keys[at];
        return key === undefined ? null : createPortal(contentOf(key), place, String(at));
      })}
      <SharedMenu
        menu={menu}
        onClosed={() => {
          // The person went to a different place with the press that closed it.
          if (held.current && !hasFocus(held.current)) letGo();
          const bar = now.current;
          if (bar && !hasFocus(bar) && !isUnderPointer(bar)) move(bar, null);
        }}
      >
        {(id) => menuCode.now()?.itemsFor(actionsOf(id), (action) => void run(action, id, null))}
      </SharedMenu>
    </>
  );
}

/** Copies the text of an action, or gives the press to the application. True if a text is copied now. */
async function runAction(
  action: ItemAction,
  at: HTMLElement | null,
  copied: string,
  onAction: () => void,
): Promise<boolean> {
  if (action.off !== undefined || action.href !== undefined) return false;
  if (action.copies === undefined) {
    onAction();
    return false;
  }
  if (!at) return false;
  const text = typeof action.copies === 'string' ? action.copies : action.copies();
  if (!(await copyText(text, at))) return false;
  announce(at, copied);
  return true;
}

/** One button for each action. */
function QuickButtons({
  actions,
  size,
  copied,
  onRun,
}: {
  actions: readonly ItemAction[];
  size: ToolSize;
  copied: string | undefined;
  onRun: (action: ItemAction, button: HTMLElement) => void;
}): ReactElement {
  const words = useWords();
  return (
    <>
      {actions.map((action) =>
        action.href !== undefined && action.off === undefined ? (
          <IconLink key={action.value} size={size} label={action.label} href={action.href}>
            {action.icon}
          </IconLink>
        ) : (
          <IconButton
            key={action.value}
            size={size}
            label={copied === action.value ? words.copied : action.label}
            {...offFor(action)}
            onClick={(event) => onRun(action, event.currentTarget)}
          >
            {copied === action.value ? <CheckIcon /> : action.icon}
          </IconButton>
        ),
      )}
    </>
  );
}

/** The buttons of one row that are always there, for a finger: a touch screen has no pointer that brings a toolbar. */
export function RowButtons({
  actions,
  onAction,
}: {
  actions: readonly ItemAction[];
  onAction: (value: string, target: HTMLElement) => void;
}): ReactElement {
  const words = useWords();
  const [copied, setCopied] = useState<string>();
  const run = async (action: ItemAction, button: HTMLElement): Promise<void> => {
    if (await runAction(action, button, words.copied, () => onAction(action.value, button)))
      setCopied(action.value);
  };
  return (
    <QuickButtons
      actions={actions}
      size="small"
      copied={copied}
      onRun={(action, button) => void run(action, button)}
    />
  );
}

const offFor = ({ off }: ItemAction): Off => (off === undefined ? {} : { disabled: true, reason: off });

function createBars(): readonly Bar[] {
  if (typeof document === 'undefined') return [];
  return ([0, 1] as const).map((at) => {
    const place = document.createElement('div');
    place.className = 'nd-row-tools nd';
    return { place, at, owner: null };
  });
}
