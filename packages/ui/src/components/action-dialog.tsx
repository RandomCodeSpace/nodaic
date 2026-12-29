'use client';
import { Dialog } from '@base-ui/react/dialog';
import type { ForwardedRef, ReactElement, ReactNode, RefObject } from 'react';
import type { Name, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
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

export type LaunchProps<Label extends string = string> = LaunchBase<Label> & Openable;

interface ActionDialogParts {
  children: ReactNode;
  popupClass?: string;
  initialFocus?: RefObject<HTMLElement | null>;
  popupKeyDown?: NativeProps<'div'>['onKeyDown'];
}
export const ActionDialog = withRef(function ActionDialog(
  {
    label,
    open,
    defaultOpen,
    onOpenChange,
    className,
    children,
    popupClass,
    initialFocus,
    popupKeyDown,
    ...rest
  }: LaunchProps & ActionDialogParts,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const container = usePortalContainer();
  return (
    <Dialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <Dialog.Trigger {...rest} ref={ref} className={cx('nd-button', className)}>
        {label}
      </Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Backdrop className="nd-action-backdrop" />
        <Dialog.Popup
          onKeyDown={popupKeyDown}
          initialFocus={initialFocus}
          className={cx('nd-action-dialog', popupClass)}
        >
          <div className="nd-action-head">
            <Dialog.Title>{label}</Dialog.Title>
            <Dialog.Close className="nd-button nd-icon-button" data-variant="quiet" aria-label={words.close}>
              <CloseIcon />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
});
