'use client';

import {
  useContext,
  useId,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
import { Spinner } from './spinner.tsx';
import { tones, type Tone } from './tone.ts';
import type {
  ButtonBase,
  ButtonLook,
  ButtonVariant,
  IconButtonBase,
  IconToned,
  Toned,
} from './button-types.ts';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export type { ButtonSize, ButtonVariant } from './button-types.ts';

export type ButtonProps = ButtonBase & Toned;

function ignore(event: SyntheticEvent): void {
  event.preventDefault();
}

/** The types permit no other tone, but an application can be in JavaScript. */
function toneFor(variant: ButtonVariant, tone: Tone | undefined): Tone | undefined {
  if (variant === 'primary') return tone === 'danger' ? tone : undefined;
  if (variant === 'secondary') return tone === 'warning' || tone === 'danger' ? tone : undefined;
  return variant === 'quiet' || variant === 'link' ? tones.find((one) => one === tone) : undefined;
}

/** A button that is off, but can have the focus. The browser would still send a form or a click. */
const inactive: Pick<
  ComponentProps<'button'>,
  'onClick' | 'onPointerDown' | 'onMouseDown' | 'onKeyDown' | 'onKeyUp'
> = {
  onClick: ignore,
  onPointerDown: ignore,
  onMouseDown: undefined,
  onKeyDown: (event) => {
    // The other keys are for what is around it, for example a list.
    if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
  },
  onKeyUp: undefined,
};

export const Button = withRef(function Button(
  {
    variant = 'secondary',
    size = 'medium',
    tone,
    raised = false,
    round = false,
    flush = false,
    quiet = false,
    busy = false,
    disabled = false,
    className,
    children,
    ...rest
  }: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  // In server HTML, only the `disabled` attribute stops a second press.
  const started = useStarted();
  // A button that is off must get the pointer and the focus, so that its tooltip can say why.
  const tooltip = useContext(TooltipTriggerContext);
  const off = disabled || busy;
  const reachable = off && (busy || tooltip) && started;
  return (
    <button
      type="button"
      // Safari gives the focus to a button after a click only with this.
      tabIndex={0}
      {...rest}
      {...(reachable ? inactive : undefined)}
      ref={ref}
      disabled={off && !reachable}
      aria-disabled={reachable || rest['aria-disabled'] || undefined}
      aria-busy={busy || undefined}
      className={cx('nd-button', className)}
      // An application can keep a button in the focus with `aria-disabled` and its own handlers.
      data-disabled={
        off || rest['aria-disabled'] === true || rest['aria-disabled'] === 'true' ? '' : undefined
      }
      data-variant={variant}
      data-tone={toneFor(variant, tone)}
      data-raised={raised ? '' : undefined}
      data-round={round ? '' : undefined}
      data-flush={flush && variant === 'quiet' ? (flush === 'end' ? 'end' : 'start') : undefined}
      data-quiet={quiet && variant === 'link' ? '' : undefined}
      data-size={size}
    >
      {busy ? <Spinner className="nd-button-busy nd" /> : null}
      {children}
    </button>
  );
});

/** With a `reason`, the button stays reachable. Its title says why it is off, and so does the menu of a held `Message`. */
export type IconButtonProps<
  Label extends string = string,
  Disabled extends boolean | undefined = boolean | undefined,
> = IconButtonBase<Label, Disabled> & IconToned;

/** `Button` looks again if the tone and `flush` fit. */
function lookOf(variant: ButtonVariant, tone: Tone | undefined, flush: IconToned['flush']): Toned {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the types of `IconButton` permit the same pairs
  return { variant, tone, flush } as Toned;
}

export const IconButton = withRef(function IconButton<
  Label extends string,
  Disabled extends boolean | undefined = undefined,
>(
  {
    label,
    variant = 'quiet',
    tone,
    flush = false,
    disabled = false,
    reason,
    className,
    children,
    ...rest
  }: IconButtonProps<Label, Disabled>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  // A `Tooltip` shows the name, so the title of the browser would show it a second time.
  const tooltip = useContext(TooltipTriggerContext);
  const started = useStarted();
  const id = useId();
  const why = disabled && reason ? reason : undefined;
  // A person and a screen reader must get to the button to learn why it is off.
  const reachable = why !== undefined && started;
  return (
    <Button
      title={tooltip ? undefined : why === undefined ? label : `${label}\n${why}`}
      {...rest}
      {...(why === undefined
        ? undefined
        : { 'aria-describedby': [rest['aria-describedby'], id].filter(Boolean).join(' ') })}
      {...(reachable ? { ...inactive, 'aria-disabled': true } : { disabled })}
      {...lookOf(oneOf(variant, ['quiet', 'primary', 'secondary', 'danger'], 'quiet'), tone, flush)}
      ref={ref}
      aria-label={label}
      // The menu of a held message shows it. The text below is only for a screen reader: a visible text must be in the name.
      data-nd-reason={why}
      className={cx('nd-icon-button', className)}
    >
      {children}
      {why === undefined ? null : (
        <span id={id} className="nd-hidden nd">
          {why}
        </span>
      )}
    </Button>
  );
});

interface ButtonLinkBase extends NativeProps<'a'>, Omit<ButtonLook, 'variant' | 'tone'> {
  href: string;
}

type ButtonLinkForm =
  | { variant?: Exclude<ButtonVariant, 'link'>; tone?: never; quiet?: never }
  | {
      /** A link beside buttons that also look as links. In a sentence, use `Link`. */
      variant: 'link';
      tone?: Tone | undefined;
      /** The color of the text or of the `tone`, with a line only at the pointer and the focus. */
      quiet?: boolean;
    };

export type ButtonLinkProps = ButtonLinkBase & ButtonLinkForm;

/** A link that looks as a button. Use it when the press goes to a different page. */
export const ButtonLink = withRef(function ButtonLink(
  {
    variant = 'secondary',
    size = 'medium',
    raised = false,
    tone,
    quiet = false,
    round = false,
    className,
    children,
    ...rest
  }: ButtonLinkProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  return (
    <a
      rel={rest.target === '_blank' ? 'noopener noreferrer' : undefined}
      {...rest}
      ref={ref}
      className={cx('nd-button', className)}
      data-variant={variant}
      data-tone={variant === 'link' ? toneFor(variant, tone) : undefined}
      data-quiet={quiet && variant === 'link' ? '' : undefined}
      data-size={size}
      data-round={round ? '' : undefined}
      data-raised={raised ? '' : undefined}
    >
      {children}
    </a>
  );
});

export interface IconLinkProps<Label extends string = string> extends Omit<
  ButtonLinkBase,
  'aria-label' | 'children'
> {
  variant?: Exclude<ButtonVariant, 'link'>;
  /** The name of the page. A screen reader says it, and it is the title of the link. */
  label: Name<Label>;
  children: ReactNode;
}

/** A link that looks as an `IconButton`. */
export const IconLink = withRef(function IconLink<Label extends string>(
  { label, variant = 'quiet', className, ...rest }: IconLinkProps<Label>,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  const tooltip = useContext(TooltipTriggerContext);
  return (
    <ButtonLink
      title={tooltip ? undefined : label}
      {...rest}
      ref={ref}
      variant={variant}
      aria-label={label}
      className={cx('nd-icon-button', className)}
    />
  );
});
