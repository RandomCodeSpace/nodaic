import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { ExternalIcon } from './icons.tsx';
import { toneOrNone, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface LinkBase extends Omit<NativeProps<'a'>, 'href' | 'onClick'> {
  /** For a name in a list: the color of the text, with a line only at the pointer and the focus. Not for a sentence. */
  quiet?: boolean;
  /** The meaning, as for a `Button`. The text takes its color, and with `neutral` it is grey until the pointer or the focus is on it. */
  tone?: Tone | undefined;
}

type External =
  | { external?: false; externalLabel?: never }
  | {
      /** The page is on another site. The link gets a mark. */
      external: boolean;
      /** What a screen reader says for the mark. */
      externalLabel?: string;
    };

type Goal =
  | ({ href: string; onClick?: NativeProps<'a'>['onClick'] } & External)
  | {
      /** Without an address, it is a button in a sentence, which breaks with the text. */
      onClick: NonNullable<NativeProps<'a'>['onClick']>;
      href?: never;
      target?: never;
      external?: never;
      externalLabel?: never;
    };

export type LinkProps = LinkBase & Goal;

export const Link = withRef(function Link(
  {
    external = false,
    externalLabel,
    href,
    onClick,
    quiet = false,
    tone,
    className,
    children,
    ...rest
  }: LinkProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  if (href === undefined)
    return (
      <a
        // A `button` is always one box, and cannot break with the text around it.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- see above
        role="button"
        tabIndex={0}
        {...rest}
        ref={ref}
        className={cx('nd-link', className)}
        data-quiet={quiet ? '' : undefined}
        data-tone={toneOrNone(tone)}
        onClick={onClick}
        onKeyDown={(event) => {
          rest.onKeyDown?.(event);
          if (event.defaultPrevented || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          event.currentTarget.click();
        }}
      >
        {children}
      </a>
    );
  return (
    <a
      rel={external || rest.target === '_blank' ? 'noopener noreferrer' : undefined}
      {...rest}
      href={href}
      onClick={onClick}
      ref={ref}
      className={cx('nd-link', className)}
      data-quiet={quiet ? '' : undefined}
      data-tone={toneOrNone(tone)}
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
