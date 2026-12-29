'use client';

import {
  cloneElement,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Checked, OpenablePopup, Title, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import { addMenu, addSubmenu, buttonAttribute, leave, toggleSubmenu, type Change } from './menu-control.ts';
import {
  LayerContext,
  MenuPopup,
  useMenuState,
  wishOf,
  type MenuItems,
  type MenuPlace,
} from './menu-list.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import type { Closing, FinalFocus } from './popup.ts';
import { withRef } from './with-ref.ts';

interface MenuBase extends Omit<NativeProps<'div'>, 'children'>, MenuPlace {
  /** The button that opens the menu, for example a `Button`. */
  trigger: ReactElement;
  /** The items. A function makes them only when the menu opens. */
  children: MenuItems;
}

export type MenuProps = MenuBase & OpenablePopup & Closing & FinalFocus;

/**
 * A list of actions that a button opens. A closed menu has nothing in the page, so a long list can have one in each
 * row. For the same items in each row, `SharedMenu` is lighter still.
 */
export const Menu = withRef(function Menu(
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
    ...rest
  }: MenuProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const state = { open, defaultOpen, onOpenChange, onClosed, finalFocus };
  const shown = useMenuState({ ...state, add: (change) => addMenu(id, change) });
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
        >
          {typeof children === 'function' ? children() : children}
        </MenuPopup>
      )}
    </>
  );
});

/** What a button gets from its menu. */
export interface MenuButton {
  [buttonAttribute]: string;
  'aria-haspopup': 'menu';
  'aria-expanded': false;
}

/** The listeners of the page find the button with the attribute, and change `aria-expanded`. */
export function buttonProps(value: string): MenuButton {
  return { [buttonAttribute]: value, 'aria-haspopup': 'menu', 'aria-expanded': false };
}

/** What each item can show. */
interface ItemLook {
  /** An icon before the text. */
  icon?: ReactNode;
  /** A second line, which says more. */
  detail?: ReactNode;
  /** A short quiet text at the end, for example a count, or the keys that do the same. */
  hint?: ReactNode;
  /** A mark at the end, for example a `Dot`. */
  end?: ReactNode;
}

/** An item that is off can say why. A reason without `disabled` does not compile. */
type Off =
  | { disabled?: boolean | undefined; reason?: never }
  | {
      disabled: boolean;
      /** Why the item is off, in a line below it. The same reason of the next items shows one time, after the last one. */
      reason: string | undefined;
    };

/** For the parts that give their properties on. */
interface AnyOff {
  disabled?: boolean | undefined;
  reason?: string | undefined;
}

interface ItemProps extends Omit<NativeProps<'div'>, 'role'>, ItemLook, AnyOff {
  role: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
  tone?: MenuTone | undefined;
  /** What the state or the submenu draws after all others. */
  mark?: ReactNode;
  target?: ForwardedRef<HTMLDivElement> | undefined;
  onPress: (event: MouseEvent<HTMLDivElement>) => void;
}

function isNothing(part: ReactNode): boolean {
  return part === undefined || part === null;
}

function Item({
  role,
  icon,
  detail,
  hint,
  end,
  disabled = false,
  reason,
  tone,
  mark,
  target,
  onPress,
  className,
  children,
  ...rest
}: ItemProps): ReactElement {
  const id = useId();
  const line = useRef<HTMLDivElement>(null);
  const why = disabled && reason ? reason : undefined;
  useLayoutEffect(() => (line.current ? joinReasons(line.current) : undefined));
  const about = [rest['aria-describedby'], why && `${id}reason`].filter(Boolean).join(' ');
  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- it has a role, and the listeners of the menu have the keys */}
      <div
        role={role}
        tabIndex={-1}
        {...rest}
        ref={target}
        aria-describedby={about || undefined}
        aria-disabled={disabled || undefined}
        data-disabled={disabled ? '' : undefined}
        data-tone={tone}
        className={cx('nd-option nd-menu-item', className)}
        onClick={(event) => {
          if (disabled) event.preventDefault();
          else onPress(event);
        }}
      >
        {isNothing(icon) ? null : <span className="nd-menu-icon">{icon}</span>}
        <span className="nd-menu-words">
          <span className="nd-menu-text">{children}</span>
          {isNothing(detail) ? null : <span className="nd-menu-detail">{detail}</span>}
        </span>
        {isNothing(hint) ? null : <span className="nd-menu-hint">{hint}</span>}
        {isNothing(end) ? null : <span className="nd-menu-end">{end}</span>}
        {mark}
      </div>
      {why === undefined ? null : (
        <div ref={line} id={`${id}reason`} className="nd-menu-reason">
          {why}
        </div>
      )}
    </>
  );
}

function markRepeated(first: Element | null | undefined, next: Element | null | undefined): void {
  if (first?.matches('.nd-menu-reason'))
    first.toggleAttribute(
      'data-repeated',
      next?.matches('.nd-menu-reason') === true && first.textContent === next.textContent,
    );
}

