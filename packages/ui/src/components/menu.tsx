'use client';

import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Checked, Openable, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { ChevronRightIcon } from './icons.tsx';
import { MenuPopup } from './menu-popup.tsx';
import { oneOf } from './one-of.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface MenuBase extends Omit<NativeProps<'div'>, 'children'> {
  /** The button that opens the menu, for example a `Button`. */
  trigger: ReactElement;
  /** The items. */
  children: ReactNode;
  /** The edge of the button that the menu starts at. */
  align?: 'start' | 'end';
}

export type MenuProps = MenuBase & Openable;

/** A list of actions that a button opens. */
export const Menu = withRef(function Menu(
  { trigger, open, defaultOpen, onOpenChange, align = 'start', ...rest }: MenuProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseMenu.Root
        {...(open === undefined ? {} : { open })}
        {...(defaultOpen === undefined ? {} : { defaultOpen })}
        onOpenChange={(next, details) => {
          read(details.trigger);
          onOpenChange?.(next);
        }}
      >
        <BaseMenu.Trigger ref={read} render={trigger} />
        <MenuPopup
          {...rest}
          ref={ref}
          direction={direction}
          align={oneOf(align, ['start', 'end'], 'start')}
          sideOffset={4}
        />
      </BaseMenu.Root>
    </DirectionProvider>
  );
});

export interface MenuItemProps extends NativeProps<'div'> {
  /** The keys that do the same, for example "Ctrl D". The menu only shows them. */
  shortcut?: string;
  /** For an action that causes a loss. Say the loss in the text too. */
  danger?: boolean;
  disabled?: boolean;
}

export const MenuItem = withRef(function MenuItem(
  { shortcut, danger = false, className, children, ...rest }: MenuItemProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <BaseMenu.Item
      {...rest}
      ref={ref}
      className={cx('nd-option', className)}
      data-danger={danger || undefined}
    >
      {children}
      {shortcut ? <span className="nd-shortcut">{shortcut}</span> : null}
    </BaseMenu.Item>
  );
});

export const MenuSeparator = withRef(function MenuSeparator(
  props: Omit<NativeProps<'div'>, 'children'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <BaseMenu.Separator {...props} ref={ref} className={cx('nd-menu-separator', props.className)} />;
});

export interface MenuGroupProps extends NativeProps<'div'> {
  /** The title above the items. */
  label: ReactNode;
}

export const MenuGroup = withRef(function MenuGroup(
  { label, className, children, ...rest }: MenuGroupProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <BaseMenu.Group {...rest} ref={ref} className={cx('nd-menu-group', className)}>
      <BaseMenu.GroupLabel className="nd-menu-label">{label}</BaseMenu.GroupLabel>
      {children}
    </BaseMenu.Group>
  );
});

interface MenuCheckboxItemBase extends Omit<NativeProps<'div'>, 'defaultChecked'> {
  disabled?: boolean;
}

export type MenuCheckboxItemProps = MenuCheckboxItemBase & Checked;

/** An item that turns one thing on or off. The menu stays open. */
export const MenuCheckboxItem = withRef(function MenuCheckboxItem(
  { checked, defaultChecked, onCheckedChange, className, children, ...rest }: MenuCheckboxItemProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <BaseMenu.CheckboxItem
      {...rest}
      ref={ref}
      {...(checked === undefined ? {} : { checked })}
      {...(defaultChecked === undefined ? {} : { defaultChecked })}
      onCheckedChange={(next) => onCheckedChange?.(next)}
      className={cx('nd-option', className)}
    >
      {children}
      <BaseMenu.CheckboxItemIndicator className="nd-check" />
    </BaseMenu.CheckboxItem>
  );
});

export interface MenuRadioOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  disabled?: boolean;
}

interface MenuRadioGroupBase<Value extends string = string> extends Omit<
  NativeProps<'div'>,
  'defaultValue' | 'onChange' | 'children'
> {
  /** The title above the items. */
  label: ReactNode;
  options: readonly MenuRadioOption<Value>[];
}

export type MenuRadioGroupProps<Value extends string = string> = MenuRadioGroupBase<Value> &
  Valued<NoInfer<Value>>;

/** One choice from a few, as items of the menu. */
export const MenuRadioGroup = withRef(function MenuRadioGroup<Value extends string>(
  { label, options, value, defaultValue, onValueChange, className, ...rest }: MenuRadioGroupProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <BaseMenu.Group className="nd-menu-group">
      <BaseMenu.GroupLabel className="nd-menu-label">{label}</BaseMenu.GroupLabel>
      <BaseMenu.RadioGroup
        {...rest}
        ref={ref}
        {...(value === undefined ? {} : { value })}
        {...(defaultValue === undefined ? {} : { defaultValue })}
        onValueChange={(next) => onValueChange?.(next)}
        className={cx('nd-part', className)}
      >
        {options.map((option) => (
          <BaseMenu.RadioItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="nd-option"
          >
            {option.label}
            <BaseMenu.RadioItemIndicator className="nd-check" />
          </BaseMenu.RadioItem>
        ))}
      </BaseMenu.RadioGroup>
    </BaseMenu.Group>
  );
});

export interface MenuSubmenuProps extends Omit<NativeProps<'div'>, 'children'> {
  /** The text of the item that opens the list. */
  label: ReactNode;
  disabled?: boolean;
  children: ReactNode;
}

/** An item that opens a second list. */
export const MenuSubmenu = withRef(function MenuSubmenu(
  { label, disabled = false, className, ...rest }: MenuSubmenuProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  return (
    <BaseMenu.SubmenuRoot disabled={disabled}>
      <BaseMenu.SubmenuTrigger ref={read} className={cx('nd-option', className)}>
        {label}
        <ChevronRightIcon className="nd-submenu-mark" />
      </BaseMenu.SubmenuTrigger>
      {/* The list starts beside the item, so that its first item is level with it. */}
      <MenuPopup {...rest} ref={ref} direction={direction} align="start" alignOffset={-5} sideOffset={2} />
    </BaseMenu.SubmenuRoot>
  );
});
