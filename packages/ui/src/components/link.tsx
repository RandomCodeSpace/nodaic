import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { ExternalIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface LinkBase extends NativeProps<'a'> {
  href: string;
}

type External =
  | { external?: false; externalLabel?: never }
  | {
      /** The page is on another site. The link gets a mark. */
      external: boolean;
      /** What a screen reader says for the mark. */
      externalLabel?: string;
    };

export type LinkProps = LinkBase & External;

export const Link = withRef(function Link(
  { external = false, externalLabel, className, children, ...rest }: LinkProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  return (
    <a
      rel={external || rest.target === '_blank' ? 'noopener noreferrer' : undefined}
      {...rest}
      ref={ref}
      className={cx('nd-link', className)}
    >
      {children}
      {external ? (
        <>
          <ExternalIcon />
          <span className="nd-hidden nd">
            {' '}
            {externalLabel ?? (rest.target === '_blank' ? '(opens in a new tab)' : '(other site)')}
          </span>
        </>
      ) : null}
    </a>
  );
});
