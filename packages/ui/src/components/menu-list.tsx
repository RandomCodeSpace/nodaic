'use client';

import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { boxOf, elementOf, type PopupAnchor } from './anchor.ts';
import { onPage } from './page-events.ts';
import { directionOf } from './direction.ts';
import { cx } from './cx.ts';
import { buttonAttribute, openAttribute } from './menu-attributes.ts';
import { actionMovesFocus, addLayer, goToStop, hasFocus, stopsOf } from './menu-control.ts';
import { HostContext, LayerContext, type MenuHost } from './menu-layer.ts';
import { place, type Wish } from './menu-place.ts';
import { isPhone, MenuPage, MenuSheet } from './menu-sheet.tsx';
import { byPointer, find, present, type Layer, type Opening } from './menu-start.ts';
import type { Shown } from './menu-state.ts';
import type { NativeProps } from './native-props.ts';
import { popupTarget } from './place-beside.ts';
import { finalOf, useBack, type FinalFocus } from './popup.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useReturn } from './use-return.ts';

/** The focus after a close */
export function giveFocus(
  back: Element | null,
  around: Element | null,
  finalFocus: FinalFocus['finalFocus'],
): void {
  const wished = finalOf(finalFocus);
  if (wished === false) return;
  const give = (): void => {
    const target =
      (typeof wished === 'function' ? wished() : wished?.current) ??
      present(back) ??
      (around?.isConnected ? around : null);
    if (target instanceof HTMLElement || target instanceof SVGElement) target.focus({ preventScroll: true });
  };
  if (!actionMovesFocus()) give();
  // The action moves the focus itself. If it does not, the focus must not stay nowhere.
  else
    setTimeout(() => {
      if (nothingHasFocus()) give();
    }, 50);
}

function nothingHasFocus(): boolean {
  return document.activeElement === null || document.activeElement === document.body;
}

export interface MenuPopupProps extends Omit<NativeProps<'div'>, 'children' | 'title'> {
  shown: Shown;
  opening: Opening;
  /** The value of the attribute of the button. */
  name?: string;
  /** The row of a submenu. */
  row?: RefObject<Element | null>;
  wish: Wish;
  /** What the menu stands at, if it is not the button. */
  anchor?: PopupAnchor | null | undefined;
  phone?: 'sheet' | undefined;
  /** The title of the sheet, or the name of the row of a submenu. */
  title?: ReactNode;
  target: ForwardedRef<HTMLDivElement>;
  /** A submenu has it from the menu around it. */
  host?: MenuHost;
  children: ReactNode;
}

/** The list of a menu, of a context menu and of a submenu. It is in the page only while it is open. */
export function MenuPopup({ opening, name, row, host: own, ...rest }: MenuPopupProps): ReactElement | null {
  const above = useContext(HostContext);
  const host = own ?? above;
  const [found, setFound] = useState<Element | null>(null);
  const control = opening.control ?? found;
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only the page knows the button
    if (!control) setFound(name === undefined ? (row?.current ?? null) : find(buttonAttribute, name));
  }, [control, name, row]);
  if (!control) return null;
  // A submenu in a sheet is a page of the same sheet.
  const sheet = rest.wish.side === 'beside' ? control.closest('.nd-menu-sheet') : null;
  return createPortal(
    <HostContext.Provider value={host}>
      <List {...rest} opening={opening} control={control} inSheet={sheet !== null} />
    </HostContext.Provider>,
    sheet ?? popupTarget(control, host?.container),
  );
}

