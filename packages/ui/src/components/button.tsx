'use client';

import {
  useContext,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'link';
export type ButtonSize = 'medium' | 'small' | 'tiny';

interface ButtonLook {
  /**
   * Use one `primary` button for each view. `danger` is for the button that causes a loss. `link` is for a button in a
   * sentence.
   */
  variant?: ButtonVariant;
  /** `tiny` is for a row of a list. It reacts to a press in a larger area than it shows. */
  size?: ButtonSize;
}

export interface ButtonProps extends Omit<NativeProps<'button'>, 'formAction'>, ButtonLook {
  /** An address. React writes an inline script for a function, and a strict content policy blocks that. */
  formAction?: string;
  /** Shows that the action runs. The button keeps its focus and its width, and ignores more presses. */
  busy?: boolean;
}

function ignore(event: SyntheticEvent): void {
  event.preventDefault();
}

/** A button that is off, but can have the focus. The browser would still send a form or a click. */
const inactive: Pick<
  ComponentProps<'button'>,
  'onClick' | 'onPointerDown' | 'onMouseDown' | 'onKeyDown' | 'onKeyUp'
> = {
  onClick: ignore,
  onPointerDown: ignore,
  onMouseDown: undefined,
  onKeyDown: (event) => {
    if (event.key !== 'Tab') event.preventDefault();
  },
  onKeyUp: undefined,
};

export const Button = withRef(function Button(
  { variant = 'secondary', size = 'medium', busy = false, disabled = false, className, ...rest }: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  // In server HTML, only the `disabled` attribute stops a second press.
  const started = useStarted();
  // A button that is off must get the pointer and the focus, so that its tooltip can say why.
  const tooltip = useContext(TooltipTriggerContext);
  const off = disabled || busy;
  const reachable = off && (busy || tooltip) && started;
  return (
    <button
      type="button"
      // Safari gives the focus to a button after a click only with this.
      tabIndex={0}
      {...rest}
      {...(reachable ? inactive : undefined)}
      ref={ref}
      disabled={off && !reachable}
      aria-disabled={reachable || rest['aria-disabled'] || undefined}
      aria-busy={busy || undefined}
      className={cx('nd-button', className)}
      data-disabled={off ? '' : undefined}
      data-variant={variant}
      data-size={size}
    />
  );
});

export interface IconButtonProps<Label extends string = string> extends Omit<
  ButtonProps,
  'aria-label' | 'children' | 'variant'
> {
  variant?: Exclude<ButtonVariant, 'link'>;
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: Name<Label>;
  children: ReactNode;
}

export const IconButton = withRef(function IconButton<Label extends string>(
  { label, variant = 'quiet', className, ...rest }: IconButtonProps<Label>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  // A `Tooltip` shows the name, so the title of the browser would show it a second time.
  const tooltip = useContext(TooltipTriggerContext);
  return (
    <Button
      title={tooltip ? undefined : label}
      {...rest}
      ref={ref}
      variant={oneOf(variant, ['quiet', 'primary', 'secondary', 'danger'], 'quiet')}
      aria-label={label}
      className={cx('nd-icon-button', className)}
    />
  );
});

export interface ButtonLinkProps extends NativeProps<'a'>, Omit<ButtonLook, 'variant'> {
  variant?: Exclude<ButtonVariant, 'link'>;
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
