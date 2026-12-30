import { Children, isValidElement, type ReactNode } from 'react';

/** With a function, the application makes the content only when it shows. */
export type StepContent = ReactNode | (() => ReactNode);

export function contentOf(content: StepContent): ReactNode {
  return typeof content === 'function' ? content() : content;
}

/** The part keeps if it is open, or the application does. Without a content, nothing opens. */
export type Fold =
  | { open?: never; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void }
  | { open: boolean | undefined; defaultOpen?: never; onOpenChange: (open: boolean) => void };

/** An empty text does not compile. */
export type Filled<Words extends ReactNode> = Words extends '' ? 'This text must not be empty' : Words;

/** `cond && <X />` gives `false`, and React draws nothing for it. */
export function given(part: StepContent): boolean {
  return part !== undefined && part !== null && part !== false && part !== '';
}

/** The number of letters that are easy to count. A component that writes its own text, for example `DiffCount`, has none. */
export function lettersOf(part: ReactNode): number {
  let letters = 0;
  Children.forEach(part, (one) => {
    if (typeof one === 'string') letters += one.length;
    else if (typeof one === 'number') letters += String(one).length;
    else if (isValidElement<{ children?: ReactNode }>(one)) letters += lettersOf(one.props.children);
  });
  return letters;
}
