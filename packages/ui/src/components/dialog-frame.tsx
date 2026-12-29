'use client';

import { type ForwardedRef, useEffect, useRef } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import type { ReactElement, ReactNode } from 'react';
import type { OpenableWindow, Title } from './closed-types.ts';
import { IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { CloseIcon } from './icons.tsx';
import { focusOf, rootOf, type Closing, type FinalFocus, type InitialFocus } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { useWords } from './words.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface DialogFrameBase<Heading extends ReactNode = ReactNode> extends Omit<NativeProps<'div'>, 'title'> {
  title: Title<Heading>;
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** The buttons at the bottom. `DialogClose` is a button that closes. */
  actions?: ReactNode;
}

export type DialogFrameProps<Heading extends ReactNode = ReactNode> = DialogFrameBase<Heading> &
  OpenableWindow<ReactElement> &
  Closing &
  InitialFocus &
  FinalFocus;

/**
 * The content of a dialog. A part that scrolls gets a place in the order of the Tab key, so that the
 * arrow keys scroll it.
 */
function Body({ children }: { children: ReactNode }): ReactElement {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const part = outer.current;
    if (!part || !inner.current) return undefined;
    const observer = new ResizeObserver(() => {
      if (part.scrollHeight > part.clientHeight) part.tabIndex = 0;
      else part.removeAttribute('tabindex');
    });
    observer.observe(part);
    observer.observe(inner.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={outer} className="nd-modal-body nd">
      <div className="nd-part nd" ref={inner}>
        {children}
      </div>
    </div>
  );
}

/** What a dialog and a drawer share. */
export const DialogFrame = withRef(function DialogFrame<Heading extends ReactNode>(
  {
    trigger,
    title,
    description,
    actions,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    initialFocus,
    finalFocus,
    className,
    children,
    ...rest
  }: DialogFrameProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const [direction, read] = useDirectionOf();
  const words = useWords();
  return (
    <BaseDialog.Root {...rootOf({ open, defaultOpen, onOpenChange, onClosed }, read)}>
      {trigger ? <BaseDialog.Trigger ref={read} render={trigger} /> : null}
      <BaseDialog.Portal container={usePortalContainer()}>
        <BaseDialog.Backdrop className="nd-backdrop nd" />
        <BaseDialog.Popup
          dir={direction}
          {...rest}
          ref={ref}
          initialFocus={focusOf(initialFocus)}
          finalFocus={focusOf(finalFocus)}
          className={cx('nd-modal', className)}
        >
          <BaseDialog.Title className="nd-modal-title nd">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="nd-modal-description nd">{description}</BaseDialog.Description>
          ) : null}
          {children ? <Body>{children}</Body> : null}
          {actions ? <div className="nd-modal-actions nd">{actions}</div> : null}
          {/* It is last, so that the focus starts in the content. */}
          <BaseDialog.Close
            render={
              <IconButton label={words.close} className="nd-modal-close nd">
                <CloseIcon />
              </IconButton>
            }
          />
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
});
