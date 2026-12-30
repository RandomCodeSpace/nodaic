'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { Button, IconButton } from './button.tsx';
import { CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** The mark that closes a window. It is quiet, because each window has it and nobody looks for it. */
export const CloseButton = withRef(function CloseButton(
  { className, ...rest }: Omit<NativeProps<'button'>, 'children' | 'formAction'>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return (
    <IconButton {...rest} ref={ref} label={useWords().close} tone="neutral" className={className}>
      <CloseIcon />
    </IconButton>
  );
});

/** The same as a word, beside a field that has a cross of its own. */
export const CloseWord = withRef(function CloseWord(
  props: Omit<NativeProps<'button'>, 'children' | 'formAction'>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return (
    <Button {...props} ref={ref} variant="quiet">
      {useWords().close}
    </Button>
  );
});
