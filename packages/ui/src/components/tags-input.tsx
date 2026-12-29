'use client';

import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { cx } from './cx.ts';
import { useFieldControl } from './field.tsx';
import { CloseIcon } from './icons.tsx';
import { Frame } from './input-group.tsx';
import { useFormValue } from './use-form-value.ts';
import { withRef } from './with-ref.ts';

export interface TagsInputProps extends Omit<ComponentProps<'input'>, 'type' | 'value' | 'defaultValue'> {
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (value: readonly string[]) => void;
  /** How many tags the list can have. */
  maxTags?: number;
  removeLabel?: (tag: string) => string;
}

/**
 * A list of free words. Enter or a comma adds a word, and Backspace in the empty input removes the last
 * one. A form gets one value with the name for each tag.
 */
export const TagsInput = withRef(function TagsInput(
  {
    value,
    defaultValue = none,
    onValueChange,
    maxTags = Infinity,
    removeLabel = removeInEnglish,
    name,
    disabled,
    readOnly,
    required,
    className,
    onChange,
    onBlur,
    onKeyDown,
    onPaste,
    ...rest
  }: TagsInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(ref, () => input.current);
  const [draft, setDraft] = useState('');
  const [tags, setTags] = useFormValue(input, value, defaultValue, onValueChange, () => {
    setDraft('');
  });

  const add = (text: string): void => {
    const words = text.split(separators).map((word) => word.trim());
    const next = [...new Set([...tags, ...words.filter(Boolean)])].slice(0, Math.max(maxTags, tags.length));
    if (next.length > tags.length) setTags(next);
    setDraft('');
  };
  const remove = (tag: string): void => {
    setTags(tags.filter((other) => other !== tag));
    // The button goes away, and the focus must not go with it.
    input.current?.focus();
  };

  return (
    <Frame className={cx('nd-tags', className)}>
      {/* A screen reader says a new tag. */}
      <ul className="nd-tags-list" aria-live="polite">
        {tags.map((tag) => (
          <li key={tag} className="nd-tags-item">
            <span className="nd-tags-text">{tag}</span>
            {readOnly ? null : (
              <button
                type="button"
                className="nd-tags-remove"
                title={removeLabel(tag)}
                aria-label={removeLabel(tag)}
                disabled={disabled}
                onClick={() => {
                  remove(tag);
                }}
              >
                <CloseIcon />
              </button>
            )}
          </li>
        ))}
      </ul>
      <input
        autoComplete="off"
        {...rest}
        ref={input}
        {...useFieldControl(rest)}
        type="text"
        value={draft}
        disabled={disabled}
        readOnly={readOnly}
        required={required && tags.length === 0}
        className="nd-input"
        onChange={(event) => {
          onChange?.(event);
          const text = event.currentTarget.value;
          // The keyboard of a phone does not say which key it is, so the comma counts here.
          if (separators.test(text)) add(text);
          else setDraft(text);
        }}
        onPaste={(event) => {
          onPaste?.(event);
          const text = event.clipboardData.getData('text');
          // The input removes the line ends of a list, and then the words are one word.
          if (event.defaultPrevented || readOnly || !separators.test(text.trim())) return;
          event.preventDefault();
          add(`${draft},${text}`);
        }}
        onBlur={(event) => {
          if (draft) add(draft);
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // Enter also ends a word of a Japanese or a Chinese keyboard.
          if (event.defaultPrevented || readOnly || event.nativeEvent.isComposing) return;
          if (event.key === 'Enter' && draft.trim()) {
            event.preventDefault();
            add(draft);
          }
          const last = tags.at(-1);
          if (event.key === 'Backspace' && draft === '' && last !== undefined) remove(last);
        }}
      />
      {name
        ? tags.map((tag) => (
            <input key={tag} type="hidden" name={name} form={rest.form} value={tag} disabled={disabled} />
          ))
        : null}
    </Frame>
  );
});

const none: readonly string[] = [];
const removeInEnglish = (tag: string): string => `Remove ${tag}`;
const separators = /[,;\n\t]/;
