'use client';

import { Fragment, useCallback, useRef, useState, type ReactElement, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { announce } from './announce.ts';
import { IconButton, IconLink } from './button.tsx';
import type { Off } from './closed-types.ts';
import { copyText } from './copy-text.ts';
import { CheckIcon, MoreIcon } from './icons.tsx';
import { focusCameByKey, lastInput, watchInput } from './last-input.ts';
import { MenuItem, MenuSeparator, MenuSubmenu } from './menu.tsx';
import { SharedMenu, type MenuLink } from './shared-menu.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

// A long list has one toolbar and one menu for all of its rows. The toolbar goes into the row that has the pointer or the
// focus. A row itself costs only an attribute, and the application says what a person can do only when somebody asks.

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
/** The part of a row that gets the toolbar. Without it, the row gets it. */
export const toolsAttribute = 'data-nd-tools';

export interface RowToolsProps {
  /** The element with the rows. */
  list: RefObject<HTMLElement | null>;
  /** The menu of all rows. A row gets `menu.area(key)`, and a button in it gets `menu.button(key)`. */
  menu: MenuLink;
  actionsOf: (key: string) => readonly ItemAction[];
  /** A few words before the buttons, for example the time of a message. */
  noteOf?: ((key: string) => string | undefined) | undefined;
  size?: 'tiny' | 'small' | undefined;
  /** The button of the menu. `alone`: only if no action is in the row, because the row opens the same menu. */
  more?: 'always' | 'alone' | undefined;
  onAction: (value: string, key: string) => void;
}

const row = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>(`[${rowAttribute}]`) : null;

/** A list that scrolls below a pointer that rests brings no toolbar to each row on its way. */
const still = 120;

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
  const [key, setKey] = useState<string>();
  const [copied, setCopied] = useState<string>();
  const [place] = useState(createPlace);
  const owner = useRef<HTMLElement | null>(null);

  const show = useCallback(
    (next: HTMLElement | null) => {
      const to = next?.querySelector(`[${toolsAttribute}]`) ?? next;
      if (next === owner.current && (to === null || place?.parentElement === to)) return;
      // The browser takes the focus from an element that moves, and gives it to nothing.
      if (place?.contains(document.activeElement)) {
        const [control] = [...(owner.current?.querySelectorAll<HTMLElement>('a, button') ?? [])];
        const back = control && !place.contains(control) ? control : place.closest<HTMLElement>('[tabindex]');
        back?.focus({ preventScroll: true });
      }
      owner.current?.removeAttribute(usedAttribute);
      next?.setAttribute(usedAttribute, '');
      owner.current = next;
      setCopied(undefined);
      setKey(next?.getAttribute(rowAttribute) ?? undefined);
      // The same key can have a new element.
      if (to === null) place?.remove();
      else if (place) to.append(place);
    },
    [place],
  );

  useLayoutEffect(() => {
    const element = list.current;
    if (!element || !place) return undefined;
    watchInput();
    let scrolled = -Infinity;
    /** A person uses it with the keyboard. After a press with the pointer, it follows the pointer. */
    const holdsFocus = (): boolean => place.querySelector(':focus-visible') !== null;
    const over = (event: PointerEvent): void => {
      if (event.pointerType !== 'mouse' || holdsFocus()) return;
      const byKey = lastInput.byKey && element.contains(document.activeElement);
      if (event.type === 'pointerover' && (byKey || performance.now() - scrolled < still)) {
        // The page moved below the pointer. The next real move of the pointer looks again.
        element.addEventListener('pointermove', over, { passive: true, once: true });
        return;
      }
      show(row(event.target));
    };
    const leave = (): void => {
      if (!holdsFocus()) show(null);
    };
    const focus = (event: FocusEvent): void => {
      if (focusCameByKey()) show(row(event.target));
    };
    const blur = (event: FocusEvent): void => {
      const stays = event.relatedTarget instanceof Node && element.contains(event.relatedTarget);
      // A copy without the clipboard of the browser takes the focus for a moment.
      if (!stays && owner.current?.matches(':hover') !== true) show(null);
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
      element.removeEventListener('pointerover', over);
      element.removeEventListener('pointermove', over);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusin', focus);
      element.removeEventListener('focusout', blur);
      element.ownerDocument.removeEventListener('scroll', scroll, { capture: true });
      place.remove();
      owner.current?.removeAttribute(usedAttribute);
    };
  }, [list, place, show]);

  const run = async (action: ItemAction, own: string, button: HTMLElement | null): Promise<void> => {
    if (action.off !== undefined || action.href !== undefined) return;
    if (action.copies === undefined) {
      onAction(action.value, own);
      return;
    }
    const at = button ?? list.current;
    if (!at) return;
    const text = typeof action.copies === 'string' ? action.copies : action.copies();
    if (!(await copyText(text, at))) return;
    announce(at, words.copied);
    setCopied(action.value);
  };
  const note = key === undefined ? undefined : noteOf?.(key);
  const quick = key === undefined ? [] : actionsOf(key).filter(({ inRow }) => inRow);
  return (
    <>
      {place && key !== undefined
        ? createPortal(
            <>
              {note === undefined ? null : <span className="nd-row-tools-note nd">{note}</span>}
              {quick.map((action) =>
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
                    onClick={(event) => void run(action, key, event.currentTarget)}
                  >
                    {copied === action.value ? <CheckIcon /> : action.icon}
                  </IconButton>
                ),
              )}
              {more === 'always' || quick.length === 0 ? (
                <IconButton size={size} label={words.moreActions} {...menu.button(key)}>
                  <MoreIcon />
                </IconButton>
              ) : null}
            </>,
            place,
          )
        : null}
      <SharedMenu menu={menu}>
        {(own) => itemsFor(actionsOf(own), (action) => void run(action, own, null))}
      </SharedMenu>
    </>
  );
}

function itemsFor(actions: readonly ItemAction[], run: (action: ItemAction) => void): ReactElement[] {
  return actions.map((action, at) => {
    const { value, label, icon, detail, hint, group, danger, items, href, movesFocus } = action;
    const look = { icon, detail, hint, ...offFor(action) };
    return (
      <Fragment key={value}>
        {group && at > 0 ? <MenuSeparator /> : null}
        {items ? (
          <MenuSubmenu {...look} label={label}>
            {() => itemsFor(items, run)}
          </MenuSubmenu>
        ) : (
          <MenuItem
            {...look}
            {...(href === undefined ? undefined : { href })}
            tone={danger ? 'danger' : 'neutral'}
            movesFocus={movesFocus === true}
            onClick={() => run(action)}
          >
            {label}
          </MenuItem>
        )}
      </Fragment>
    );
  });
}

const offFor = ({ off }: ItemAction): Off => (off === undefined ? {} : { disabled: true, reason: off });

function createPlace(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const place = document.createElement('div');
  place.className = 'nd-row-tools nd';
  return place;
}
