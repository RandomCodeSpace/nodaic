import { Popover } from '@base-ui/react/popover';
import { Button, usePortalContainer } from '@nodaic/ui';
import { openAs, ownKeys, usePopup, useScrollMark } from '@nodaic/ui/internal';
import type { ReactElement, ReactNode } from 'react';

interface PopupProps {
  /** The text of the button. It is also the name of the popup. */
  label: string;
  /** How many things are on. The button shows it. */
  count?: string | undefined;
  children: ReactNode;
}

/** A button that opens a small panel. `Popover` of `@nodaic/ui` can replace this file. */
export function Popup({ label, count, children }: PopupProps): ReactElement {
  useScrollMark();
  const container = usePortalContainer();
  const { root } = usePopup({});
  return (
    <Popover.Root {...root}>
      <Popover.Trigger render={<Button />}>
        {label}
        {count === undefined ? null : <span className="nd-data-count nd">{count}</span>}
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Positioner className="nd-data-layer nd" align="start" sideOffset={6} collisionPadding={8}>
          <Popover.Popup
            render={openAs('popover')}
            onKeyDown={ownKeys()}
            className="nd-data-float nd-data-popup nd"
            aria-label={label}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
