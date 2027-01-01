'use client';

import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import type { PopupAnchor } from './anchor.ts';
import { ChoiceMenuList } from './choice-menu-list.tsx';
import { FieldContext } from './field-context.ts';
import { ChoiceMenuSettings, type ChoiceMenuSetting } from './choice-menu-settings.tsx';
import {
  ChoiceMenuSide,
  hasMarks,
  reasonLines,
  standsAbove,
  tell,
  type ChoiceMenuValues,
} from './choice-menu-values.tsx';
import { CloseButton } from './close-button.tsx';
import type { Name, Off, OpenablePopup, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { isRtl, useDirectionOf } from './direction.ts';
import { Floating } from './floating.tsx';
import { given } from './given.ts';
import { joinHandlers } from './join-handlers.ts';
import { Trigger } from './layer-place.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { useClosed, usePopup, type Closing, type FinalFocus, type Popup } from './popup.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { followPull, onPhone } from './window-place.ts';
import { Window } from './window.tsx';
import { withRef } from './with-ref.ts';

export type { ChoiceMenuSetting, ChoiceMenuValues };

export type ChoiceMenuOption<Value extends string = string, Label extends string = string> = {
  value: Value;
  /** The name. The search looks in it. */
  label: Name<Label>;
  /** A picture before the name. */
  icon?: ReactNode;
  /** A small mark directly after the name, for example a star. */
  mark?: ReactNode;
  /** Quiet words at the end, for example a price. The reason of an option that is off takes their place. */
  hint?: ReactNode;
  /** One or two sentences below the values of this option. */
  note?: ReactNode;
} & Off;

export interface ChoiceMenuGroup<Value extends string = string, Label extends string = string> {
  /** The title above the options. */
  label?: string;
  /** What the quiet words of the options mean, for example their unit. */
  hint?: string;
  /** What the group is, in the tip of a small "i" after its title. It opens with the pointer and with a press. */
  info?: ReactNode;
  options: readonly ChoiceMenuOption<Value, Label>[];
}

interface ChoiceMenuBase<Value extends string, Label extends string, Own extends string> extends Omit<
  NativeProps<'div'>,
  'title' | 'children' | 'role' | 'aria-label' | 'defaultValue'
> {
  /** The name of the menu, for a screen reader. */
  label: Name<Own>;
  /** The button that opens the menu, for example a `MenuButton`. */
  trigger: ReactElement;
  /** The words in the empty search, for example "Search printers". They are also its name. */
  searchLabel: string;
  /** The options. Keep the same array between two renders, so that a choice draws only what it changes. */
  groups: readonly ChoiceMenuGroup<Value, Label>[];
  /** The values that belong to an option, for example the paper of a printer. They stand beside the list, and on a phone below the option. */
  values?: (option: Value) => readonly ChoiceMenuValues[];
  /** A line below the list, for example with a `Link`. */
  foot?: ReactNode;
  /** Settings that belong to all options, below the two columns. */
  settings?: readonly ChoiceMenuSetting[];
  /**
   * The menu stands outside of this element, at its edges, and not at the button. Use it for a button in a field, so that the
   * menu never covers the words in the field.
   */
  anchor?: PopupAnchor | null;
  /** Where it opens. It goes to the other side if there is no room. */
  side?: 'top' | 'bottom';
  align?: 'start' | 'end';
}

export type ChoiceMenuProps<
  Value extends string = string,
  Label extends string = string,
  Own extends string = string,
> = ChoiceMenuBase<Value, Label, Own> & Valued<NoInfer<Value>> & OpenablePopup & Closing & FinalFocus;

/**
 * A choice from a list, with the values that belong to it, for example a printer with its paper and its quality. It stays
 * open after a choice, so that a person can set all of it.
 */
export const ChoiceMenu = withRef(function ChoiceMenu<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  {
    trigger,
    value,
    defaultValue,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    ...rest
  }: ChoiceMenuProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const state = usePopup({ open, defaultOpen, onOpenChange });
  useClosed(state.shown, onClosed);
  const button = useRef<HTMLElement>(null);
  const byTouch = useRef(false);
  const [own, setOwn] = useState(defaultValue);
  const chosen = value ?? own;
  const press = (touch: boolean): void => {
    byTouch.current = touch;
    if (state.shown) state.leave('press');
    else state.change(true, 'press');
  };
  return (
    <>
      <Trigger popup={id} shown={state.shown} onPress={press} target={button}>
        {trigger}
      </Trigger>
      {state.shown ? (
        <Opened
          {...rest}
          ref={ref}
          id={id}
          state={state}
          button={button}
          byTouch={byTouch}
          chosen={chosen}
          onChoose={(next) => {
            if (next === chosen) return;
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it comes from `groups`
            const known = next as Value;
            setOwn(known);
            onValueChange?.(known);
          }}
        />
      ) : null}
    </>
  );
});

