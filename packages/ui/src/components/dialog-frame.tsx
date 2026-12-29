'use client';

import { type ForwardedRef, useEffect, useRef } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { CloseIcon } from './icons.tsx';
import { usePortalContainer } from './theme.tsx';
import { useWords } from './words.tsx';
import { withRef } from './with-ref.ts';

export interface DialogFrameProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** The button that opens it. Without one, use `open`. */
  trigger?: ReactElement;
  title: ReactNode;
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** The buttons at the bottom. `DialogClose` is a button that closes. */
  actions?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The name of the button at the corner. */
  closeLabel?: string;
}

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
    <div ref={outer} className="nd-modal-body">
      <div ref={inner}>{children}</div>
    </div>
  );
}

/** What a dialog and a drawer share. */
export const DialogFrame = withRef(function DialogFrame(
  {
    trigger,
    title,
    description,
    actions,
    open,
    defaultOpen,
    onOpenChange,
    closeLabel,
    className,
    children,
    ...rest
  }: DialogFrameProps,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const [direction, read] = useDirectionOf();
  const words = useWords();
  return (
    <BaseDialog.Root
      {...(open === undefined ? {} : { open })}
      {...(defaultOpen === undefined ? {} : { defaultOpen })}
      onOpenChange={(next, details) => {
        read(details.trigger);
        onOpenChange?.(next);
      }}
    >
      {trigger ? <BaseDialog.Trigger ref={read} render={trigger} /> : null}
      <BaseDialog.Portal container={usePortalContainer()}>
        <BaseDialog.Backdrop className="nd-backdrop" />
        <BaseDialog.Popup dir={direction} {...rest} ref={ref} className={cx('nd-modal', className)}>
          <BaseDialog.Title className="nd-modal-title">{title}</BaseDialog.Title>
          {description ? (
            <BaseDialog.Description className="nd-modal-description">{description}</BaseDialog.Description>
          ) : null}
          {children ? <Body>{children}</Body> : null}
          {actions ? <div className="nd-modal-actions">{actions}</div> : null}
          {/* It is last, so that the focus starts in the content. */}
          <BaseDialog.Close
            render={
              <IconButton label={closeLabel ?? words.close} className="nd-modal-close">
                <CloseIcon />
              </IconButton>
            }
          />
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
});
