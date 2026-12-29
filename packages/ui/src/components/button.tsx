'use client';

import { Button as BaseButton } from '@base-ui/react/button';
import type { ComponentProps, ReactElement, ReactNode, ForwardedRef } from 'react';
import { cx } from './cx.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'medium' | 'small';

interface ButtonLook {
  /** Use one `primary` button for each view. `danger` is for the button that causes a loss. */
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export interface ButtonProps extends Omit<ComponentProps<'button'>, 'formAction'>, ButtonLook {
  /** An address. React writes an inline script for a function, and a strict content policy blocks that. */
  formAction?: string;
  /** Shows that the action runs. The button keeps its focus and ignores more presses. */
  busy?: boolean;
}

export const Button = withRef(function Button(
  { variant = 'secondary', size = 'medium', busy = false, disabled = false, className, ...rest }: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  // In server HTML, only the `disabled` attribute stops a second press.
  const started = useStarted();
  return (
    <BaseButton
      {...rest}
      ref={ref}
      disabled={disabled || busy}
      focusableWhenDisabled={busy && started}
      aria-busy={busy || undefined}
      className={cx('nd-button', className)}
      data-variant={variant}
      data-size={size}
    />
  );
});

export interface IconButtonProps extends Omit<ButtonProps, 'aria-label' | 'children'> {
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: string;
  children: ReactNode;
}

export const IconButton = withRef(function IconButton(
  { label, variant = 'quiet', className, ...rest }: IconButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return (
    <Button
      title={label}
      {...rest}
      ref={ref}
      variant={variant}
      aria-label={label}
      className={cx('nd-icon-button', className)}
    />
  );
});

export interface ButtonLinkProps extends ComponentProps<'a'>, ButtonLook {
  href: string;
}

/** A link that looks as a button. Use it when the press goes to a different page. */
export const ButtonLink = withRef(function ButtonLink(
  { variant = 'secondary', size = 'medium', className, children, ...rest }: ButtonLinkProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  return (
    <a {...rest} ref={ref} className={cx('nd-button', className)} data-variant={variant} data-size={size}>
      {children}
    </a>
  );
});
