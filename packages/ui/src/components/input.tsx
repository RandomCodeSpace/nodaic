'use client';

import type { ReactElement, ForwardedRef } from 'react';
import type { Name, Typed } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field.tsx';
import { SearchIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface TextInputBase extends NativeProps<'input'> {
  type?: 'text' | 'email' | 'url' | 'tel' | 'password' | 'number' | 'date' | 'time' | 'datetime-local';
}

export type TextInputProps = TextInputBase & Typed<HTMLInputElement>;

export const TextInput = withRef(function TextInput(
  { type = 'text', className, ...rest }: TextInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <input {...rest} ref={ref} {...useFieldControl(rest)} type={type} className={cx('nd-input', className)} />
  );
});

export type TextAreaProps = NativeProps<'textarea'> & Typed<HTMLTextAreaElement>;

export const TextArea = withRef(function TextArea(
  { className, rows = 4, ...rest }: TextAreaProps,
  ref: ForwardedRef<HTMLTextAreaElement>,
): ReactElement {
  return (
    <textarea
      {...rest}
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
}

export type SearchInputProps<Label extends string = string> = SearchInputBase<Label> &
  Typed<HTMLInputElement>;

export const SearchInput = withRef(function SearchInput<Label extends string>(
  { label, className, ...rest }: SearchInputProps<Label>,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <span className={cx('nd-search', className)}>
      <SearchIcon />
      <input {...rest} ref={ref} type="search" aria-label={label} className="nd-input" />
    </span>
  );
});
