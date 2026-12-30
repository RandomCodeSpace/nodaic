'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** The mark that closes a window. It is quiet and thin, because each window has it and nobody looks for it. */
export const CloseButton = withRef(function CloseButton(
  { className, ...rest }: Omit<NativeProps<'button'>, 'children' | 'formAction'>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return (
    <IconButton
      {...rest}
      ref={ref}
      label={useWords().close}
      tone="neutral"
      className={cx('nd-close', className)}
    >
      <CloseIcon />
    </IconButton>
  );
});
