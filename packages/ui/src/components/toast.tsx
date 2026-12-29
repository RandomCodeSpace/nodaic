'use client';

import { Toast as BaseToast } from '@base-ui/react/toast';
import type { ComponentProps, ForwardedRef, ReactElement, ReactNode } from 'react';
import { Button, IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { Dot } from './dot.tsx';
import { usePortalContainer } from './theme.tsx';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  /** One button, for example "Undo". A press also closes the message. */
  action?: { label: string; onClick: () => void };
  /** The time in milliseconds. 0 keeps the message until the user closes it. */
  timeout?: number;
}

const manager = /* @__PURE__ */ BaseToast.createToastManager();

/**
 * Shows a short message, from any code. A `Toaster` must be in the page. It gives a function that
 * closes the message.
 */
export function toast({ title, description, tone = 'neutral', action, timeout }: ToastOptions): () => void {
  const id: string = manager.add({
    title,
    description,
    type: tone,
    // A screen reader says a fault at once.
    priority: tone === 'danger' ? 'high' : 'low',
    // A message with a button needs more time.
    timeout: timeout ?? (action ? 10_000 : 5000),
    ...(action
      ? {
          actionProps: {
            children: action.label,
            onClick: () => {
              action.onClick();
              manager.close(id);
            },
          },
        }
      : {}),
  });
  return () => manager.close(id);
}

export interface ToasterProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** The name of the area with the messages. */
  label?: string;
  closeLabel?: string;
}

/** The place of the messages. Put one in the application, inside the `Theme` if there is one. */
export const Toaster = withRef(function Toaster(
  { label, closeLabel, className, ...rest }: ToasterProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  return (
    <BaseToast.Provider toastManager={manager}>
      <BaseToast.Portal container={usePortalContainer()}>
        <BaseToast.Viewport
          aria-label={label ?? words.notifications}
          {...rest}
          ref={ref}
          className={cx('nd-toaster', className)}
        >
          <Messages closeLabel={closeLabel ?? words.close} />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
});

function Messages({ closeLabel }: { closeLabel: string }): ReactElement[] {
  return BaseToast.useToastManager().toasts.map((message) => (
    <BaseToast.Root key={message.id} toast={message} className="nd-popup nd-toast" data-tone={message.type}>
      <Dot tone={toneOf(message.type)} />
      <div className="nd-toast-text">
        <BaseToast.Title className="nd-toast-title" />
        <BaseToast.Description className="nd-toast-description" />
        {message.actionProps ? (
          <BaseToast.Action render={<Button size="small" className="nd-toast-action" />} />
        ) : null}
      </div>
      <BaseToast.Close
        render={
          <IconButton label={closeLabel}>
            <CloseIcon />
          </IconButton>
        }
      />
    </BaseToast.Root>
  ));
}

function toneOf(type: string | undefined): Tone {
  return type === 'info' || type === 'success' || type === 'warning' || type === 'danger' ? type : 'neutral';
}
