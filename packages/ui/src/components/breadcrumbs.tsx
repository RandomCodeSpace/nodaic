'use client';

import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface Crumb {
  href: string;
  label: ReactNode;
}

export interface BreadcrumbsProps extends Omit<NativeProps<'nav'>, 'children'> {
  /** From the start of the site to this page. The last one is this page. */
  items: readonly Crumb[];
}

export const Breadcrumbs = withRef(function Breadcrumbs(
  { items, className, 'aria-label': label, ...rest }: BreadcrumbsProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  return (
    <nav
      {...rest}
      ref={ref}
      aria-label={label ?? words.breadcrumbs}
      className={cx('nd-breadcrumbs', className)}
    >
      <ol className="nd-part nd">
        {items.map((item, index) => (
          <li className="nd-part nd" key={item.href}>
            {index > 0 ? <ChevronRightIcon /> : null}
            <a
              className="nd-part nd"
              href={item.href}
              aria-current={index === items.length - 1 ? 'page' : undefined}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
});
