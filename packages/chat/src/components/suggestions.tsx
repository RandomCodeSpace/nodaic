'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { usePortalContainer } from '@nodaic/ui';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import type { NativeProps } from '@nodaic/ui';

export interface SuggestionOption<Value extends string = string> {
  value: Value;
  label: string;
  /** A short text at the end of the line. */
  detail?: string;
  /** What replaces the typed word. Without it, the character and the value, for example `@ada`. */
  text?: string;
}

export interface SuggestionTrigger<Value extends string = string, Char extends string = string> {
  /** The character that opens the list, for example `/` or `@`. */
  char: Char;
  /** The name of the list. */
  label: string;
  options: readonly SuggestionOption<Value>[];
}

/** The value and its character. If the character is `/`, the value is one of the options of `/`. */
type Choice<Trigger extends SuggestionTrigger> = Trigger extends SuggestionTrigger
  ? [value: Trigger['options'][number]['value'], char: Trigger['char']]
  : never;

export interface SuggestionsProps<Trigger extends SuggestionTrigger = SuggestionTrigger> extends Omit<
  NativeProps<'div'>,
  'onSelect'
> {
  /** @shown readonly SuggestionTrigger[] */
  triggers: readonly Trigger[];
  /** @shown (value: string, char: string) => void */
  onSelect?: (...choice: Choice<Trigger>) => void;
  /**
   * The word after the character, or null when the list closes. Use it to load options.
   * @shown (query: string | null, char: string) => void
   */
  onQueryChange?: (query: string | null, char: Trigger['char']) => void;
}

interface Open {
  char: string;
  /** Where the character is in the text. */
  at: number;
  query: string;
}

// What makes a line of text in a text area break where it breaks.
const copied = [
  'box-sizing',
  'width',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant',
  'font-stretch',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-indent',
  'text-transform',
  'tab-size',
  'direction',
  'overflow-wrap',
  'word-break',
];

/** Where the character `at` is in the window. The browser has no function for a text area. */
function place(area: HTMLTextAreaElement, at: number): { x: number; top: number; bottom: number } {
  const style = getComputedStyle(area);
  const copy = document.createElement('div');
  for (const name of copied) copy.style.setProperty(name, style.getPropertyValue(name));
  copy.style.setProperty('position', 'fixed');
  copy.style.setProperty('visibility', 'hidden');
  copy.style.setProperty('white-space', 'pre-wrap');
  copy.style.setProperty('inset', '0 auto auto 0');
  copy.textContent = area.value.slice(0, at);
  const mark = document.createElement('span');
  mark.textContent = area.value.slice(at) || '.';
  copy.append(mark);
  document.body.append(copy);
  const box = area.getBoundingClientRect();
  const line = mark.getClientRects()[0] ?? mark.getBoundingClientRect();
  const rtl = style.direction === 'rtl';
  const result = {
    x: box.left + (rtl ? line.right : line.left) - area.scrollLeft,
    top: box.top + line.top - area.scrollTop,
    bottom: box.top + line.bottom - area.scrollTop,
  };
  copy.remove();
  return result;
}

