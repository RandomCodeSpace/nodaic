import type { ReactNode } from 'react';

/** With a function, the application makes the content only when it shows. */
export type StepContent = ReactNode | (() => ReactNode);

export function contentOf(content: StepContent): ReactNode {
  return typeof content === 'function' ? content() : content;
}

/** The part keeps if it is open, or the application does. */
export type Fold =
  | { open?: never; defaultOpen?: boolean | undefined; onOpenChange?: (open: boolean) => void }
  | { open: boolean | undefined; defaultOpen?: never; onOpenChange: (open: boolean) => void };

/** Nothing opens. */
export type NoFold = { open?: never; defaultOpen?: never; onOpenChange?: never };

/** An empty text does not compile. */
export type Filled<Words extends ReactNode> = Words extends '' ? 'This text must not be empty' : Words;

/** `cond && <X />` gives `false`, and React draws nothing for it. */
export function given(part: ReactNode): boolean {
  return part !== undefined && part !== null && part !== false && part !== '';
}
