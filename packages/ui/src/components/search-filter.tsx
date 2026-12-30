'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface SearchFilterProps<Label extends string = string> extends Omit<
  NativeProps<'button'>,
  'type' | 'children' | 'aria-label' | 'title'
> {
  /** What the search is in, for example the name of a project. A long name is cut. */
  label: Name<Label>;
  /** A mark before the name, for example a `Dot`. */
  mark?: ReactNode;
  /** The user pressed the filter. The focus goes to the input. */
  onRemove: () => void;
}

/** The `filter` of a `SearchInput`: only a part of all things is searched. A press removes it. */
export const SearchFilter = withRef(function SearchFilter<Label extends string>(
  { label, mark, onRemove, onClick, className, ...rest }: SearchFilterProps<Label>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  return (
    <button
      // Safari gives the focus to a button after a click only with this.
      tabIndex={0}
      {...rest}
      ref={ref}
      type="button"
      className={cx('nd-search-filter', className)}
      aria-label={words.removeFilter(label)}
      title={label}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        // The button goes away, and the focus must not go with it.
        event.currentTarget.parentElement?.querySelector('input')?.focus();
        onRemove();
      }}
    >
      {mark}
      <span className="nd-search-name nd">{label}</span>
      <CloseIcon />
    </button>
  );
});