function List({
  shown: { latestRef, lostRef },
  opening,
  control,
  wish,
  anchor,
  phone,
  title,
  inSheet,
  target,
  className,
  children,
  onKeyDown,
  ...rest
}: Omit<MenuPopupProps, 'name' | 'row' | 'host'> & { control: Element; inSheet: boolean }): ReactElement {
  const id = useId();
  // It stays what it is while it is open, also if the user turns the phone. So nothing in it is lost.
  const [asSheet] = useState(() => phone === 'sheet' && isPhone());
  const free = !asSheet && !inSheet;
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(list, target);
  const parent = useContext(LayerContext);
  // On a phone, the Back button closes the newest list first.
  useBack(true, () => void latestRef.current(null, 'back'));
  const layer = useRef<Layer | null>(null);
  const { leave, isBack } = useReturn();
  /** It closes after a hidden time. Then it takes no focus and reads no place. */
  const closesRef = useRef(false);
  const side = useRef<ReturnType<typeof place>>(undefined);
  const { point, area, start } = opening;
  const { side: wished, align } = wish;

  const update = useCallback(
    (again: boolean): void => {
      if (closesRef.current || !free || !box.current || !list.current || !control.isConnected) return;
      side.current = place(
        box.current,
        list.current,
        control,
        point,
        wished === 'beside' ? { side: wished } : { side: wished, align: align ?? 'start' },
        again ? side.current : undefined,
        boxOf(anchor),
      );
    },
    [free, control, point, wished, align, anchor],
  );

  useLayoutEffect(() => {
    const element = list.current;
    const around = box.current;
    if (!element || !around) return undefined;
    const own: Layer = {
      list: element,
      control,
      // A menu in the content of a different menu is a menu of its own.
      parent: wished === 'beside' ? (parent?.current ?? null) : null,
      change: (...next) => latestRef.current(...next),
    };
    layer.current = own;
    lostRef.current = false;
    // It was hidden for a time, and the person was at a different place.
    const wasHidden = isBack();
    closesRef.current = wasHidden !== false;
    if (wasHidden) {
      if (wasHidden === 'first') latestRef.current(null, 'outside');
      return undefined;
    }
    const remove = addLayer(own);
    // The code of the application does not draw the button again for this.
    if (area) control.setAttribute(openAttribute, '');
    else control.setAttribute('aria-expanded', 'true');
    if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby')) {
      const label = nameOf(control, area);
      if (label) element.setAttribute('aria-label', label);
    }
    return () => {
      leave();
      // In a sheet, the buttons of the head are not in the list.
      lostRef.current = hasFocus(own) || around.contains(document.activeElement) || nothingHasFocus();
      if (area) control.removeAttribute(openAttribute);
      else control.setAttribute('aria-expanded', 'false');
      remove();
      layer.current = null;
    };
  }, [control, area, latestRef, lostRef, parent, wished, leave, isBack]);

  // The stops ask if each item is drawn. So they come before the list gets its place, and the browser does its layout once.
  const stops = useRef<HTMLElement[]>([]);
  useLayoutEffect(() => {
    if (list.current && start !== 'nothing' && !closesRef.current) stops.current = stopsOf(list.current);
  }, [start]);

  // The content can have a new size, and the button a new place.
  useLayoutEffect(() => update(true));

  // Without dependencies, because the title and the items can change while the sheet is open.
  useLayoutEffect(() => {
    if (!free && box.current && list.current) hideSameLabel(box.current, list.current);
  });

  useLayoutEffect(() => {
    if (asSheet && box.current) box.current.dir = directionOf(control);
  }, [asSheet, control]);

  useLayoutEffect(() => {
    if (list.current && !closesRef.current) startFocus(list.current, start, stops.current);
  }, [start]);

  useEffect(() => {
    const size = new ResizeObserver(() => update(true));
    if (list.current) size.observe(list.current);
    // A field with the button in it grows with its words.
    const beside = elementOf(anchor);
    if (beside) size.observe(beside);
    const scroll = (event: Event): void => {
      if (!point && event.target instanceof Node && event.target.contains(control)) update(true);
    };
    const ends = [onPage('scroll', scroll), onPage('resize', () => update(false))];
    return () => {
      size.disconnect();
      for (const end of ends) end();
    };
  }, [update, control, point, anchor]);

  useScrollMark();

  const titleId = `${id}title`;
  const attributes = {
    ...rest,
    ref: joined,
    role: 'menu',
    tabIndex: -1,
    'data-nd-popup': 'menu',
    // The keys of a control in the menu are not for the page. A combination, such as Ctrl K, can be.
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>): void => {
      onKeyDown?.(event);
      if (!event.ctrlKey && !event.metaKey && !event.altKey) event.stopPropagation();
    },
  };
  const parts = {
    box,
    title,
    titleId,
    list: { 'aria-labelledby': titleId, ...attributes, className: cx('nd-menu', className) },
  };
  return (
    <LayerContext.Provider value={layer}>
      {asSheet ? (
        <MenuSheet {...parts}>{children}</MenuSheet>
      ) : inSheet ? (
        <MenuPage {...parts} onBack={() => void latestRef.current(null, 'press')}>
          {children}
        </MenuPage>
      ) : (
        <div ref={box} className="nd-positioner nd-menu-place nd" dir={directionOf(control)}>
          <div {...attributes} className={cx('nd-popup nd-menu', className)}>
            {children}
          </div>
        </div>
      )}
    </LayerContext.Provider>
  );
}

/** The label of the first group is not in view if it says the same as the title. It stays the name of the group. */
function hideSameLabel(box: HTMLElement, list: HTMLElement): void {
  const title = box.querySelector('.nd-modal-title')?.textContent.trim();
  const first = list.querySelector('.nd-menu-label, [role^=menuitem]');
  for (const label of list.querySelectorAll('.nd-menu-label'))
    label.toggleAttribute('data-same', label === first && label.textContent.trim() === title);
}

function nameOf(control: Element, area: boolean): string | undefined {
  const text = area ? undefined : (control.querySelector('.nd-menu-text') ?? control).textContent;
  return (control.getAttribute('aria-label') ?? text)?.trim();
}

function startFocus(list: HTMLElement, start: Opening['start'], stops: readonly HTMLElement[]): void {
  if (start === 'nothing') return;
  const [first] = stops;
  // A menu of choices starts at the present choice.
  const content = first?.closest('.nd-menu-content');
  const chosen =
    content || first?.getAttribute('role') === 'menuitemradio'
      ? stops.find(
          (stop) =>
            stop.matches('[role=menuitemradio]:is([aria-checked=true], :checked)') &&
            (!content || content.contains(stop)),
        )
      : undefined;
  if (chosen && start !== 'last') goToStop(list, chosen, start === 'list' ? byPointer : undefined);
  else if (start === 'list') list.focus(byPointer);
  else goToStop(list, start === 'first' ? first : stops.at(-1));
}
