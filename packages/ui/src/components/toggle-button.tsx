'use client';

import { useState, type ForwardedRef, type ReactElement } from 'react';
import type { ButtonBase } from './button-types.ts';
import { Button } from './button.tsx';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

interface ToggleButtonBase extends Omit<ButtonBase, 'aria-pressed' | 'variant' | 'tone' | 'type'> {
  variant?: 'secondary' | 'quiet';
}

type Pressed =
  | { pressed: boolean | undefined; defaultPressed?: never; onPressedChange: (pressed: boolean) => void }
  | {
      pressed?: never;
      defaultPressed?: boolean | undefined;
      onPressedChange?: (pressed: boolean) => void;
    };

export type ToggleButtonProps = ToggleButtonBase & Pressed;

/** A button that stays pressed until the next press. Its name stays the same in both states. */
export const ToggleButton = withRef(function ToggleButton(
  {
    pressed,
    defaultPressed = false,
    onPressedChange,
    onClick,
    className,
    variant,
    ...rest
  }: ToggleButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const [own, setOwn] = useState(defaultPressed);
  const on = pressed ?? own;
  return (
    <Button
      {...rest}
      variant={variant === 'quiet' ? 'quiet' : 'secondary'}
      ref={ref}
      aria-pressed={on}
      className={cx('nd-toggle-button', className)}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        setOwn(!on);
        onPressedChange?.(!on);
      }}
    />
  );
});
