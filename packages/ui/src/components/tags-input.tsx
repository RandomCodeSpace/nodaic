'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { ValuedInput } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { CloseIcon } from './icons.tsx';
import { Frame } from './input-group.tsx';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface TagsInputBase extends Omit<NativeProps<'input'>, 'type' | 'value' | 'defaultValue'> {
  /** How many tags the list can have. */
  maxTags?: number;
}

export type TagsInputProps = TagsInputBase & ValuedInput<readonly string[]>;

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
  const words = useWords();
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [draft, setDraft] = useState('');
  const [tags, setTags] = useFormValue(input, value, defaultValue, onValueChange, () => {
    setDraft('');
  });

  const add = (text: string): void => {
    const typed = text.split(separators).map((word) => word.trim());
    const next = [...new Set([...tags, ...typed.filter(Boolean)])].slice(0, Math.max(maxTags, tags.length));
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
      <ul className="nd-tags-list nd" aria-live="polite">
        {tags.map((tag) => (
          <li key={tag} className="nd-tags-item nd">
            <span className="nd-tags-text nd">{tag}</span>
            {readOnly ? null : (
              <button
                type="button"
                className="nd-tags-remove nd"
                title={words.remove(tag)}
                aria-label={words.remove(tag)}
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
        ref={joinedRef}
        {...useFieldControl(rest)}
        type="text"
        value={draft}
        disabled={disabled}
        readOnly={readOnly}
        required={required && tags.length === 0}
        className="nd-input nd"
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
            <input
              className="nd-part nd"
              key={tag}
              type="hidden"
              name={name}
              form={rest.form}
              value={tag}
              disabled={disabled}
            />
          ))
        : null}
    </Frame>
  );
});

const none: readonly string[] = [];
const separators = /[,;\n\t]/;
