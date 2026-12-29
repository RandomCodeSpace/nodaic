import { Popover } from '@base-ui/react/popover';
import { IconButton, usePortalContainer } from '@nodaic/ui';
import { useRef, type ReactElement, type ReactNode, type RefObject } from 'react';

interface PopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The control that the popup stands at. */
  anchor: RefObject<HTMLElement | null>;
  /** The name of the button. */
  openLabel: string;
  label: string;
  disabled: boolean;
  children: ReactNode;
}

/** The button with the calendar and its popup. `Popover` of `@nodaic/ui` can replace the parts here. */
export function Popup(props: PopupProps): ReactElement {
  const { open, onOpenChange, anchor, openLabel, label, disabled, children } = props;
  const container = usePortalContainer();
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
      }}
    >
      <Popover.Trigger
        disabled={disabled}
        render={
          <IconButton label={openLabel} className="nd-date-button nd">
            <svg
              viewBox="0 0 16 16"
              width="16"
              height="16"
              aria-hidden="true"
              focusable="false"
              className="nd-icon nd"
            >
              <path d="M2.5 4.5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1zM2.5 6.75h11M5.25 2v3M10.75 2v3" />
            </svg>
          </IconButton>
        }
      />
      <Popover.Portal container={container}>
        <Popover.Positioner
          className="nd-date-layer nd"
          anchor={anchor}
          align="start"
          sideOffset={6}
          collisionPadding={0}
        >
          <Popover.Popup
            ref={popup}
            aria-label={label}
            className="nd-date-popup nd"
            initialFocus={() =>
              popup.current?.querySelector<HTMLElement>('.nd-day-button[tabindex="0"]') ?? true
            }
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
