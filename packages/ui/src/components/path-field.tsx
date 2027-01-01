'use client';

import {
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { given as isGiven } from './given.ts';
import { Menu, MenuItem } from './menu.tsx';
import type { NativeProps } from './native-props.ts';
import { awayFor, isWhole, partsOf, pathTo, type PathPart } from './path-parts.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface PathFieldProps<Label extends string = string> extends Omit<
  NativeProps<'div'>,
  'children' | 'role' | 'aria-label' | 'onInput'
> {
  /** The name of the field. A placeholder is not a name, because it goes away. */
  label: Name<Label>;
  /** The path, for example `/home/ada/notes`. Its last part is the chosen one. */
  value: string;
  /**
   * The person pressed a part, or opened what they wrote. The application can also refuse it: then it keeps `value`, and the
   * words stay in the field.
   */
  onValueChange: (path: string) => void;
  /** Runs for each letter, for example to filter the folders below the field. It gets an empty text when the words go away. */
  onTextChange?: ((text: string) => void) | undefined;
  /** The words in the field, to set or to clear them from outside. Without it, the field keeps them itself. */
  text?: string | undefined;
  /** Why the path or the words are wrong. It stands below the field, and marks it as not valid. */
  error?: ReactNode;
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
}

/** The least room for the words of the person, in CSS pixels with letters of 100 %. */
const forWords = 112;
/** The width of the button for the parts without room, with its space. For a finger it is wider. */
const forMore = (): number => (matchMedia('(pointer: coarse)').matches ? 44 : 30);
/** How large the letters of the page are. All sizes in the field grow with them. */
const scale = (): number => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

/** `away` parts at the start have no room. If the words have none, the placeholder would only show a letter. */
interface Fit {
  away: number;
  hasWords: boolean;
}

/** The last part can already be cut, so the words in it count and not only the box. */
function widthOf(part: HTMLElement): number {
  const press = part.querySelector('.nd-path-press');
  return part.offsetWidth + (press ? press.scrollWidth - press.clientWidth : 0);
}

/** Finds what has room. A part keeps its width, so it is measured one time. */
function useFit(root: RefObject<HTMLElement | null>, parts: readonly PathPart[], path: string): Fit {
  const [found, setFound] = useState<Fit & { path: string; widths: readonly number[] }>();
  const known = found?.path === path ? found : undefined;
  useLayoutEffect(() => {
    const field = root.current;
    if (!field) return undefined;
    const look = (): void => {
      setFound((last) => {
        const widths =
          last?.path === path
            ? last.widths
            : [...field.querySelectorAll<HTMLElement>('.nd-path-part')].map(widthOf);
        // A part that nobody sees has no width. The observer tells when it has one.
        if (!widths.some((width) => width > 0)) return last;
        const [size, room] = [scale(), field.clientWidth - forWords * scale()];
        const away = awayFor(widths, room, forMore() * size);
        const used = widths.slice(away).reduce((sum, width) => sum + width, away > 0 ? forMore() * size : 0);
        const hasWords = used <= room;
        return last?.path === path && last.away === away && last.hasWords === hasWords
          ? last
          : { path, widths, away, hasWords };
      });
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(field);
    return () => sizes.disconnect();
  }, [root, path]);
  return {
    away: Math.min(known?.away ?? 0, Math.max(0, parts.length - 1)),
    hasWords: known?.hasWords ?? true,
  };
}

/**
 * A path that a person can press, write and paste in one field. Each part goes to its folder. Letters are a name in the chosen
 * folder, and a text that starts at the root is a new path.
 */
export const PathField = withRef(function PathField<Label extends string>(
  {
    label,
    value,
    onValueChange,
    onTextChange,
    text: given,
    error,
    placeholder,
    disabled = false,
    id,
    className,
    ...rest
  }: PathFieldProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const [own, setOwn] = useState('');
  const text = given ?? own;
  const parts = partsOf(value);
  const { away, hasWords } = useFit(root, parts, value);
  const whole = isWhole(text);
  const wrong = isGiven(error);
  const control = useFieldControl({
    id,
    'aria-label': label,
    'aria-invalid': wrong || undefined,
    'aria-describedby': wrong ? errorId : undefined,
  });
  const isRefused = Boolean(control['aria-invalid']);
  const write = (next: string): void => {
    setOwn(next);
    onTextChange?.(next);
  };
  // The words belong to the path that they were written for.
  const last = useRef({ value, text });
  const latest = useRef(write);
  useLayoutEffect(() => {
    latest.current = write;
  });
  useLayoutEffect(() => {
    const before = last.current;
    last.current = { value, text };
    if (before.value !== value && before.text === text && text !== '') latest.current('');
  }, [value, text]);
  // The person pressed the chosen part, to correct the path or to copy it.
  const corrects = useRef(false);
  useLayoutEffect(() => {
    if (corrects.current && text === value) input.current?.select();
    corrects.current = false;
  }, [value, text]);
  const go = (path: string): void => {
    // The press takes the button away, or gives it a different place.
    input.current?.focus({ preventScroll: true });
    if (text !== '') write('');
    if (path !== value) onValueChange(path);
  };
  const correct = (): void => {
    // The path of a different kind of root would be a name in the folder.
    if (!isWhole(value)) {
      go(value);
      return;
    }
    input.current?.focus({ preventScroll: true });
    corrects.current = true;
    write(value);
  };
  const open = (): void => {
    const wanted = text.trim();
    if (wanted === '') return;
    const path = whole ? wanted : pathTo(value, wanted);
    // The words stay until the path changes, so a person can correct what the application refuses.
    if (path === value) {
      go(path);
      return;
    }
    input.current?.focus({ preventScroll: true });
    onValueChange(path);
  };
  const buttons = (): HTMLElement[] => [
    ...(root.current?.querySelectorAll<HTMLElement>('.nd-path-more, .nd-path-press') ?? []),
  ];
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    rest.onKeyDown?.(event);
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const { target, key } = event;
    if (target === input.current) {
      if (event.nativeEvent.isComposing) return;
      const atStart = input.current?.selectionStart === 0 && input.current.selectionEnd === 0;
      if (key === 'Enter' && text.trim() !== '') open();
      else if (key === 'Escape' && text !== '') {
        write('');
        event.stopPropagation();
      } else if (key === 'Backspace' && text === '' && parts.length > 1) {
        // A person who holds the key wants to take away the words, and not to leave the folder.
        if (!event.repeat) go(parts.at(-2)?.path ?? value);
      } else if (key === 'ArrowLeft' && atStart && buttons().length > 0) buttons().at(-1)?.focus();
      else return;
    } else {
      const all = buttons();
      const at = all.findIndex((button) => button === target);
      const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: all.length - 1 }[key];
      if (at === -1 || to === undefined) return;
      (to === all.length ? input.current : all[to])?.focus();
    }
    event.preventDefault();
  };
  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys go between its buttons and its input */}
      <div
        {...rest}
        ref={joined}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset has a legend, and no line for its parts
        role="group"
        aria-label={label}
        // A path goes from left to right in each language.
        dir="ltr"
        className={cx('nd-path', className)}
        data-disabled={disabled ? '' : undefined}
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          rest.onPointerDown?.(event);
          // The free room of the field is a part of its input.
          if (event.target !== event.currentTarget || disabled) return;
          event.preventDefault();
          input.current?.focus();
        }}
      >
        {whole ? null : (
          <>
            {away > 0 ? (
              <Menu
                trigger={
                  <button
                    type="button"
                    className="nd-path-more nd"
                    aria-label={words.pathStart}
                    title={words.pathStart}
                    disabled={disabled}
                    tabIndex={-1}
                  >
                    …
                  </button>
                }
              >
                {parts.slice(0, away).map(({ name, path }) => (
                  <MenuItem key={path} onClick={() => go(path)}>
                    {name}
                  </MenuItem>
                ))}
              </Menu>
            ) : null}
            {parts.slice(away).map(({ name, path }, at, { length }) => (
              <span key={path} className="nd-path-part nd" data-first={at + away === 0 ? '' : undefined}>
                <button
                  type="button"
                  className="nd-path-press nd"
                  title={name}
                  disabled={disabled}
                  aria-current={at === length - 1 || undefined}
                  // One stop for all parts. The arrow keys go to the others.
                  tabIndex={at === length - 1 ? 0 : -1}
                  onClick={() => (at === length - 1 ? correct() : go(path))}
                >
                  {name}
                </button>
              </span>
            ))}
          </>
        )}
        <input
          {...control}
          ref={input}
          type="text"
          className="nd-path-input nd"
          value={text}
          placeholder={hasWords ? placeholder : undefined}
          disabled={disabled}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => write(event.currentTarget.value)}
          // The parts come back, but not while the application says why it refused the path. A different window can have the focus
          // for a moment.
          onBlur={({ relatedTarget }) => {
            if (
              (text === value || (whole && !isRefused)) &&
              document.activeElement !== input.current &&
              !root.current?.contains(relatedTarget)
            )
              write('');
          }}
        />
        {whole ? (
          // The press keeps the focus in the words, or the button would go away before it.
          <Button size="small" onMouseDown={(event) => event.preventDefault()} onClick={open}>
            {words.open}
          </Button>
        ) : null}
      </div>
      {wrong ? (
        <p id={errorId} className="nd-path-fault nd" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
});
