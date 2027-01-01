'use client';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { useBackButton } from './back-button.ts';
import type { Name, OpenablePopup } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseButton } from './close-button.tsx';
import type { Closing, FinalFocus } from './popup.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { WindowTitle } from './window-head.tsx';
import { useWindow, Window } from './window.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface LaunchBase<Label extends string = string> extends Omit<
  NativeProps<'button'>,
  'children' | 'defaultValue' | 'value' | 'formAction'
> {
  /** The text of the button that opens it. */
  label: Name<Label>;
}

export type LaunchProps<Label extends string = string> = LaunchBase<Label> &
  OpenablePopup &
  Closing &
  FinalFocus;

interface ActionDialogParts {
  children: ReactNode;
  popupClass: string;
  /** The part has a different button that opens it. */
  noButton?: boolean;
  popupKeyDown?: NativeProps<'div'>['onKeyDown'];
}
/** The window of a part that has its own button. */
export const ActionDialog = withRef(function ActionDialog(
  {
    label,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    finalFocus,
    className,
    disabled = false,
    children,
    popupClass,
    noButton = false,
    popupKeyDown,
    ...rest
  }: LaunchProps & ActionDialogParts,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  useScrollMark();
  const state = useWindow({ open, defaultOpen, onOpenChange, onClosed, closeOnBack: false });
  // A large picture is a place of its own for a person, also without a `BackProvider`.
  useBackButton(state.shown, () => void state.leave('back'));
  return (
    <Window
      kind="lightbox"
      state={state}
      titled
      trigger={
        noButton ? undefined : (
          <button
            type="button"
            {...rest}
            disabled={disabled}
            ref={ref}
            className={cx('nd-button', className)}
          >
            {label}
          </button>
        )
      }
      onKeyDown={popupKeyDown}
      finalFocus={finalFocus}
      className={cx('nd-action-dialog', popupClass)}
    >
      <div className="nd-action-head nd">
        <WindowTitle of={state.id} className="nd-action-title nd">
          {label}
        </WindowTitle>
        <CloseButton onClick={() => state.leave('close-button')} />
      </div>
      {children}
    </Window>
  );
});
