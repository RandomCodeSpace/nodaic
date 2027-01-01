'use client';

import { useState, type ForwardedRef, type ReactElement } from 'react';
import type { Typed } from './closed-types.ts';
import { useFieldControl } from './field-context.ts';
import { EyeIcon, EyeOffIcon } from './icons.tsx';
import { Frame, FrameButton } from './input-group.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

interface PasswordInputBase extends Omit<NativeProps<'input'>, 'type'> {}

export type PasswordInputProps = PasswordInputBase & Typed<HTMLInputElement>;

/** For a new password, set `autoComplete="new-password"`. Then the browser can propose one. */
export const PasswordInput = withRef(function PasswordInput(
  { autoComplete = 'current-password', className, disabled, ...rest }: PasswordInputProps,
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
        className="nd-input nd-password nd"
      />
      <FrameButton
        label={words.showPassword}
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
