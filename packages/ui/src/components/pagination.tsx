'use client';
import { useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { ChevronRightIcon } from './icons.tsx';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface PaginationBase<Label extends string = string> extends Omit<
  NativeProps<'nav'>,
  'children' | 'defaultValue'
> {
  /** The name of the navigation, for a screen reader. */
  label: Name<Label>;
  /** How many pages there are. */
  count: number;
}

type Pages =
  | (Valued<number> & { href?: never })
  | {
      /** Page numbers start at one. */
      value: number;
      defaultValue?: never;
      onValueChange?: (value: number) => void;
      /** The address of a page. With it, the pages are links. */
      href: (page: number) => string;
    };

export type PaginationProps<Label extends string = string> = PaginationBase<Label> & Pages;

export const Pagination = withRef(function Pagination<Label extends string>(
  { label, count, value, defaultValue = 1, onValueChange, href, className, ...rest }: PaginationProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  const [local, setLocal] = useState(defaultValue);
  const page = count > 0 ? Math.max(1, Math.min(count, value ?? local)) : 0;
  function control(n: number, name?: string): ReactElement {
    const disabled = n < 1 || n > count;
    const props = {
      className: 'nd-button nd-page nd',
      'data-variant': !name && n === page ? 'primary' : 'quiet',
      'aria-current': !name && n === page ? ('page' as const) : undefined,
      'aria-label': name ?? words.page(n),
      onClick: () => {
        if (!disabled && n !== page) {
          setLocal(n);
          onValueChange?.(n);
        }
      },
    };
    const content = name ? (
      <>
        <span className="nd-part nd">{name}</span>
        <ChevronRightIcon />
      </>
    ) : (
      n
    );
    return href && !disabled ? (
      <a {...props} href={href(n)}>
        {content}
      </a>
    ) : (
      <button type="button" {...props} disabled={disabled}>
        {content}
      </button>
    );
  }
  const pages = [...new Set([1, page - 1, page, page + 1, count])].filter((n) => n >= 1 && n <= count);
  return (
    <nav {...rest} ref={ref} aria-label={label} className={cx('nd-pagination', className)}>
      {control(page - 1, words.previous)}
      <span className="nd-pages nd">
        {pages.map((n, i) => (
          <span className="nd-part nd" key={n}>
            {n - (pages[i - 1] ?? 0) > 1 ? (
              <span className="nd-part nd" aria-hidden="true">
                …
              </span>
            ) : null}
            {control(n)}
          </span>
        ))}
      </span>
      <span dir="ltr" className="nd-page-count nd" aria-current="page">
        {page} / {count}
      </span>
      {control(page + 1, words.next)}
    </nav>
  );
});
