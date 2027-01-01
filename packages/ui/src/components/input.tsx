'use client';

import type { ForwardedRef, ReactElement } from 'react';
import type { Name, Typed } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { SearchIcon } from './icons.tsx';
import type { SearchFilterProps } from './search-filter.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface TextInputBase extends NativeProps<'input'> {
  type?: 'text' | 'email' | 'url' | 'tel' | 'password' | 'number' | 'date' | 'time' | 'datetime-local';
  /** The font for code, for example for a path or a command. */
  code?: boolean;
  /** Strong letters, for example to change a title in its place. Then the title keeps its weight. */
  strong?: boolean;
}

/** A browser must not change code while the user writes it. */
const plain = { 'data-code': '', spellCheck: false, autoCapitalize: 'none', autoCorrect: 'off' } as const;

export type TextInputProps = TextInputBase & Typed<HTMLInputElement>;

export const TextInput = withRef(function TextInput(
  { type = 'text', code = false, strong = false, className, ...rest }: TextInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <input
      {...rest}
      {...(code ? plain : undefined)}
      ref={ref}
      {...useFieldControl(rest)}
      type={type}
      className={cx('nd-input', className)}
      data-strong={strong ? '' : undefined}
    />
  );
});

interface TextAreaBase extends NativeProps<'textarea'> {
  /** The font for code. */
  code?: boolean;
}

export type TextAreaProps = TextAreaBase & Typed<HTMLTextAreaElement>;

export const TextArea = withRef(function TextArea(
  { code = false, className, rows = 4, ...rest }: TextAreaProps,
  ref: ForwardedRef<HTMLTextAreaElement>,
): ReactElement {
  return (
    <textarea
      {...rest}
      {...(code ? plain : undefined)}
      ref={ref}
      {...useFieldControl(rest)}
      rows={rows}
      className={cx('nd-input nd-textarea', className)}
    />
  );
});

interface SearchInputBase<Label extends string = string> extends Omit<NativeProps<'input'>, 'type'> {
  /** The name of the search. A placeholder is not a name, because it goes away. */
  label: Name<Label>;
  /** A `SearchFilter`, a small button before the words: only a part of all things is searched. */
  filter?: ReactElement<SearchFilterProps> | undefined;
}

export type SearchInputProps<Label extends string = string> = SearchInputBase<Label> &
  Typed<HTMLInputElement>;

export const SearchInput = withRef(function SearchInput<Label extends string>(
  { label, filter, className, ...rest }: SearchInputProps<Label>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    // It is a template text, because only a search with a filter needs these styles, and the build looks for the names in
    // the normal texts.
    <span className={cx(filter ? `nd-search nd-search-filtered` : 'nd-search', className)}>
      <SearchIcon />
      {filter}
      <input
        {...rest}
        ref={ref}
        {...useFieldControl({ ...rest, 'aria-label': label })}
        type="search"
        aria-label={label}
        className="nd-input nd"
      />
    </span>
  );
});
