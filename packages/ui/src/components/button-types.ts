import type { ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import type { NativeProps } from './native-props.ts';
import type { Tone } from './tone.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'link';
export type ButtonSize = 'medium' | 'small' | 'tiny';

export interface ButtonLook {
  /**
   * Use one `primary` button for each view. `danger` is for the button that causes a loss. `link` is for a button in a
   * sentence.
   */
  variant?: ButtonVariant;
  /** The button lies over content that scrolls, so it has a solid surface and a shadow. */
  raised?: boolean;
  /** A circle, or a pill with words: the one main action of a field, for example to send a message. */
  round?: boolean;
  /** `tiny` is for a row of a list. It reacts to a press in a larger area than it shows. */
  size?: ButtonSize;
  /**
   * The meaning. A `quiet` or `link` button takes the color for its text, and with `neutral` it is grey until the pointer
   * or the focus is on it. A `primary` button can only be `danger`: it is red, for the last step before a loss. A
   * `secondary` button can be `warning`, for a choice that permits more than the one beside it, or `danger`, for example to
   * stop something that runs.
   */
  tone?: Tone;
}

/** The variants that can have a tone. */
export type Toned =
  | { variant: 'primary'; tone?: 'danger' | undefined; flush?: never; quiet?: never }
  | {
      variant?: 'secondary' | undefined;
      tone?: 'warning' | 'danger' | undefined;
      flush?: never;
      quiet?: never;
    }
  | { variant: 'danger'; tone?: never; flush?: never; quiet?: never }
  | {
      variant: 'link';
      tone?: Tone | undefined;
      /** The color of the text or of the `tone`, with a line only at the pointer and the focus. Not for a sentence. */
      quiet?: boolean;
      flush?: never;
    }
  | {
      quiet?: never;
      variant: 'quiet';
      tone?: Tone | undefined;
      /**
       * The words start at the edge of the text around the button, for example in a list of such buttons. With `end`, they
       * end there, for example in the head of a page.
       */
      flush?: boolean | 'start' | 'end';
    };

export interface ButtonBase extends Omit<NativeProps<'button'>, 'formAction'>, ButtonLook {
  /** An address. React writes an inline script for a function, and a strict content policy blocks that. */
  formAction?: string;
  /** Shows that the action runs. The button keeps its focus and its width, and ignores more presses. */
  busy?: boolean;
}

export interface IconButtonBase<
  Label extends string,
  Disabled extends boolean | undefined = boolean | undefined,
> extends Omit<ButtonBase, 'aria-label' | 'children' | 'variant' | 'disabled'> {
  variant?: Exclude<ButtonVariant, 'link'>;
  /** The name of the action. A screen reader says it, and it is the title of the button. */
  label: Name<Label>;
  disabled?: Disabled;
  /**
   * Why it is off. The title of the button and the menu of a held `Message` show it, and a screen reader says it. A reason
   * without `disabled` does not compile. This is no `Off`, because then a `variant` that can have two values would not fit.
   */
  reason?: Disabled extends boolean ? string | undefined : undefined;
  children: ReactNode;
}

/** The variants of an `IconButton` that can have a tone. */
export type IconToned =
  | { variant: 'primary'; tone?: 'danger' | undefined; flush?: never }
  | { variant: 'secondary'; tone?: 'warning' | 'danger' | undefined; flush?: never }
  | { variant: 'danger'; tone?: never; flush?: never }
  | {
      variant?: 'quiet' | undefined;
      tone?: Tone | undefined;
      /** The icon starts at the edge of the text around the button. With `end`, it ends there. */
      flush?: boolean | 'start' | 'end';
    };
