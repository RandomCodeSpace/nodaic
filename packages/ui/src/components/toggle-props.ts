import type { ReactNode } from 'react';
import type { NativeProps } from './native-props.ts';

export interface ToggleProps extends Omit<NativeProps<'input'>, 'type' | 'children'> {
  children: ReactNode;
  /** A short value at the end of the line, for example a count. */
  detail?: ReactNode;
  onCheckedChange?: (checked: boolean) => void;
}
