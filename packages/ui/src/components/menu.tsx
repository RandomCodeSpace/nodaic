'use client';

import {
  cloneElement,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { PopupAnchor } from './anchor.ts';
import type { Checked, Off, OpenablePopup, Title, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { buttonProps } from './menu-attributes.ts';
import { isNothing, Item, leaveMenu, OwnItem, OwnSeparator, OwnSubmenu } from './menu-item.tsx';
import { LayerContext } from './menu-layer.ts';
import { MenuPopup } from './menu-popup.tsx';
import { useSayLost } from './menu-lost.ts';
import { addMenu } from './menu-start.ts';
import { useMenuState, wishOf, type MenuItems, type MenuPhone, type MenuPlace } from './menu-state.ts';
import type { NativeProps } from './native-props.ts';
import type { Closing, FinalFocus } from './popup.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

interface MenuBase extends Omit<NativeProps<'div'>, 'children' | 'title'>, MenuPlace {
  /** The button that opens the menu, for example a `Button`. */
  trigger: ReactElement;
  /** The items. A function makes them only when the menu opens. */
  children: MenuItems;
  /**
   * The menu stands outside of this element, at its edges, and not at the button. Use it for a button in a field, so that the
   * menu never covers the words in the field.
   */
  anchor?: PopupAnchor | null;
}

export type MenuProps<Heading extends ReactNode = ReactNode> = MenuBase &
  MenuPhone<Heading> &
  OpenablePopup &
  Closing &
  FinalFocus;

/**
 * A list of actions that a button opens. A closed menu has nothing in the page, so a long list can have one in each
 * row. For the same items in each row, `SharedMenu` is lighter still.
 */
export const Menu = withRef(function Menu<Heading extends ReactNode>(
  {
    trigger,
    children,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    finalFocus,
    side,
    align,
    anchor,
    ...rest
  }: MenuProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const state = { open, defaultOpen, onOpenChange, onClosed, finalFocus };
  const sayLost = useSayLost();
  const shown = useMenuState({ ...state, add: (change) => addMenu(id, change, sayLost) });
  return (
    <>
      {cloneElement(trigger, buttonProps(id))}
      {shown.opening && (
        <MenuPopup
          {...rest}
          target={ref}
          shown={shown}
          opening={shown.opening}
          name={id}
          wish={wishOf({ side, align })}
          anchor={anchor}
        >
          {typeof children === 'function' ? children() : children}
        </MenuPopup>
      )}
    </>
  );
});

/** What each item can show. */
export interface ItemLook {
  /** An icon before the text. */
  icon?: ReactNode;
  /** A second line, which says more. */
  detail?: ReactNode;
  /** A short quiet text at the end, for example a count, or the keys that do the same. */
  hint?: ReactNode;
  /** A mark at the end, for example a `Dot`. */
  end?: ReactNode;
}

export type MenuTone = 'neutral' | 'danger' | 'attention';

interface MenuItemBase<Label extends ReactNode>
  extends Omit<NativeProps<'div'>, 'children' | 'role'>, ItemLook {
  /** The name of the action. */
  children: Title<Label>;
  /** `danger` is for an action that causes a loss. Say the loss in the text too. `attention` waits for the user. */
  tone?: MenuTone;
  /** Runs after the menu is closed and the focus is back at the button. */
  onClick?: NativeProps<'div'>['onClick'];
  /**
   * The action moves the focus itself, for example to a field that it shows. Then the focus does not go back to the
   * button first.
   */
  movesFocus?: boolean;
}

export interface MenuItemLink {
  /** The item goes to a page. A person can open it in a new tab, or copy its address. */
  href: string;
  target?: '_blank';
  /** The browser saves the file, with this name. */
  download?: string | boolean;
}

export type MenuItemProps<Label extends ReactNode = ReactNode> = MenuItemBase<Label> &
  Off &
  (MenuItemLink | { href?: never; target?: never; download?: never });

/** An action. It closes the menu. */
export const MenuItem = OwnItem;

export const MenuSeparator = OwnSeparator;

export interface MenuGroupProps<Label extends ReactNode = ReactNode> extends NativeProps<'div'> {
  /** The title above the items. */
  label: Title<Label>;
}

export const MenuGroup = withRef(function MenuGroup<Label extends ReactNode>(
  { label, className, children, ...rest }: MenuGroupProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
    <div role="group" aria-labelledby={id} {...rest} ref={ref} className={cx('nd-part', className)}>
      <div id={id} className="nd-menu-label nd">
        {label}
      </div>
      {children}
    </div>
  );
});

export interface MenuContentProps<Label extends ReactNode = ReactNode> extends Omit<
  NativeProps<'div'>,
  'role'
> {
  /** The name of the setting. */
  label: Title<Label>;
  /** `beside` puts the name and a small control in one line. */
  labelPlace?: 'above' | 'beside';
}

/**
 * A control between the items, for example a small `Segmented` or a `Slider`. The up and down keys go to it and away
 * from it, and it keeps its other keys.
 */
export const MenuContent = withRef(function MenuContent<Label extends ReactNode>(
  { label, labelPlace = 'above', className, children, ...rest }: MenuContentProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      // A menu can have only items for a screen reader. The control in it has the focus.
      role="menuitem"
      className={cx('nd-menu-content', className)}
      data-beside={labelPlace === 'beside' ? '' : undefined}
    >
      <div className="nd-menu-label nd">{label}</div>
      {children}
    </div>
  );
});

