import type { ReactNode } from 'react';
import type { Checked } from './closed-types.ts';
import type { NativeProps } from './native-props.ts';

interface ToggleBase extends Omit<NativeProps<'input'>, 'type' | 'children'> {
  children: ReactNode;
  /** A short value at the end of the line, for example a count. */
  detail?: ReactNode;
}

export type ToggleProps = ToggleBase & Checked;
