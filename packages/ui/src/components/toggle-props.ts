import type { ReactNode } from 'react';
import type { Checked, Name } from './closed-types.ts';
import type { NativeProps } from './native-props.ts';

type ToggleBase = Omit<NativeProps<'input'>, 'type' | 'children' | 'aria-label' | 'aria-labelledby'>;

type NoName = 'Give it a text, `aria-label` or `aria-labelledby`';

/** Only what is surely no text does not compile. The type of a variable can say `undefined` too. */
type Shown<Label extends ReactNode, All = Label> = Label extends ''
  ? NoName
  : [All] extends [boolean | null | undefined]
    ? NoName
    : Label;

/** A visible text, or a name for a screen reader if the text is in a different place. */
type Named<Label extends ReactNode, Own extends string, Other extends string> =
  | { children?: never; detail?: never; 'aria-label': Name<Own>; 'aria-labelledby'?: never }
  | { children?: never; detail?: never; 'aria-label'?: never; 'aria-labelledby': Name<Other> }
  | {
      /**
       * The visible text. Without it, `aria-label` or `aria-labelledby` is necessary.
       * @shown ReactNode
       */
      children: Shown<Label>;
      /** A short value at the end of the line, for example a count. */
      detail?: ReactNode;
      /** The name for a screen reader. */
      'aria-label'?: string | undefined;
      /** The `id` of the element with the name. */
      'aria-labelledby'?: string | undefined;
    };

export type ToggleProps<
  Label extends ReactNode = ReactNode,
  Own extends string = string,
  Other extends string = string,
> = ToggleBase & Named<Label, Own, Other> & Checked;
