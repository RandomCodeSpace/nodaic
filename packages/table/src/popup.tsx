import { Button } from '@nodaic/ui';
import { Floating, Trigger, tabStops, usePopup, useScrollMark } from '@nodaic/ui/internal';
import { useId, useRef, type ReactElement, type ReactNode } from 'react';

interface PopupProps {
  /** The text of the button. It is also the name of the popup. */
  label: string;
  /** How many things are on. The button shows it. */
  count?: string | undefined;
  children: ReactNode;
}

/** A button that opens a small panel. */
export function Popup({ label, count, children }: PopupProps): ReactElement {
  useScrollMark();
  const id = useId();
  const button = useRef<HTMLElement>(null);
  const state = usePopup({});
  return (
    <>
      <Trigger
        popup={id}
        shown={state.shown}
        target={button}
        onPress={() => {
          if (state.shown) state.leave('press');
          else state.change(true, 'press');
        }}
      >
        <Button>
          {label}
          {count === undefined ? null : <span className="nd-data-count nd">{count}</span>}
        </Button>
      </Trigger>
      {state.shown ? (
        <Floating
          id={id}
          kind="popover"
          state={state}
          anchor={button}
          control={() => button.current}
          wish={wish}
          around="nd-data-layer"
          first={(popup) => tabStops(popup, () => true)[0] ?? null}
          aria-label={label}
          className="nd-data-float nd-data-popup nd"
        >
          {children}
        </Floating>
      ) : null}
    </>
  );
}

const wish = { side: 'bottom', align: 'start', gap: 6 } as const;