/**
 * The last part of a long menu. It stays in view while the items scroll, for example for a setting below a list of 30
 * names. Put a `MenuContent`, a `StopTrack` or an item in it.
 */
export const MenuFoot = withRef(function MenuFoot(
  { className, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const own = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(own, ref);
  useLayoutEffect(() => {
    const foot = own.current;
    const list = foot?.closest<HTMLElement>('.nd-menu');
    // An item that gets the focus must not come below the foot.
    if (foot && list) list.style.scrollPaddingBlockEnd = `${String(foot.offsetHeight)}px`;
  });
  return <div {...rest} ref={joined} className={cx('nd-menu-foot', className)} />;
});

interface MenuCheckboxItemBase<Label extends ReactNode>
  extends Omit<NativeProps<'div'>, 'children' | 'defaultChecked' | 'role'>, ItemLook {
  children: Title<Label>;
  /** What shows the state at the end of the item. */
  mark?: 'check' | 'switch';
}

export type MenuCheckboxItemProps<Label extends ReactNode = ReactNode> = MenuCheckboxItemBase<Label> &
  Off &
  Checked;

/** An item that turns one thing on or off. The menu stays open. */
export const MenuCheckboxItem = withRef(function MenuCheckboxItem<Label extends ReactNode>(
  {
    checked,
    defaultChecked = false,
    onCheckedChange,
    mark = 'check',
    onClick,
    ...rest
  }: MenuCheckboxItemProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [own, setOwn] = useState(defaultChecked);
  const on = checked ?? own;
  return (
    <Item
      {...rest}
      role="menuitemcheckbox"
      aria-checked={on}
      target={ref}
      mark={
        mark === 'switch' ? (
          <span className="nd-menu-switch nd" data-on={on || undefined}>
            <span className="nd-menu-thumb nd" />
          </span>
        ) : (
          <Check on={on} />
        )
      }
      onPress={(event) => {
        onClick?.(event);
        setOwn(!on);
        onCheckedChange?.(!on);
      }}
    />
  );
});

/** Its place is always there, so that the menu keeps its width. */
function Check({ on }: { on: boolean }): ReactElement {
  return <span className="nd-check nd" data-off={!on || undefined} />;
}

export type MenuRadioOption<Value extends string = string, Label extends ReactNode = ReactNode> = ItemLook & {
  value: Value;
  label: Title<Label>;
} & Off;

/** The names of one to three columns. */
export type MenuColumns = readonly [string] | readonly [string, string] | readonly [string, string, string];

export type MenuColumnsOption<
  Columns extends MenuColumns = MenuColumns,
  Value extends string = string,
  Label extends ReactNode = ReactNode,
> = Omit<ItemLook, 'hint' | 'end'> & {
  value: Value;
  label: Title<Label>;
  hint?: never;
  end?: never;
  /**
   * One value for each column, for example a price. It stands on the line of the label. A quiet word stands in the place of a
   * value that is `null` or `undefined`.
   */
  cells?: { readonly [Place in keyof Columns]: ReactNode } | undefined;
} & Off;

type Columned<Value extends string, Label extends ReactNode, Columns extends MenuColumns> =
  | {
      options: readonly (MenuRadioOption<Value, Label> & { cells?: never })[];
      columns?: never;
      columnsNote?: never;
    }
  | {
      options: readonly MenuColumnsOption<Columns, Value, Label>[];
      /** Columns with a value of each option, for example `['Input', 'Output']`. The menu can be wider with them. */
      columns: Columns;
      /** One line for all columns, for example their unit. A screen reader says it after the values. */
      columnsNote?: string;
    };

interface MenuRadioGroupBase<Heading extends ReactNode> extends Omit<
  NativeProps<'div'>,
  'defaultValue' | 'onChange' | 'children' | 'role'
> {
  /** The title above the items. */
  label: Title<Heading>;
  /** A choice closes the menu. Use it for a menu that has only this choice. */
  closeOnChoice?: boolean;
}

export type MenuRadioGroupProps<
  Value extends string = string,
  Heading extends ReactNode = ReactNode,
  Label extends ReactNode = ReactNode,
  Columns extends MenuColumns = MenuColumns,
> = MenuRadioGroupBase<Heading> & Columned<Value, Label, Columns> & Valued<NoInfer<Value>>;

/** The values of one option. A screen reader reads the name of the column before each value. */
function Cells({
  columns,
  cells,
  note,
}: {
  columns: MenuColumns;
  cells: readonly ReactNode[] | undefined;
  note: string | undefined;
}): ReactElement {
  const words = useWords();
  const unknown = <span className="nd-menu-unknown nd">{words.unknown}</span>;
  return (
    <span className="nd-menu-cells nd">
      {!cells || cells.every((cell) => !given(cell)) ? (
        <span className="nd-menu-cell nd" data-all="">
          <span className="nd-hidden nd">, {columns.join(', ')} </span>
          {unknown}
        </span>
      ) : (
        columns.map((column, at) => (
          <span key={column} className="nd-menu-cell nd">
            <span className="nd-hidden nd">, {column} </span>
            {given(cells[at]) ? cells[at] : unknown}
          </span>
        ))
      )}
      {note ? <span className="nd-hidden nd">, {note}</span> : null}
    </span>
  );
}

/** One choice from a few, as items of the menu. A menu that starts with it opens with the focus on the present choice. */
export const MenuRadioGroup = withRef(function MenuRadioGroup<
  Value extends string,
  Heading extends ReactNode,
  Label extends ReactNode,
  const Columns extends MenuColumns,
>(
  {
    label,
    options,
    columns,
    columnsNote,
    value,
    defaultValue,
    onValueChange,
    closeOnChoice = false,
    className,
    ...rest
  }: MenuRadioGroupProps<Value, Heading, Label, Columns>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const layer = useContext(LayerContext);
  const [own, setOwn] = useState(defaultValue);
  const id = useId();
  const chosen = value ?? own;
  const choose = (next: Value): void => {
    const tell = (): void => {
      if (next === chosen) return;
      setOwn(next);
      onValueChange?.(next);
    };
    if (closeOnChoice) leaveMenu(layer, tell);
    else tell();
  };
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
      role="group"
      aria-labelledby={id}
      {...rest}
      ref={ref}
      className={cx(columns ? 'nd-menu-columns' : 'nd-part', className)}
      data-columns={columns?.length}
      data-icons={columns && options.some(({ icon }) => !isNothing(icon)) ? '' : undefined}
    >
      {columns ? (
        <div className="nd-menu-heads nd">
          <div id={id} className="nd-menu-label nd">
            {label}
          </div>
          {/* Each value says the name of its column itself. */}
          <span className="nd-menu-cells nd" aria-hidden="true">
            {columns.map((column) => (
              <span key={column} className="nd-menu-cell nd">
                {column}
              </span>
            ))}
          </span>
          {columnsNote ? (
            <div className="nd-menu-note nd" aria-hidden="true">
              {columnsNote}
            </div>
          ) : null}
        </div>
      ) : (
        <div id={id} className="nd-menu-label nd">
          {label}
        </div>
      )}
      {options.map(({ value: name, label: text, cells, ...option }) => (
        <Item
          key={name}
          {...option}
          cells={columns ? <Cells columns={columns} cells={cells} note={columnsNote} /> : undefined}
          role="menuitemradio"
          aria-checked={name === chosen}
          mark={<Check on={name === chosen} />}
          onPress={() => choose(name)}
        >
          {text}
        </Item>
      ))}
    </div>
  );
});

interface MenuSubmenuBase<Label extends ReactNode>
  extends Omit<NativeProps<'div'>, 'children' | 'title'>, ItemLook {
  /** The text of the item that opens the list. */
  label: Title<Label>;
  /** The items. A function makes them only when the list opens. */
  children: MenuItems;
}

export type MenuSubmenuProps<Label extends ReactNode = ReactNode> = MenuSubmenuBase<Label> &
  Off &
  OpenablePopup;

/** An item that opens a second list. The other attributes go to this list. */
export const MenuSubmenu = OwnSubmenu;
