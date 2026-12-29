'use client';
import { Dialog } from '@base-ui/react/dialog';
import type { ForwardedRef, ReactElement, ReactNode, RefObject } from 'react';
import type { Name, OpenablePopup } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { focusOf, rootOf, type Closing, type FinalFocus } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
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
  popupClass?: string;
  /** The part has a different button that opens it. */
  noButton?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
  popupKeyDown?: NativeProps<'div'>['onKeyDown'];
}
export const ActionDialog = withRef(function ActionDialog(
  {
    label,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    finalFocus,
    className,
    children,
    popupClass,
    noButton = false,
    initialFocus,
    popupKeyDown,
    ...rest
  }: LaunchProps & ActionDialogParts,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const container = usePortalContainer();
  return (
    <Dialog.Root {...rootOf({ open, defaultOpen, onOpenChange, onClosed })}>
      {noButton ? null : (
        <Dialog.Trigger {...rest} ref={ref} className={cx('nd-button', className)}>
          {label}
        </Dialog.Trigger>
      )}
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="nd-action-backdrop nd" />
        <Dialog.Popup
          onKeyDown={popupKeyDown}
          initialFocus={initialFocus}
          finalFocus={focusOf(finalFocus)}
          className={cx('nd-action-dialog', popupClass)}
        >
          <div className="nd-action-head nd">
            <Dialog.Title>{label}</Dialog.Title>
            <Dialog.Close
              className="nd-button nd-icon-button nd"
              data-variant="quiet"
              aria-label={words.close}
            >
              <CloseIcon />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
});
