'use client';

import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { useId, useState, type ReactElement, type ReactNode, type ForwardedRef } from 'react';
import type { Title } from './closed-types.ts';
import { useDirectionOf } from './direction.ts';
import { oneOf } from './one-of.ts';
import { usePortalContainer } from './theme.tsx';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TooltipProviderProps {
  /** The time in milliseconds before a tooltip opens. The next one opens at once. */
  delay?: number;
  children: ReactNode;
}

/** Put one around the application, so that all tooltips share the delay. */
export function TooltipProvider({ delay = 600, children }: TooltipProviderProps): ReactElement {
  return <BaseTooltip.Provider delay={delay}>{children}</BaseTooltip.Provider>;
}

export interface TooltipProps<Hint extends ReactNode = ReactNode> extends Omit<
  NativeProps<'button'>,
  'children' | 'content'
> {
  /** A few words. A touch screen does not show them, so the control must be clear without them. */
  text: Title<Hint>;
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** One control. A `Button` that is off stays reachable, so that it can say why. */
  children: ReactElement;
}

export const Tooltip = withRef(function Tooltip<Hint extends ReactNode>(
  { text, side = 'top', children, ...rest }: TooltipProps<Hint>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [direction, read] = useDirectionOf();
  return (
    <BaseTooltip.Root
      open={open}
      onOpenChange={(next, details) => {
        read(details.trigger);
        setOpen(next);
      }}
    >
      {/* Props from outside go on, so that the trigger of a menu can have a tooltip. */}
      <TooltipTriggerContext.Provider value={true}>
        <BaseTooltip.Trigger
          {...rest}
          ref={ref}
          render={children}
          {...(open ? { 'aria-describedby': id } : {})}
        />
      </TooltipTriggerContext.Provider>
      <BaseTooltip.Portal container={usePortalContainer()}>
        <BaseTooltip.Positioner
          className="nd-positioner"
          positionMethod="fixed"
          dir={direction}
          side={oneOf(side, ['top', 'bottom', 'left', 'right'], 'top')}
          sideOffset={6}
          collisionPadding={8}
        >
          <BaseTooltip.Popup id={id} role="tooltip" className="nd-popup nd-tooltip">
            {text}
          </BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
});
