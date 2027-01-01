'use client';

// The list that `ChoiceList` and `ChoicePopup` share. The focus is in the field, or in the list itself.

import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { useScrollMark } from './use-scroll-mark.ts';
import { useFirst } from './use-first.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import { KeyHints } from './key-hints.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { Spinner } from './spinner.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useWords } from './words.tsx';

interface ChoiceBase<Value extends string, Label extends string> {
  /** A unique key. */
  value: Value;
  /** The name. The user can type its first letters to jump to it. */
  label: Name<Label>;
  /** A mark before the name, for example an icon or a `Dot`. */
  mark?: ReactNode;
  /** A text beside or below the name. */
  detail?: ReactNode;
  /**
   * Takes the place of the name and the detail, for example a name with a `Highlight`, or several lines. A screen reader
   * says only the `label`, so put all words that matter in it.
   */
  content?: ReactNode;
  /** A fact at the end of the row. */
  end?: ReactNode;
  /** The title of the group. */
  group?: string | undefined;
}

/** One row. A row that is off always says why. */
export type Choice<Value extends string = string, Label extends string = string> = ChoiceBase<Value, Label> &
  ({ disabled?: false | undefined; reason?: never } | { disabled: boolean; reason: string });

export interface ChoiceHint {
  /** The key, for example "Tab". A space is between two keys, for example "↑ ↓". */
  keys: string;
  /** What the key does. */
  label: string;
}

/** What each list of choices has. */
export interface ChoicesBase<Value extends string, Label extends string, Own extends string> extends Omit<
  NativeProps<'div'>,
  'title' | 'children' | 'role' | 'aria-label' | 'tabIndex' | 'autoFocus'
> {
  /** The name of the list, for a screen reader. */
  label: Name<Own>;
  /** The rows. For a long list, keep the same array between two renders. */
  options: readonly Choice<Value, Label>[];
  /** The user takes a row, or opens it. */
  onTake: (value: Value) => void;
  /** Backspace in the list, or in an empty field. */
  onBack?: (() => void) | undefined;
  /** A line above the rows, for example "3 results". A screen reader says a change of it. */
  title?: ReactNode;
  /** `below` puts the detail of each row on a second line. */
  detailPlace?: 'beside' | 'below';
  /** The application looks for rows. The rows that are there stay. */
  loading?: boolean;
  /** What the list says without rows. `null` says nothing. */
  empty?: ReactNode;
  /** A line below the rows. The reason of a highlighted row that is off takes its place. */
  note?: ReactNode;
  /** What is wrong, in the place of the note. */
  error?: ReactNode;
  /** The keys, below the rows. A touch screen does not show them. */
  hints?: readonly ChoiceHint[];
}

/** A row on top of the list with a field for a new name. */
export interface ChoiceNewName {
  /** The name of the field, for a screen reader. */
  label: string;
  /** The new name, or `null` if the user pressed Escape, wrote nothing or left the field. */
  onDone: (name: string | null) => void;
}

/** A ref to the field, or to a part with the field in it, for example an `InputGroup`. */
export type ChoiceField = RefObject<HTMLElement | null>;

type Kind = 'popup' | 'field' | 'own';

interface ChoicesProps extends Omit<ChoicesBase<string, string, string>, 'ref'> {
  /** Where the keys come from: a field with a popup, a field with a list in the page, or the list itself. */
  kind: Kind;
  root: ForwardedRef<HTMLDivElement>;
  element?: HTMLElement | null;
  onClose?: (() => void) | undefined;
  onClear?: (() => void) | undefined;
  numbered?: boolean | undefined;
  start?: string | undefined;
  current?: string | undefined;
  onHighlight?: ((value: string | null) => void) | undefined;
  arrow?: boolean | undefined;
  autoFocus?: boolean | undefined;
  newName?: ChoiceNewName | undefined;
  onConfirm?: ((value: string | null) => void) | undefined;
  /** The row that the application has chosen. */
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string | null) => void) | undefined;
}

const nothing: readonly never[] = [];
const many = 100;
const fieldSelector = 'input, textarea, [contenteditable]';

/**
 * The element of a ref. A list for a field that is in the page already must hear the next key, so it reads the ref before
 * the browser draws. The second effect is for a field that comes after the list in the page.
 */
