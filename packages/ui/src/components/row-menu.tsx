import { Fragment, type ReactElement } from 'react';
import type { Off } from './closed-types.ts';
import { OwnItem, OwnSeparator, OwnSubmenu } from './menu-item.tsx';
import type { ItemAction } from './row-tools.tsx';

/** The items of the menu of a row. They load with the menu. */
export function itemsFor(actions: readonly ItemAction[], run: (action: ItemAction) => void): ReactElement[] {
  return actions.map((action, at) => {
    const { value, label, icon, detail, hint, group, danger, items, href, movesFocus, off } = action;
    const state: Off = off === undefined ? {} : { disabled: true, reason: off };
    const look = { icon, detail, hint, ...state };
    return (
      <Fragment key={value}>
        {group && at > 0 ? <OwnSeparator /> : null}
        {items ? (
          <OwnSubmenu {...look} label={label}>
            {() => itemsFor(items, run)}
          </OwnSubmenu>
        ) : (
          <OwnItem
            {...look}
            {...(href === undefined ? undefined : { href })}
            tone={danger ? 'danger' : 'neutral'}
            movesFocus={movesFocus === true}
            onClick={() => run(action)}
          >
            {label}
          </OwnItem>
        )}
      </Fragment>
    );
  });
}
