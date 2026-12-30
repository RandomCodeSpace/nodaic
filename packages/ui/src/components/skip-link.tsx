'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface SkipLinkBase {
  /** The text. Without it, the text is "Skip to the content". */
  children?: ReactNode;
}

type SkipTo =
  | (Omit<NativeProps<'a'>, 'children' | 'href'> & {
      /** The `id` of the content, for example `#content`. It works before the JavaScript starts. */
      href: `#${string}`;
    })
  | (Omit<NativeProps<'button'>, 'children' | 'onClick' | 'type'> & {
      href?: never;
      /** Gives the focus to the content. Use it if the application has its address after the `#`. */
      onClick: () => void;
    });

export type SkipLinkProps = SkipLinkBase & SkipTo;

/**
 * The first stop of the Tab key in a page. It goes to the content, so that nobody must go through the navigation first.
 * Only a person with a keyboard sees it. Put it before all other parts.
 */
export const SkipLink = withRef(function SkipLink(
  { className, children, ...given }: SkipLinkProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  // Safari goes to a link or a button with the Tab key only with this.
  const rest = { tabIndex: 0, ...given };
  const words = useWords();
  const text = children ?? words.skip;
  const own = cx('nd-skip-link', className);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React has no type for the ref of one of two elements
  const target = ref as ForwardedRef<never>;
  if (rest.href !== undefined)
    return (
      <a {...rest} ref={target} className={own}>
        {text}
      </a>
    );
  const { href: _, ...button } = rest;
  return (
    <button {...button} type="button" ref={target} className={own}>
      {text}
    </button>
  );
});
