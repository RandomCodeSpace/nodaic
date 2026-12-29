'use client';

import { useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface BannerProps extends Omit<NativeProps<'section'>, 'title'> {
  tone?: Tone;
  title?: string;
  /** Buttons or links after the message. */
  actions?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  /** The user closed the message. */
  onOpenChange?: (open: boolean) => void;
}

/**
 * A message for the complete page, at its top. The user can close it. For news that a screen reader
 * must say at once, add `role="alert"`.
 */
export const Banner = withRef(function Banner(
  {
    tone = 'info',
    title,
    actions,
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
  if (!(open ?? own)) return null;
  const close = (): void => {
    setOwn(false);
    onOpenChange?.(false);
  };
  return (
    <section
      aria-label={title ?? words.notice}
      {...rest}
      ref={ref}
      className={cx('nd-banner', className)}
      data-tone={tone}
    >
      <div className="nd-banner-text">
        {title ? <strong className="nd-part">{title}</strong> : null}
        {title ? ' ' : null}
        {children}
      </div>
      {actions === undefined ? null : <div className="nd-banner-actions">{actions}</div>}
      {/* The classes of `IconButton`, without its code. */}
      <button
        type="button"
        className="nd-button nd-icon-button nd-banner-close"
        data-variant="quiet"
        data-size="small"
        aria-label={words.close}
        title={words.close}
        onClick={close}
      >
        <CloseIcon />
      </button>
    </section>
  );
});
