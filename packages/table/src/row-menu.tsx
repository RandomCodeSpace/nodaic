import { Menu } from '@base-ui/react/menu';
import { usePortalContainer } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';
import type { RowAction } from './types.ts';

export interface OpenMenu {
  label: string;
  /** The button in the row. The menu stands at it, and the focus goes back to it. */
  button: HTMLElement;
  /** The key of the row. The actions can change while the menu is open. */
  row: string;
  /** Only the actions that are not a button in the row. */
  others: boolean;
  /** The press came from the keyboard, so the first action gets the focus. */
  keyboard: boolean;
}

/**
 * The one menu of the table. A menu for each row makes the scroll slow. The `Menu` parts of
 * `@nodaic/ui` can replace the parts here.
 */
export function RowMenu({
  menu,
  actions,
  open,
  onClose,
}: {
  menu: OpenMenu | null;
  /** The present actions of the row. */
  actions: readonly RowAction[];
  open: boolean;
  onClose: () => void;
}): ReactElement {
  const container = usePortalContainer();
  const first = useRef<HTMLElement>(null);
  return (
    <Menu.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      onOpenChangeComplete={(opened) => {
        if (opened && menu?.keyboard) first.current?.focus();
      }}
    >
      <Menu.Portal container={container}>
        <Menu.Positioner
          className="nd-data-layer"
          anchor={menu?.button ?? null}
          align="end"
          sideOffset={4}
          collisionPadding={8}
        >
          <Menu.Popup
            className="nd-data-float nd-data-menu"
            aria-label={menu?.label}
            finalFocus={() => menu?.button ?? true}
          >
            {actions.map((action, index) => (
              <Menu.Item
                key={action.label}
                ref={index === 0 ? first : undefined}
                className="nd-data-item"
                disabled={action.disabled ?? false}
                data-danger={action.danger || undefined}
                onClick={action.onSelect}
              >
                {action.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
