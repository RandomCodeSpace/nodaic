'use client';

import type { ComponentProps, ReactElement, ForwardedRef } from 'react';
import { cx } from './cx.ts';
import { useFieldControl } from './field.tsx';
import { SearchIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';

export interface TextInputProps extends ComponentProps<'input'> {
  type?: 'text' | 'email' | 'url' | 'tel' | 'password' | 'number' | 'date' | 'time' | 'datetime-local';
}

export const TextInput = withRef(function TextInput(
  { type = 'text', className, ...rest }: TextInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <input {...rest} ref={ref} {...useFieldControl(rest)} type={type} className={cx('nd-input', className)} />
  );
});

export const TextArea = withRef(function TextArea(
  { className, rows = 4, ...rest }: ComponentProps<'textarea'>,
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

export interface SearchInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  /** The name of the search. A placeholder is not a name, because it goes away. */
  label: string;
}

export const SearchInput = withRef(function SearchInput(
  { label, className, ...rest }: SearchInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <span className={cx('nd-search', className)}>
      <SearchIcon />
      <input {...rest} ref={ref} type="search" aria-label={label} className="nd-input" />
    </span>
  );
});
