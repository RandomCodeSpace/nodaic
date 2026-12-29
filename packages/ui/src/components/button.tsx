'use client';

import { Button as BaseButton } from '@base-ui/react/button';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';
export type ButtonSize = 'medium' | 'small';

interface ButtonLook {
  /** Use one `primary` button for each view. `danger` is for the button that causes a loss. */
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export interface ButtonProps extends Omit<ComponentProps<'button'>, 'value'>, ButtonLook {
  /** Shows that the action runs. The button keeps its focus and ignores more presses. */
  busy?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'medium',
  busy = false,
  disabled = false,
  className,
  ...rest
}: ButtonProps): ReactElement {
  return (
    <BaseButton
      {...rest}
      disabled={disabled || busy}
      focusableWhenDisabled={busy}
      aria-busy={busy || undefined}
      className={cx('nd-button', className)}
      data-variant={variant}
      data-size={size}
    />
  );
}

export interface IconButtonProps extends Omit<ButtonProps, 'aria-label' | 'children'> {
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: string;
  children: ReactNode;
}

export function IconButton({ label, variant = 'quiet', className, ...rest }: IconButtonProps): ReactElement {
  return (
    <Button
      title={label}
      {...rest}
      variant={variant}
      aria-label={label}
      className={cx('nd-icon-button', className)}
    />
  );
}

export interface ButtonLinkProps extends ComponentProps<'a'>, ButtonLook {
  href: string;
}

/** A link that looks as a button. Use it when the press goes to a different page. */
export function ButtonLink({
  variant = 'secondary',
  size = 'medium',
  className,
  children,
  ...rest
}: ButtonLinkProps): ReactElement {
  return (
    <a {...rest} className={cx('nd-button', className)} data-variant={variant} data-size={size}>
      {children}
    </a>
  );
}