/** Of neighbors with the same reason, only the last one shows it. Each item keeps its own text for a screen reader. */
function joinReasons(line: HTMLElement): () => void {
  const before = line.previousElementSibling?.previousElementSibling;
  markRepeated(before, line);
  markRepeated(line, line.nextElementSibling?.nextElementSibling);
  return () => markRepeated(before, null);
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

export type MenuItemProps<Label extends ReactNode = ReactNode> = MenuItemBase<Label> & Off;

export const MenuItem = withRef(function MenuItem<Label extends ReactNode>(
  { tone = 'neutral', onClick, movesFocus = false, ...rest }: MenuItemProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const layer = useContext(LayerContext);
  return (
    <Item
      {...rest}
      role="menuitem"
      target={ref}
      tone={oneOf(tone, ['neutral', 'danger', 'attention'], 'neutral')}
      onPress={(event) => leave(layer?.current ?? null, () => onClick?.(event), movesFocus)}
    />
  );
});

export const MenuSeparator = withRef(function MenuSeparator(
  props: Omit<NativeProps<'div'>, 'children'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a part of a menu is a `div`
    <div role="separator" {...props} ref={ref} className={cx('nd-menu-separator', props.className)} />
  );
});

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
    <div role="group" aria-labelledby={id} {...rest} ref={ref} className={cx('nd-menu-group', className)}>
      <div id={id} className="nd-menu-label">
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
  /** The name of the setting, above the control. */
  label: Title<Label>;
}

/**
 * A control between the items, for example a small `Segmented` or a `Slider`. The up and down keys go to it and away
 * from it, and it keeps its other keys.
 */
export const MenuContent = withRef(function MenuContent<Label extends ReactNode>(
  { label, className, children, ...rest }: MenuContentProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  return (
    <div
      aria-labelledby={id}
      {...rest}
      ref={ref}
      // A menu can have only items for a screen reader. The control in it has the focus.
      role="menuitem"
      className={cx('nd-menu-content', className)}
    >
      <div id={id} className="nd-menu-label">
        {label}
      </div>
      {children}
    </div>
  );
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
          <span className="nd-menu-switch" data-on={on || undefined}>
            <span className="nd-menu-thumb" />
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
  return <span className="nd-check" data-off={!on || undefined} />;
}

export type MenuRadioOption<Value extends string = string, Label extends ReactNode = ReactNode> = ItemLook & {
  value: Value;
  label: Title<Label>;
} & Off;

interface MenuRadioGroupBase<
  Value extends string,
  Heading extends ReactNode,
  Label extends ReactNode,
> extends Omit<NativeProps<'div'>, 'defaultValue' | 'onChange' | 'children' | 'role'> {
  /** The title above the items. */
  label: Title<Heading>;
  options: readonly MenuRadioOption<Value, Label>[];
  /** A choice closes the menu. Use it for a menu that has only this choice. */
  closeOnChoice?: boolean;
}

export type MenuRadioGroupProps<
  Value extends string = string,
  Heading extends ReactNode = ReactNode,
  Label extends ReactNode = ReactNode,
> = MenuRadioGroupBase<Value, Heading, Label> & Valued<NoInfer<Value>>;

/** One choice from a few, as items of the menu. A menu that starts with it opens with the focus on the present choice. */
export const MenuRadioGroup = withRef(function MenuRadioGroup<
  Value extends string,
  Heading extends ReactNode,
  Label extends ReactNode,
>(
  {
    label,
    options,
    value,
    defaultValue,
    onValueChange,
    closeOnChoice = false,
    className,
    ...rest
  }: MenuRadioGroupProps<Value, Heading, Label>,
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
    if (closeOnChoice) leave(layer?.current ?? null, tell);
    else tell();
  };
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
    <div role="group" aria-labelledby={id} {...rest} ref={ref} className={cx('nd-menu-group', className)}>
      <div id={id} className="nd-menu-label">
        {label}
      </div>
      {options.map(({ value: name, label: text, ...option }) => (
        <Item
          key={name}
          {...option}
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

interface MenuSubmenuBase<Label extends ReactNode> extends Omit<NativeProps<'div'>, 'children'>, ItemLook {
  /** The text of the item that opens the list. */
  label: Title<Label>;
  /** The items. A function makes them only when the list opens. */
  children: MenuItems;
}

export type MenuSubmenuProps<Label extends ReactNode = ReactNode> = MenuSubmenuBase<Label> &
  Off &
  OpenablePopup;

/** An item that opens a second list. The other attributes go to this list. */
export const MenuSubmenu = withRef(function MenuSubmenu<Label extends ReactNode>(
  {
    label,
    icon,
    detail,
    hint,
    end,
    disabled = false,
    reason,
    open,
    defaultOpen,
    onOpenChange,
    children,
    ...rest
  }: MenuSubmenuProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const row = useRef<HTMLDivElement>(null);
  const byTouch = useRef(false);
  const add = (change: Change): (() => void) => (row.current ? addSubmenu(row.current, change) : noRow);
  const shown = useMenuState({ open: disabled ? false : open, defaultOpen, onOpenChange, add });
  return (
    <>
      <Item
        role="menuitem"
        icon={icon}
        detail={detail}
        hint={hint}
        end={end}
        disabled={disabled}
        reason={reason}
        target={row}
        aria-haspopup="menu"
        aria-expanded={false}
        mark={<ChevronRightIcon className="nd-submenu-mark" />}
        onPointerDown={(event) => {
          byTouch.current = event.pointerType === 'touch';
        }}
        onPress={(event) => {
          toggleSubmenu(event.currentTarget, event.detail === 0 ? 'first' : 'list', byTouch.current);
        }}
      >
        {label}
      </Item>
      {shown.opening && (
        <MenuPopup
          {...rest}
          target={ref}
          shown={shown}
          opening={shown.opening}
          row={row}
          wish={{ side: 'beside' }}
        >
          {typeof children === 'function' ? children() : children}
        </MenuPopup>
      )}
    </>
  );
});

function noRow(): void {
  // The row is not in the page.
}
