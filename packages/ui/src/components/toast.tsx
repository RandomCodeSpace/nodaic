'use client';

import { Toast as BaseToast } from '@base-ui/react/toast';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { Button, IconButton } from './button.tsx';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import { Dot } from './dot.tsx';
import { usePortalContainer } from './theme.tsx';
import { tones, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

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

export interface ToasterProps extends Omit<NativeProps<'div'>, 'children'> {
  /**
   * `corner` is the lower corner at the end of the line. `top` is the middle of the upper edge, for a page with a field
   * or a button in that corner. To change the distance to the edge, give a class with a `margin-block`.
   */
  place?: 'corner' | 'top';
}

/** The place of the messages. Put one in the application, inside the `Theme` if there is one. */
export const Toaster = withRef(function Toaster(
  { place = 'corner', className, ...rest }: ToasterProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const top = place === 'top';
  return (
    <BaseToast.Provider toastManager={manager}>
      <BaseToast.Portal container={usePortalContainer()}>
        <BaseToast.Viewport
          aria-label={words.notifications}
          {...rest}
          ref={ref}
          className={cx('nd-toaster', className)}
          data-place={top ? 'top' : undefined}
        >
          <Messages closeLabel={words.close} top={top} />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
});

function Messages({ closeLabel, top }: { closeLabel: string; top: boolean }): ReactElement[] {
  return BaseToast.useToastManager().toasts.map((message) => (
    <BaseToast.Root
      key={message.id}
      toast={message}
      swipeDirection={top ? ['up', 'left', 'right'] : ['down', 'right']}
      className="nd-popup nd-toast nd"
      data-tone={message.type}
    >
      <Dot tone={tones.find((tone) => tone === message.type) ?? 'neutral'} />
      <div className="nd-toast-text nd">
        <BaseToast.Title className="nd-toast-title nd" />
        <BaseToast.Description className="nd-toast-description nd" />
        {message.actionProps ? (
          <BaseToast.Action render={<Button size="small" className="nd-toast-action nd" />} />
        ) : null}
      </div>
      <BaseToast.Close
        render={
          <IconButton label={closeLabel} tone="neutral" className="nd-close nd">
            <CloseIcon />
          </IconButton>
        }
      />
    </BaseToast.Root>
  ));
}
