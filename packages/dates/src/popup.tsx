import { CalendarIcon, IconButton } from '@nodaic/ui';
import { Floating, Trigger, usePopup, useScrollMark } from '@nodaic/ui/internal';
import { useId, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';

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

/** The button with the calendar and its popup. */
export function Popup(props: PopupProps): ReactElement {
  useScrollMark();
  const { open, onOpenChange, anchor, openLabel, label, disabled, children } = props;
  const id = useId();
  const button = useRef<HTMLElement>(null);
  const state = usePopup({ open, onOpenChange });
  return (
    <>
      <Trigger
        popup={id}
        shown={open}
        target={button}
        onPress={() => {
          if (open) state.leave('press');
          else state.change(true, 'press');
        }}
      >
        <IconButton label={openLabel} disabled={disabled} className="nd-date-button nd">
          <CalendarIcon />
        </IconButton>
      </Trigger>
      {open ? (
        <Floating
          id={id}
          kind="popover"
          state={state}
          anchor={anchor}
          control={() => button.current}
          wish={wish}
          around="nd-date-layer"
          first={(popup) => popup.querySelector<HTMLElement>('.nd-day-button[tabindex="0"]')}
          aria-label={label}
          className="nd-date-popup nd"
        >
          {children}
        </Floating>
      ) : null}
    </>
  );
}

const wish = { side: 'bottom', align: 'start', gap: 6 } as const;
