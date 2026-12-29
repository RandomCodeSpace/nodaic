'use client';

import { useState, type ComponentProps, type ForwardedRef, type ReactElement } from 'react';
import { useFieldControl } from './field.tsx';
import { EyeIcon, EyeOffIcon } from './icons.tsx';
import { Frame, FrameButton } from './input-group.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface PasswordInputProps extends Omit<ComponentProps<'input'>, 'type'> {
  /** The name of the button that shows the password. */
  showLabel?: string;
}

/** For a new password, set `autoComplete="new-password"`. Then the browser can propose one. */
export const PasswordInput = withRef(function PasswordInput(
  { showLabel, autoComplete = 'current-password', className, disabled, ...rest }: PasswordInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const words = useWords();
  const [shown, setShown] = useState(false);
  return (
    <Frame className={className}>
      <input
        spellCheck={false}
        autoCapitalize="none"
        {...rest}
        ref={ref}
        {...useFieldControl(rest)}
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        disabled={disabled}
        className="nd-input nd-password"
      />
      <FrameButton
        label={showLabel ?? words.showPassword}
        aria-pressed={shown}
        disabled={disabled}
        onClick={() => {
          setShown(!shown);
        }}
      >
        {shown ? <EyeOffIcon /> : <EyeIcon />}
      </FrameButton>
    </Frame>
  );
});