export function useElementOf<Target extends object = HTMLElement>(
  field: RefObject<Target | null> | undefined,
): Target | null {
  const [element, setElement] = useState<Target | null>(null);
  // oxlint-disable-next-line react/set-state-in-effect -- React does not say when a ref changes, and the same element again draws nothing
  const look = (): void => setElement(field?.current ?? null);
  useLayoutEffect(look);
  useEffect(look);
  return element;
}

export function fieldIn(element: HTMLElement | null | undefined): HTMLElement | null {
  if (!element || element.matches(fieldSelector)) return element ?? null;
  return element.querySelector<HTMLElement>(fieldSelector);
}

/** The text of a field, or `null` for one that has no value of its own. */
function textIn(field: HTMLElement | null): string | null {
  return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : null;
}

/** True while an input method makes a character. Safari ends it before the key, and only the code 229 shows it. */
function composes(event: globalThis.KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

/** Sets an attribute of the field while the list needs it, and then gives the old one back. */
function useAttribute(element: HTMLElement | null, name: string, value: string | undefined): void {
  useLayoutEffect(() => {
    if (!element || value === undefined) return undefined;
    const old = element.getAttribute(name);
    element.setAttribute(name, value);
    return () => {
      if (old === null) element.removeAttribute(name);
      else element.setAttribute(name, old);
    };
  }, [element, name, value]);
}

/** An id has no space. */
function idOf(list: string, value: string): string {
  return `${list}-${value.replaceAll(/[\s%]/g, (letter) => `%${String(letter.charCodeAt(0))}`)}`;
}

/** Shows a row that is out of the box of the list. */
function reveal(list: HTMLElement, row: HTMLElement): void {
  const box = list.getBoundingClientRect();
  const { top, bottom } = row.getBoundingClientRect();
  if (top < box.top) list.scrollTop -= box.top - top;
  else if (bottom > box.bottom) list.scrollTop += bottom - box.bottom;
}

/** Puts a row in the middle of the box of the list. The page around it does not move. */
function center(list: HTMLElement, row: HTMLElement): void {
  const box = list.getBoundingClientRect();
  const { top, height } = row.getBoundingClientRect();
  list.scrollTop += top + height / 2 - (box.top + box.height / 2);
}

export function Choices({
  kind,
  root,
  element = null,
  label,
  options: given,
  onTake,
  onBack,
  onClose,
  onClear,
  onConfirm,
  title,
  detailPlace = 'beside',
  loading = false,
  empty,
  note,
  error,
  hints,
  numbered = false,
  start,
  current,
  onHighlight,
  arrow = false,
  autoFocus = false,
  newName,
  value,
  defaultValue = null,
  onValueChange,
  className,
  onMouseDown,
  ...rest
}: ChoicesProps): ReactElement {
  useScrollMark();
  const words = useWords();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const own = kind === 'own';
  const field = fieldIn(element);

  const options = given ?? nothing;
  const groups = useMemo(() => {
    const result = new Map<string, Choice[]>();
    for (const option of options) {
      const name = option.group ?? '';
      const group = result.get(name);
      if (group) group.push(option);
      else result.set(name, [option]);
    }
    let first = 0;
    return [...result].map(([name, group]) => {
      first += group.length;
      return { name, group, first: first - group.length };
    });
  }, [options]);
  // The rows of a group are together, so this is the order that the user sees.
  const rows = useMemo(() => groups.flatMap(({ group }) => group), [groups]);

  // A field always has a highlighted row: the first one, until the user moves.
  const [moved, setMoved] = useState<string | null>(own ? defaultValue : null);
  // `start` is for the complete list. For a text, the first result is the best one.
  const [typed, setTyped] = useState(false);
  const wanted = own && value !== undefined ? value : (moved ?? (typed ? null : start) ?? null);
  const found = wanted === null ? -1 : rows.findIndex((option) => option.value === wanted);
  const at = found < 0 && !own ? 0 : found;
  const active = rows[at];
  const activeId = active && idOf(id, active.value);
  const refusal = active?.disabled ? active.reason : undefined;

  const highlight = useRef(onHighlight);
  useLayoutEffect(() => {
    highlight.current = onHighlight;
  });
  const highlighted = active?.value ?? null;
  useLayoutEffect(() => highlight.current?.(highlighted), [highlighted]);

  const byKey = useRef(false);
  const move = (next: Choice | undefined, key: boolean): void => {
    if (!next) return;
    byKey.current = key;
    if (next.value === active?.value) return;
    setMoved(next.value);
    onValueChange?.(next.value);
  };
  const take = (option: Choice | undefined): void => {
    if (option && !option.disabled) onTake(option.value);
  };
  const reset = (hasText: boolean): void => {
    setMoved(null);
    setTyped(hasText);
    // Also if the first row is highlighted: the user can have turned the wheel.
    if (list.current) list.current.scrollTop = 0;
  };

  useLayoutEffect(() => {
    const row = activeId ? document.getElementById(activeId) : null;
    const key = byKey.current;
    byKey.current = false;
    if (!list.current || !row) return;
    // The title of the first group is above the first row.
    if (at === 0 && (key || !own)) list.current.scrollTop = 0;
    if (key) row.scrollIntoView({ block: 'nearest' });
    else if (own) reveal(list.current, row);
    // The user must see the row that is highlighted from the start.
    else if (at > 0 && moved === null) center(list.current, row);
  }, [activeId, at, own, moved]);

  const letters = useRef({ text: '', time: 0 });
  /** The next row that starts with what the user types. */
  const jump = (letter: string): void => {
    const now = performance.now();
    const before = now - letters.current.time < 700 ? letters.current.text : '';
    const lower = letter.toLocaleLowerCase();
    // The same letter again goes to the next name with it.
    const text = before === lower ? lower : before + lower;
    letters.current = { text, time: now };
    const from = text.length > 1 ? Math.max(at, 0) : at + 1;
    const order = [...rows.slice(from), ...rows.slice(0, from)];
    move(
      order.find((option) => option.label.toLocaleLowerCase().startsWith(text)),
      true,
    );
  };

  /** Returns true if the key was for the list. */
  const press = (event: globalThis.KeyboardEvent): boolean => {
    const { key } = event;
    if (composes(event)) return false;
    const plain = !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
    const last = rows.length - 1;

    if (own) {
      if (key === 'Enter' && (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey) {
        if (!onConfirm) return false;
        if (!active?.disabled) onConfirm(active?.value ?? null);
        return true;
      }
      if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // A space can be in a name, but no name starts with it.
        if (key !== ' ' || performance.now() - letters.current.time < 700) jump(key);
        return true;
      }
      if (!plain) return false;
      if (key === 'ArrowDown') move(rows[Math.min(at + 1, last)], true);
      else if (key === 'ArrowUp') move(rows[at < 0 ? last : Math.max(at - 1, 0)], true);
      else if (key === 'Home') move(rows[0], true);
      else if (key === 'End') move(rows[last], true);
      else if (key === 'Enter' && active) take(active);
      else if (key === 'Backspace' && onBack) onBack();
      else return false;
      return true;
    }

    if (numbered && event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
      // On a Mac, Alt with a digit writes a different character.
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
      const option = digit ? rows[Number(digit) - 1] : undefined;
      if (!option) return false;
      move(option, true);
      take(option);
      return true;
    }
    if (!plain) return false;
    const text = textIn(field);
    if (key === 'Escape' && kind === 'popup') onClose?.();
    else if (key === 'Escape' && onClear && text) {
      reset(false);
      onClear();
    } else if (key === 'Backspace' && onBack && text === '') onBack();
    else if (!active) return false;
    else if (key === 'ArrowDown') move(rows[at === last ? 0 : at + 1], true);
    else if (key === 'ArrowUp') move(rows[at === 0 ? last : at - 1], true);
    else if (key === 'Enter' || (key === 'Tab' && kind === 'popup')) take(active);
    else return false;
    return true;
  };

  const box = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(box, root);
  const latest = useRef({ press, reset, onClose });
  useLayoutEffect(() => {
    latest.current = { press, reset, onClose };
  });
  // The listeners are on the field itself. So the list gets a key before the application, and before a dialog.
  useLayoutEffect(() => {
    if (!field) return undefined;
    const down = (event: globalThis.KeyboardEvent): void => {
      if (event.defaultPrevented || !latest.current.press(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const input = (): void => latest.current.reset(textIn(field) !== '');
    const leave = ({ relatedTarget }: FocusEvent): void => {
      // A different window has the focus, and the field gets it back.
      if (document.activeElement === field) return;
      if (relatedTarget instanceof Node && box.current?.contains(relatedTarget)) return;
      latest.current.onClose?.();
    };
    field.addEventListener('keydown', down);
    field.addEventListener('input', input);
    field.addEventListener('focusout', leave);
    return () => {
      field.removeEventListener('keydown', down);
      field.removeEventListener('input', input);
      field.removeEventListener('focusout', leave);
    };
  }, [field]);

  const popup = kind === 'popup' || undefined;
  useAttribute(field, 'role', own ? undefined : 'combobox');
  useAttribute(field, 'aria-expanded', own ? undefined : String(popup ?? active !== undefined));
  useAttribute(field, 'aria-haspopup', popup && 'listbox');
  useAttribute(field, 'aria-autocomplete', own ? undefined : 'list');
  useAttribute(field, 'aria-controls', popup || active ? id : undefined);
  useAttribute(field, 'aria-activedescendant', activeId);

  const naming = own && newName !== undefined;
  const wasNaming = useRef(autoFocus);
  useLayoutEffect(() => {
    // The field of a new name went away with the focus.
    const lost = document.activeElement === document.body || document.activeElement === null;
    if (own && !naming && wasNaming.current !== naming && (lost || autoFocus)) list.current?.focus();
    wasNaming.current = naming;
  }, [naming, own, autoFocus]);

  const rowOf = (target: EventTarget): Choice | undefined => {
    const row = target instanceof Element ? target.closest('.nd-pick') : null;
    return row ? rows.find((option) => idOf(id, option.value) === row.id) : undefined;
  };
  // A list that changes below the pointer also sends events. Only a new place is a movement.
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const over = (event: PointerEvent): void => {
    // Some browsers give no place on the screen.
    const { clientX: x, clientY: y } = event;
    const last = pointer.current;
    pointer.current = { x, y };
    if (last && (last.x !== x || last.y !== y)) move(rowOf(event.target), false);
  };
  const click = (event: MouseEvent): void => {
    const option = rowOf(event.target);
    if (!option) return;
    move(option, false);
    if (!own) {
      take(option);
      return;
    }
    // The second press of a double press on the arrow could open a row of the next list.
    const onArrow = event.target instanceof Element && event.target.closest('.nd-pick-arrow') !== null;
    if (onArrow ? event.detail < 2 : event.detail === 2) take(option);
  };

  const place = oneOf(detailPlace, ['beside', 'below'] as const, 'beside');
  const line = refusal ?? error ?? note;
  // The line keeps its place, so that the rows do not move below the pointer.
  const hasLine = Boolean(line) || rows.some((option) => option.disabled);
  const message = loading ? words.loading : error ? null : empty === undefined ? words.noMatch : empty;

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only keeps the focus in the field
    <div
      {...rest}
      ref={joined}
      className={cx('nd-choices', className)}
      data-kind={kind}
      data-nd-popup={kind === 'popup' ? 'choices' : undefined}
      data-loading={loading && rows.length === 0 ? '' : undefined}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        if (!own) event.preventDefault();
      }}
    >
      {title === undefined ? null : (
        <div className="nd-choices-title nd">
          <output className="nd-part nd">{title}</output>
          {loading && rows.length > 0 ? <Spinner /> : null}
        </div>
      )}
      {naming ? <NewName {...newName} /> : null}
      <div className="nd-choices-room nd">
        {title === undefined && loading && rows.length > 0 ? (
          <span className="nd-choices-busy nd">
            <Spinner />
          </span>
        ) : null}
        <div
          ref={list}
          id={id}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `select` cannot have this content
          role="listbox"
          aria-label={label}
          aria-busy={loading || undefined}
          aria-activedescendant={own ? activeId : undefined}
          tabIndex={own ? 0 : -1}
          className={kind === 'popup' ? 'nd-choices-list nd-scroll-fade nd' : 'nd-choices-list nd'}
          data-many={rows.length > many ? '' : undefined}
          onClick={click}
          onPointerMove={own ? undefined : over}
          onKeyDown={
            own
              ? (event: KeyboardEvent) => {
                  if (event.defaultPrevented || !press(event.nativeEvent)) return;
                  event.preventDefault();
                  event.stopPropagation();
                }
              : undefined
          }
        >
          {groups.map(({ name, group, first }) => {
            const all = group.map((option, index) => (
              <Line
                key={option.value}
                id={idOf(id, option.value)}
                option={option}
                highlighted={option === active}
                place={place}
                own={own}
                current={option.value === current}
                arrow={arrow}
                digit={numbered && first + index < 9 ? first + index + 1 : undefined}
              />
            ));
            if (name === '') return all;
            const titleId = `${id}group${String(first)}`;
            return (
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a list box permits only this
              <div key={`group ${name}`} role="group" aria-labelledby={titleId} className="nd-part nd">
                <div id={titleId} role="presentation" className="nd-choices-group nd">
                  {name}
                </div>
                {all}
              </div>
            );
          })}
        </div>
        <output className="nd-choices-empty nd">
          {rows.length > 0 || !message ? null : (
            <>
              {loading ? <Spinner /> : null}
              <span className="nd-part nd">{message}</span>
            </>
          )}
        </output>
      </div>
      {hasLine ? (
        <output className="nd-choices-note nd" data-error={!refusal && error ? '' : undefined}>
          {line}
        </output>
      ) : null}
      {hints?.length ? (
        <div className="nd-choices-hints nd">
          <KeyHints hints={hints} />
        </div>
      ) : null}
    </div>
  );
}

interface LineProps {
  id: string;
  option: Choice;
  highlighted: boolean;
  place: 'beside' | 'below';
  own: boolean;
  current: boolean;
  arrow: boolean;
  digit: number | undefined;
}

/** A move of the highlight draws two rows, also in a list with thousands of them. */
const Line = memo(function Line({
  id,
  option,
  highlighted,
  place,
  own,
  current,
  arrow,
  digit,
}: LineProps): ReactElement {
  const { label, mark, detail, content, end, disabled } = option;
  const two = content === undefined && detail !== undefined && place === 'below';
  return (
    <div
      id={id}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an `option` cannot have this content
      role="option"
      // In a list with the focus, a press on a row must give the focus to the list.
      tabIndex={own ? undefined : -1}
      aria-selected={highlighted}
      aria-disabled={disabled || undefined}
      aria-current={current || undefined}
      // The content of the application can have marks and numbers that make no name.
      aria-label={content === undefined ? undefined : label}
      aria-keyshortcuts={digit ? `Alt+${String(digit)}` : undefined}
      className="nd-row nd-pick nd"
      data-highlighted={highlighted ? '' : undefined}
      data-two={two ? '' : undefined}
    >
      <div className="nd-row-main nd">
        {mark === undefined ? null : <span className="nd-row-mark nd">{mark}</span>}
        {content === undefined ? (
          <span className={two ? 'nd-pick-lines nd' : 'nd-pick-text nd'}>
            <span className="nd-row-title nd">{label}</span>
            {detail === undefined ? null : <span className="nd-row-detail nd">{detail}</span>}
          </span>
        ) : (
          <div className="nd-pick-content nd">{content}</div>
        )}
        {end === undefined ? null : <span className="nd-row-end nd">{end}</span>}
        {current ? <span className="nd-check nd" /> : null}
        {digit ? (
          <span className="nd-pick-digit nd" aria-hidden="true">
            {digit}
          </span>
        ) : null}
        {arrow ? (
          <span className="nd-pick-arrow nd">
            <ChevronRightIcon />
          </span>
        ) : null}
      </div>
    </div>
  );
}, same);

/** An application often makes its options again for each render. Then only the values count. */
function same(before: LineProps, after: LineProps): boolean {
  return equal(before, after, (name) => name === 'option') && equal(before.option, after.option);
}

function equal<Value extends object>(a: Value, b: Value, skip?: (name: string) => boolean): boolean {
  if (a === b) return true;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only to compare the values
  const [first, second] = [a, b] as unknown as Record<string, unknown>[];
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)]))
    if (!skip?.(name) && first?.[name] !== second?.[name]) return false;
  return true;
}

function NewName({ label, onDone }: ChoiceNewName): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  /** The application has the name. It can keep the field, for example to show a fault. */
  const sent = useRef(false);
  const isFirst = useFirst();
  useLayoutEffect(() => {
    if (isFirst()) input.current?.focus();
  }, [isFirst]);
  const done = (name: string | null): void => {
    if (sent.current) return;
    sent.current = true;
    onDone(name === '' ? null : name);
  };
  return (
    <div className="nd-row nd-pick-name nd">
      <div className="nd-row-main nd">
        <input
          ref={input}
          className="nd-row-input nd"
          aria-label={label}
          spellCheck={false}
          autoComplete="off"
          onChange={() => {
            sent.current = false;
          }}
          onBlur={() => {
            if (document.activeElement !== input.current) done(null);
          }}
          onKeyDown={(event) => {
            if (composes(event.nativeEvent)) return;
            if (event.key === 'Enter') done(event.currentTarget.value.trim());
            else if (event.key === 'Escape') {
              sent.current = false;
              done(null);
            } else return;
            event.preventDefault();
            event.stopPropagation();
          }}
        />
      </div>
    </div>
  );
}
