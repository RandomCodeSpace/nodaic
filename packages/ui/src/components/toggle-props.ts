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

/** What needs a visible text. */
interface NoText {
  children?: never;
  detail?: never;
  help?: never;
  info?: never;
}

/**
 * A visible text, or a name for a screen reader if the text is in a different place. Each part of the union must have
 * `Name`, or TypeScript does not accept a template such as `Select ${name}`.
 */
type Named<Label extends ReactNode, Own extends string, Other extends string> =
  | (NoText & { 'aria-label': Name<Own>; 'aria-labelledby'?: never })
  | (NoText & { 'aria-label'?: never; 'aria-labelledby': Name<Other> })
  | {
      /**
       * The visible text. Without it, `aria-label` or `aria-labelledby` is necessary.
       * @shown ReactNode
       */
      children: Shown<Label>;
      /** A short value at the end of the line, for example a count. */
      detail?: ReactNode;
      /** A quiet second line. A screen reader says it after the name. */
      help?: ReactNode;
      /** What the text means, in the tip of a small "i" after it. A screen reader says it after the name. */
      info?: ReactNode;
      /** The name for a screen reader. */
      'aria-label'?: Name<Own> | undefined;
      /** The `id` of the element with the name. */
      'aria-labelledby'?: Name<Other> | undefined;
    };

export type ToggleProps<
  Label extends ReactNode = ReactNode,
  Own extends string = string,
  Other extends string = string,
> = ToggleBase & Named<Label, Own, Other> & Checked;