function read(area: HTMLTextAreaElement, chars: readonly string[]): Open | null {
  const caret = area.selectionStart;
  if (caret !== area.selectionEnd) return null;
  const typed = /\S*$/.exec(area.value.slice(0, caret))?.[0] ?? '';
  // A word can start after a bracket or a quotation mark, for example `(@ada`.
  for (const word of [typed, typed.replace(/^[\p{Ps}\p{Pi}"'¿¡]+/u, '')]) {
    // An empty character would open the list in each word.
    const char = chars.find((item) => item !== '' && word.startsWith(item));
    if (char !== undefined) return { char, at: caret - word.length, query: word.slice(char.length) };
  }
  return null;
}

/**
 * Put it around a `Composer`, or around a text area of your own. When the user types one of the
 * characters at the start of a word, a list opens at that word. The arrow keys move in it, Enter or
 * Tab selects, and Escape closes it.
 */
export const Suggestions = withRef(function Suggestions<const Trigger extends SuggestionTrigger>(
  { triggers, onSelect, onQueryChange, className, children, ...rest }: SuggestionsProps<Trigger>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const container = usePortalContainer();
  const area = useRef<HTMLTextAreaElement | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [active, setActive] = useState(0);

  const trigger = open ? triggers.find((item) => item.char === open.char) : undefined;
  const query = open?.query.toLowerCase() ?? '';
  const options =
    trigger?.options.filter(
      (option) => option.label.toLowerCase().includes(query) || option.value.toLowerCase().includes(query),
    ) ?? [];
  const index = Math.min(active, options.length - 1);
  const shown = open !== null && options.length > 0;

  // The text area is not a part of this component, so it gets its attributes here.
  useEffect(() => {
    const element = area.current;
    if (!element || !shown) return undefined;
    element.setAttribute('aria-autocomplete', 'list');
    element.setAttribute('aria-controls', id);
    element.setAttribute('aria-activedescendant', `${id}-${String(index)}`);
    return () => {
      element.removeAttribute('aria-autocomplete');
      element.removeAttribute('aria-controls');
      element.removeAttribute('aria-activedescendant');
    };
  }, [id, index, shown]);

  const update = (next: Open | null): void => {
    if (next?.query !== open?.query || next?.char !== open?.char) {
      setActive(0);
      const char = next?.char ?? open?.char;
      if (char !== undefined) onQueryChange?.(next?.query ?? null, char);
    }
    setOpen(next);
  };

  const look = (event: SyntheticEvent): void => {
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    area.current = event.target;
    update(
      read(
        event.target,
        triggers.map((item) => item.char),
      ),
    );
  };

  const select = (option: SuggestionOption): void => {
    const element = area.current;
    if (!element || !open) return;
    const text = option.text ?? `${open.char}${option.value}`;
    element.setRangeText(text === '' ? '' : `${text} `, open.at, element.selectionStart, 'end');
    // React reads the new text from this event, as after a key.
    element.dispatchEvent(new Event('input', { bubbles: true }));
    update(null);
    // The option comes from the list of this character.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    onSelect?.(...([option.value, open.char] as Choice<Trigger>));
  };

  const key = (event: KeyboardEvent): void => {
    // An input method uses the same keys for its own list.
    if (!shown || event.nativeEvent.isComposing || event.keyCode === 229) return;
    const option = options[index];
    if (event.key === 'ArrowDown') setActive((index + 1) % options.length);
    else if (event.key === 'ArrowUp') setActive((index + options.length - 1) % options.length);
    else if ((event.key === 'Enter' || event.key === 'Tab') && option && !event.shiftKey) select(option);
    else if (event.key === 'Escape') update(null);
    else return;
    // The composer must not send the message, and the caret must not move.
    event.preventDefault();
    event.stopPropagation();
  };

  const moved = (event: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) look(event);
  };

  const blur = (event: FocusEvent): void => {
    if (event.target === area.current) update(null);
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- it only hears the events of the text area in it
    <div
      {...rest}
      ref={ref}
      className={cx('nd-suggestions', className)}
      onInput={look}
      onClick={look}
      onKeyUp={moved}
      onKeyDownCapture={key}
      onBlur={blur}
    >
      {children}
      {shown && trigger && area.current
        ? createPortal(
            <List
              id={id}
              label={trigger.label}
              options={options}
              active={index}
              area={area.current}
              at={open.at}
              onActive={setActive}
              onSelect={select}
            />,
            container ?? document.body,
          )
        : null}
    </div>
  );
});

interface ListProps {
  id: string;
  label: string;
  options: readonly SuggestionOption[];
  active: number;
  area: HTMLTextAreaElement;
  at: number;
  onActive: (index: number) => void;
  onSelect: (option: SuggestionOption) => void;
}

// The list is a component of its own, because the server must not see its layout effect.
function List({ id, label, options, active, area, at, onActive, onSelect }: ListProps): ReactElement {
  const list = useRef<HTMLDivElement>(null);
  const pointer = useRef('');

  // The position is set through the style object. A content policy permits that, but no attribute.
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return undefined;
    const move = (): void => {
      const { x, top, bottom } = place(area, at);
      const { width, height } = element.getBoundingClientRect();
      const rtl = getComputedStyle(area).direction === 'rtl';
      const left = Math.max(8, Math.min(rtl ? x - width : x, window.innerWidth - width - 8));
      // Above the word, because a composer is at the bottom. Below it if there is no room.
      const above = top - height - 6;
      element.style.left = `${String(left)}px`;
      element.style.top = `${String(above >= 8 ? above : bottom + 6)}px`;
    };
    move();
    // The size of the list changes with its options.
    const observer = new ResizeObserver(move);
    observer.observe(element);
    window.addEventListener('resize', move);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', move);
    };
  }, [area, at]);

  useEffect(() => {
    list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <div
      ref={list}
      id={id}
      className="nd-suggestions-list nd"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a select cannot stay open below a text area that has the focus
      role="listbox"
      aria-label={label}
      // The focus stays in the text area, also after a press on the scroll bar.
      onPointerDown={(event) => {
        event.preventDefault();
      }}
    >
      {options.map((option, index) => (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- the keys are in the text area, which keeps the focus
        <div
          key={option.value}
          id={`${id}-${String(index)}`}
          className="nd-suggestion nd"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an option element needs a select
          role="option"
          tabIndex={-1}
          aria-selected={index === active}
          onPointerMove={(event) => {
            // A list that opens below a pointer at rest gets this event too. Only a real move selects.
            const where = `${String(event.clientX)} ${String(event.clientY)}`;
            if (pointer.current !== '' && pointer.current !== where && index !== active) onActive(index);
            pointer.current = where;
          }}
          onClick={() => {
            onSelect(option);
          }}
        >
          <span className="nd-suggestion-label nd">{option.label}</span>
          {option.detail ? <span className="nd-suggestion-detail nd">{option.detail}</span> : null}
        </div>
      ))}
    </div>
  );
}
