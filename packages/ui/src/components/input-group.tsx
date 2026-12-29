'use client';

import type { ForwardedRef, MouseEvent, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** A press beside the text of the input also goes to the input. */
function focusInput(event: MouseEvent<HTMLElement>): void {
  if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea')) return;
  event.preventDefault();
  event.currentTarget.querySelector<HTMLElement>('.nd-input')?.focus();
}

/** The box of an input that has more parts. The input inside has no box of its own. */
export const Frame = withRef(function Frame(
  { className, onMouseDown, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      role="presentation"
      className={cx('nd-frame', className)}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        focusInput(event);
      }}
    />
  );
});

interface FrameButtonProps extends Omit<NativeProps<'button'>, 'type' | 'className'> {
  label: string;
}

/** A small button with an icon. It does not load the code of `Button`. */
export function FrameButton({ label, ...rest }: FrameButtonProps): ReactElement {
  return (
    <button
      title={label}
      aria-label={label}
      {...rest}
      type="button"
      className="nd-button nd-icon-button nd"
      data-variant="quiet"
    />
  );
}

export interface InputGroupProps extends NativeProps<'div'> {
  /** A text, an icon or a button before the input. */
  start?: ReactNode;
  /** A text, an icon or a button after the input. */
  end?: ReactNode;
  /** One `TextInput` or `Select`. Its label must also name a unit that `start` or `end` shows. */
  children: ReactNode;
}

/** Puts a text, an icon or a button into the box of an input. */
export const InputGroup = withRef(function InputGroup(
  { start, end, children, ...rest }: InputGroupProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <Frame {...rest} ref={ref}>
      {start ? <span className="nd-frame-part nd">{start}</span> : null}
      {children}
      {end ? <span className="nd-frame-part nd">{end}</span> : null}
    </Frame>
  );
});
