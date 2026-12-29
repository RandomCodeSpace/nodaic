'use client';

import type { ComponentProps, ReactElement } from 'react';
import { cx } from './cx.ts';
import { useFieldControl } from './field.tsx';
import { SearchIcon } from './icons.tsx';

export interface TextInputProps extends ComponentProps<'input'> {
  type?: 'text' | 'email' | 'url' | 'tel' | 'password' | 'number' | 'date' | 'time' | 'datetime-local';
}

export function TextInput({ type = 'text', className, ...rest }: TextInputProps): ReactElement {
  return <input {...rest} {...useFieldControl(rest)} type={type} className={cx('nd-input', className)} />;
}

export function TextArea({ className, rows = 4, ...rest }: ComponentProps<'textarea'>): ReactElement {
  return (
    <textarea
      {...rest}
      {...useFieldControl(rest)}
      rows={rows}
      className={cx('nd-input nd-textarea', className)}
    />
  );
}

export interface SearchInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  /** The name of the search. A placeholder is not a name, because it goes away. */
  label: string;
}

export function SearchInput({ label, className, ...rest }: SearchInputProps): ReactElement {
  return (
    <span className={cx('nd-search', className)}>
      <SearchIcon />
      <input {...rest} type="search" aria-label={label} className="nd-input" />
    </span>
  );
}
