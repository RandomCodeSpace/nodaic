'use client';

import { useState, type ForwardedRef, type ReactElement } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

export interface ToggleButtonProps extends Omit<ButtonProps, 'aria-pressed' | 'variant' | 'type'> {
  variant?: 'secondary' | 'quiet';
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
}

/** A button that stays pressed until the next press. Its name stays the same in both states. */
export const ToggleButton = withRef(function ToggleButton(
  { pressed, defaultPressed = false, onPressedChange, onClick, className, ...rest }: ToggleButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const [own, setOwn] = useState(defaultPressed);
  const on = pressed ?? own;
  return (
    <Button
      {...rest}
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
