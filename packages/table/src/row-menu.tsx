import { MenuItem, SharedMenu, type MenuLink } from '@nodaic/ui';
import { useEffect, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import type { RowAction } from './types.ts';

interface RowMenuProps {
  /** Joins the menu with the button in each row. The key is the key of the row. */
  menu: MenuLink;
  /** The present actions of a row, and nothing for a row that is gone. */
  actionsOf: (row: string) => readonly RowAction[];
  /** The box of the table. */
  box: RefObject<HTMLElement | null>;
}

/** The one menu of the table. A menu for each row makes the scroll slow. */
export function RowMenu({ menu, actionsOf, box }: RowMenuProps): ReactElement {
  const [open, setOpen] = useState(false);
  // In a narrow table, the actions with an icon are in the menu too.
  const [narrow, setNarrow] = useState(false);
  return (
    <SharedMenu
      menu={menu}
      align="end"
      open={open}
      onOpenChange={(next) => {
        setNarrow(box.current?.querySelector('.nd-data-quick')?.getClientRects().length === 0);
        setOpen(next);
      }}
      className="nd-data-menu nd"
    >
      {(row) => {
        const actions = actionsOf(row).filter((action) => narrow || !action.icon);
        if (actions.length === 0) return <Gone tell={() => setOpen(false)} />;
        return actions.map(({ label, danger, disabled = false, onSelect }) => (
          <MenuItem key={label} disabled={disabled} tone={danger ? 'danger' : 'neutral'} onClick={onSelect}>
            {label}
          </MenuItem>
        ));
      }}
    </SharedMenu>
  );
}

/** The row or its actions went away while the menu was open. */
function Gone({ tell }: { tell: () => void }): ReactNode {
  useEffect(tell);
  return null;
}
