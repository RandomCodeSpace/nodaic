'use client';

import { useRef, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { toneOf, type Tone } from './tone.ts';
import { useCloseFocus } from './use-close-focus.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface BannerBase extends Omit<NativeProps<'section'>, 'title'> {
  tone?: Tone;
  title?: string;
  /** Buttons or links after the message. */
  actions?: ReactNode;
}

/** `lasting` is for a state that goes on, for example "No connection". The application takes it away. */
export type BannerProps = BannerBase &
  (
    | { lasting: true; open?: never; defaultOpen?: never; onOpenChange?: never }
    | ({ lasting?: false } & Openable)
  );

/**
 * A message for the complete page, at its top. The user can close it. For news that a screen reader
 * must say at once, add `role="alert"`.
 */
export const Banner = withRef(function Banner(
  {
    tone = 'info',
    title,
    actions,
    lasting = false,
    open,
    defaultOpen = true,
    onOpenChange,
    className,
    children,
    ...rest
  }: BannerProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement | null {
  const words = useWords();
  const [own, setOwn] = useState(defaultOpen);
  const root = useRef<HTMLElement>(null);
  const joined = useJoinedRef(root, ref);
  const shown = open ?? own;
  const keepFocus = useCloseFocus(root, shown);
  if (!shown) return null;
  const close = (): void => {
    keepFocus();
    setOwn(false);
    onOpenChange?.(false);
  };
  return (
    <section
      aria-label={title ?? words.notice}
      {...rest}
      ref={joined}
      className={cx('nd-banner', className)}
      data-lasting={lasting ? '' : undefined}
      data-tone={toneOf(tone, 'info')}
    >
      <div className="nd-banner-text nd">
        {title ? <strong className="nd-part nd">{title}</strong> : null}
        {title ? ' ' : null}
        {children}
      </div>
      {actions === undefined ? null : <div className="nd-banner-actions nd">{actions}</div>}
      {lasting ? null : (
        // The classes of `IconButton`, without its code
        <button
          type="button"
          className="nd-button nd-icon-button nd-banner-close nd"
          data-variant="quiet"
          data-size="small"
          aria-label={words.close}
          title={words.close}
          onClick={close}
        >
          <CloseIcon />
        </button>
      )}
    </section>
  );
});
