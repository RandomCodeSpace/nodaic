'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { ChoicePopup, type Choice, type NativeProps } from '@nodaic/ui';
import {
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import { insertText } from './insert-text.ts';

export interface SuggestionOption<Value extends string = string> {
  value: Value;
  label: string;
  /** A short text beside the name. */
  detail?: string;
  /** A mark before the name, for example an icon. */
  mark?: ReactNode;
  /** The title of the group. */
  group?: string;
  /** What replaces the typed word. Without it, the character and the value, for example `@ada`. */
  text?: string;
}

export interface SuggestionTrigger<Value extends string = string, Char extends string = string> {
  /** The character that opens the list, for example `/` or `@`. */
  char: Char;
  /** The name of the list. */
  label: string;
  options: readonly SuggestionOption<Value>[];
  /** The application looks for options. The list opens also without one. */
  loading?: boolean;
}

/** The value and its character. If the character is `/`, the value is one of the options of `/`. */
type Taken<Trigger extends SuggestionTrigger> = Trigger extends SuggestionTrigger
  ? [value: Trigger['options'][number]['value'], char: Trigger['char']]
  : never;

export interface SuggestionsProps<Trigger extends SuggestionTrigger = SuggestionTrigger> extends Omit<
  NativeProps<'div'>,
  'onSelect'
> {
  /** @shown readonly SuggestionTrigger[] */
  triggers: readonly Trigger[];
  /** @shown (value: string, char: string) => void */
  onSelect?: (...choice: Taken<Trigger>) => void;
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

/** Where the character `at` is, from the corner of the text area. The browser has no function for it. */
function place(area: HTMLTextAreaElement, at: number): DOMRect {
  const style = getComputedStyle(area);
  const copy = document.createElement('div');
  for (const name of copied) copy.style.setProperty(name, style.getPropertyValue(name));
  copy.style.setProperty('position', 'fixed');
  copy.style.setProperty('visibility', 'hidden');
  copy.style.setProperty('white-space', 'pre-wrap');
  copy.style.setProperty('inset', '0 auto auto 0');
  copy.textContent = area.value.slice(0, at);
  const mark = document.createElement('span');
  // The rest of the word decides where the line breaks.
  mark.textContent = /^\S*/.exec(area.value.slice(at))?.[0] || '.';
  copy.append(mark);
  document.body.append(copy);
  const line = mark.getClientRects()[0] ?? mark.getBoundingClientRect();
  copy.remove();
  return new DOMRect(style.direction === 'rtl' ? line.right : line.left, line.top, 0, line.height);
}

/** The place of a character in the window, also after the page scrolled. A long text is not measured again for it. */
function anchorAt(area: HTMLTextAreaElement, at: number): { getBoundingClientRect: () => DOMRect } {
  let width = -1;
  let here = new DOMRect();
  return {
    getBoundingClientRect: () => {
      const box = area.getBoundingClientRect();
      if (box.width !== width) here = place(area, at);
      width = box.width;
      return new DOMRect(
        box.left + here.x - area.scrollLeft,
        box.top + here.y - area.scrollTop,
        0,
        here.height,
      );
    },
  };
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
  const area = useRef<HTMLTextAreaElement | null>(null);
  const anchor = useRef<{ getBoundingClientRect: () => DOMRect } | null>(null);
  const [open, setOpen] = useState<Open | null>(null);

  const trigger = open ? triggers.find((item) => item.char === open.char) : undefined;
  const query = open?.query.toLowerCase() ?? '';
  const options =
    trigger?.options.filter(
      (option) => option.label.toLowerCase().includes(query) || option.value.toLowerCase().includes(query),
    ) ?? [];

  const update = (next: Open | null): void => {
    if (next?.query !== open?.query || next?.char !== open?.char) {
      const char = next?.char ?? open?.char;
      if (char !== undefined) onQueryChange?.(next?.query ?? null, char);
    }
    if (area.current && next && next.at !== open?.at) anchor.current = anchorAt(area.current, next.at);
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

  const select = (value: string): void => {
    const element = area.current;
    const option = options.find((item) => item.value === value);
    if (!element || !open || !option) return;
    const text = option.text ?? `${open.char}${option.value}`;
    insertText(element, text === '' ? '' : `${text} `, open.at, element.selectionStart);
    update(null);
    // The option comes from the list of this character.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    onSelect?.(...([option.value, open.char] as Taken<Trigger>));
  };

  const moved = (event: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) look(event);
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
    >
      {children}
      {trigger && (options.length > 0 || trigger.loading) ? (
        <ChoicePopup
          field={area}
          anchor={anchor}
          open
          side="top"
          label={trigger.label}
          options={options.map(({ value, label, detail, mark, group }): Choice => ({
            value,
            label,
            detail,
            mark,
            group,
          }))}
          loading={trigger.loading ?? false}
          onTake={select}
          onClose={() => {
            update(null);
          }}
        />
      ) : null}
    </div>
  );
});
