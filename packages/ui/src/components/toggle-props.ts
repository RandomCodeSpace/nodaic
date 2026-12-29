import type { ComponentProps, ReactNode } from 'react';

export interface ToggleProps extends Omit<ComponentProps<'input'>, 'type' | 'children'> {
  children: ReactNode;
  /** A short value at the end of the line, for example a count. */
  detail?: ReactNode;
  onCheckedChange?: (checked: boolean) => void;
}