interface OpenedProps extends Omit<ChoiceMenuBase<string, string, string>, 'trigger' | 'values'>, FinalFocus {
  id: string;
  state: Popup;
  button: RefObject<HTMLElement | null>;
  byTouch: RefObject<boolean>;
  chosen: string | undefined;
  onChoose: (value: string) => void;
  // As a method, because here an option is only a text.
  values?(this: void, option: string): readonly ChoiceMenuValues[];
}

/** A field with words. It keeps what a person types. */
const written = 'input:not([type=radio], [type=checkbox]), textarea, select, [contenteditable]';

/** It is in the page only while the menu is open, so a closed menu costs nothing. */
const Opened = withRef(function Opened(
  {
    id,
    state,
    button,
    byTouch,
    chosen,
    onChoose,
    label,
    searchLabel,
    groups,
    values,
    foot,
    settings,
    anchor,
    side,
    align,
    finalFocus,
    className,
    ...rest
  }: OpenedProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // It stays what it is while it is open, so nothing in it is lost.
  const [asSheet] = useState(() => typeof window !== 'undefined' && onPhone());
  const [direction, read] = useDirectionOf(button);
  useScrollMark();
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  /** The value of the option that the keys went to. The list can change while the menu is open. */
  const [moved, setMoved] = useState<string | null>(null);

  const options = groups.flatMap((group) => group.options);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = [...options.keys()].filter((at) => {
    const name = options[at]?.label.toLowerCase() ?? '';
    return words.every((word) => name.includes(word));
  });
  const chosenAt = options.findIndex((option) => option.value === chosen);
  const present = options[chosenAt];
  const movedAt = moved === null ? undefined : found.find((at) => options[at]?.value === moved);
  const active = movedAt ?? (words.length > 0 ? (found[0] ?? null) : null);
  const sets = present && values ? values(present.value) : [];
  const hasSide = values !== undefined || options.some(({ note }) => given(note));

  // If it is open from the start, its button came into the page together with it.
  useLayoutEffect(() => read(button.current), [read, button]);
  const [room] = useState(() => roomFor(groups, values));
  // A ref gets the element before each effect, and so before the first read of a size. All parts inherit these values, so a
  // later write would give all of them their styles again.
  const giveRoom = useCallback(
    (body: HTMLDivElement | null) => {
      for (const [name, value] of Object.entries(room))
        body?.style.setProperty(`--nd-cm-${name}`, String(value));
    },
    [room],
  );

  const choose = (at: number): void => {
    const option = options[at];
    if (option && !option.disabled) onChoose(option.value);
  };
  const setValue = (set: number, at: number): void => {
    const one = sets[set];
    const option = one?.options[at];
    if (option && !option.disabled && option.value !== one?.value) tell(one.onValueChange, option.value);
  };

  /** What a press or a key does on a row. The rows have no listeners of their own. */
  const take = (row: HTMLElement): void => {
    const at = Number(row.dataset['at']);
    const { set } = row.dataset;
    if (set !== undefined) {
      setValue(Number(set), at);
      return;
    }
    choose(at);
    setMoved(words.length > 0 && !asSheet ? (options[at]?.value ?? null) : null);
    // The values with the focus can go away now.
    if (!asSheet && inSide(document.activeElement)) (byTouch.current ? popup : field).current?.focus();
  };

  const move = (by: 1 | -1): void => {
    if (found.length === 0) return;
    const now = found.indexOf(active ?? chosenAt);
    const next = now < 0 ? (by === 1 ? 0 : -1) : (now + by) % found.length;
    setMoved(options[found.at(next) ?? -1]?.value ?? null);
  };

  const press = (event: KeyboardEvent<HTMLDivElement>): void => {
    const { key, target, nativeEvent, currentTarget } = event;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    // With the code 229, the key is for the letters that a person puts together.
    if (nativeEvent.isComposing || nativeEvent.keyCode === 229) return;
    if (!(target instanceof HTMLElement) || !currentTarget.contains(target)) return;
    const input = field.current;
    const row = rowOf(target);
    const [forward, backward] = isRtl(currentTarget)
      ? ['ArrowLeft', 'ArrowRight']
      : ['ArrowRight', 'ArrowLeft'];
    if (row) {
      const rows = [
        ...currentTarget.querySelectorAll<HTMLElement>(
          `.nd-cm-${row.dataset['set'] === undefined ? 'list' : 'side'} [data-at]`,
        ),
      ];
      const now = rows.indexOf(row);
      if (key === 'Enter' || key === ' ') {
        if (!event.repeat) take(row);
      } else if (key === 'ArrowDown') rows[(now + 1) % rows.length]?.focus();
      else if (key === 'ArrowUp') rows.at(now - 1)?.focus();
      else if (key === 'Home') rows[0]?.focus();
      else if (key === 'End') rows.at(-1)?.focus();
      else if (key === backward && !asSheet) input?.focus();
      else {
        if (isTyping(key)) goToEnd(input);
        return;
      }
    } else if (
      !asSheet &&
      !event.shiftKey &&
      (target === input || target === currentTarget || target.matches('.nd-cm-list'))
    ) {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        input?.focus();
        move(key === 'ArrowDown' ? 1 : -1);
      } else if (key === 'Enter') {
        if (active !== null && !event.repeat) choose(active);
      } else if (key === forward && isAtEnd(input, currentTarget)) {
        const stop = currentTarget.querySelector<HTMLElement>('.nd-cm-side [data-at][tabindex="0"]');
        if (!stop) return;
        stop.focus();
      } else {
        if (target !== input && isTyping(key)) goToEnd(input);
        return;
      }
    } else {
      // A space is a press on a switch or on a button.
      if (target !== input && key !== ' ' && isTyping(key) && !target.closest(written)) goToEnd(input);
      return;
    }
    event.preventDefault();
  };

  const handlers = {
    onKeyDown: press,
    onClick: ({ target }: MouseEvent<HTMLDivElement>) => {
      const row = rowOf(target);
      if (row) take(row);
    },
    // The focus stays in the search, and also its words.
    onMouseDown: (event: MouseEvent<HTMLDivElement>) => {
      const row = rowOf(event.target);
      if (row && row.dataset['set'] === undefined) event.preventDefault();
    },
  };
  const parts = {
    ...joinHandlers(rest, handlers),
    ref: joined,
    'aria-label': label,
    'data-one': hasSide ? undefined : '',
    finalFocus,
  };
  const content = (
    <>
      <div ref={giveRoom} className="nd-cm-body nd" data-side={hasSide && !asSheet ? '' : undefined}>
        {/* In a `Field`, its fault is not one of the search. */}
        <FieldContext.Provider value={null}>
          <ChoiceMenuList
            id={id}
            label={label}
            searchLabel={searchLabel}
            field={field}
            query={query}
            words={words}
            onQueryChange={(next) => {
              setQuery(next);
              setMoved(null);
            }}
            groups={groups}
            found={found}
            chosen={chosenAt}
            active={active}
            foot={foot}
            sets={asSheet ? sets : undefined}
          />
        </FieldContext.Provider>
        {hasSide && !asSheet ? <ChoiceMenuSide id={id} option={present} sets={sets} /> : null}
      </div>
      {settings && settings.length > 0 ? (
        <ChoiceMenuSettings id={id} settings={settings} wide={asSheet} />
      ) : null}
    </>
  );
  const start = (element: HTMLElement): HTMLElement => {
    showRow(element, chosenAt);
    // A field opens the keyboard of a phone.
    const isTouch = byTouch.current || matchMedia('(pointer: coarse)').matches;
    return (isTouch ? null : field.current) ?? element;
  };
  if (asSheet)
    return (
      <Window
        {...parts}
        kind="choice-menu"
        state={{ ...state, id, direction, read }}
        first={start}
        pull={followPull}
        className={cx('nd-sheet nd-menu-sheet nd-choice-menu', className)}
      >
        <div className="nd-modal-handle nd" aria-hidden="true" />
        {content}
        <CloseButton className="nd-cm-close nd" onClick={() => state.leave('close-button')} />
      </Window>
    );
  return (
    <Floating
      {...parts}
      id={id}
      kind="choice-menu"
      state={state}
      anchor={anchor ?? button}
      control={() => button.current}
      wish={{
        side: oneOf(side ?? 'bottom', ['top', 'bottom'], 'bottom'),
        align: oneOf(align ?? 'start', ['start', 'end'], 'start'),
        gap: 6,
      }}
      around="nd-positioner nd-popover-place"
      direction={direction}
      first={(element) => {
        // The menu is in view already, so the browser does not have to look for the place of the field.
        start(element).focus({ preventScroll: true });
        return false;
      }}
      className={cx('nd-popup nd-choice-menu', className)}
    >
      {content}
    </Floating>
  );
});

function rowOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>('.nd-cm-row') : null;
}

function inSide(element: Element | null): boolean {
  return (element?.closest('.nd-cm-side') ?? null) !== null;
}

function isTyping(key: string): boolean {
  return key.length === 1 || key === 'Backspace';
}

/** The browser then writes the letter of this key there. */
function goToEnd(input: HTMLInputElement | null): void {
  input?.focus();
  input?.setSelectionRange(input.value.length, input.value.length);
}

/** The next arrow key has no letter to go to, so it can go to the other column. */
function isAtEnd(input: HTMLInputElement | null, popup: HTMLElement): boolean {
  if (!input || input.value === '') return true;
  // Words of the other direction end at the other side.
  const sameWay = (getComputedStyle(input).direction === 'rtl') === isRtl(popup);
  return sameWay && input.selectionStart === input.value.length;
}

/** The chosen option is in view from the start, in the middle of a long list. */
function showRow(popup: HTMLElement, at: number): void {
  const list = popup.querySelector<HTMLElement>('.nd-cm-list');
  const row = list?.querySelector<HTMLElement>(`[data-at="${String(at)}"]`);
  if (!list || !row || row.offsetTop + row.offsetHeight <= list.clientHeight) return;
  list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
}

/**
 * How many lines the menu needs at most, for its styles. So its size does not change when the search finds less, or when
 * an option with fewer values is chosen.
 */
function roomFor(
  groups: OpenedProps['groups'],
  values: OpenedProps['values'],
): Record<'rows' | 'heads' | 'marks' | 'values' | 'sets' | 'above' | 'high' | 'reasons', number> {
  const room = {
    rows: groups.reduce((sum, { options }) => sum + options.length, 0),
    heads: groups.filter(({ label }) => given(label)).length,
    marks: groups.filter(({ label, info }) => given(label) && given(info)).length,
    values: 0,
    sets: 0,
    above: 0,
    high: 0,
    reasons: 0,
  };
  for (const { value } of values ? groups.flatMap(({ options }) => options) : []) {
    const sets = values?.(value) ?? [];
    const lines = sets.flatMap(({ options }) => options);
    if (lines.length + sets.length > room.values + room.sets)
      Object.assign(room, { values: lines.length, sets: sets.length });
    if (standsAbove(sets)) room.above = Math.max(room.above, sets.length);
    if (standsAbove(sets) && hasMarks(sets)) room.high = Math.max(room.high, sets.length);
    room.reasons = Math.max(
      room.reasons,
      lines.reduce((sum, line) => sum + reasonLines(line), 0),
    );
  }
  return room;
}
