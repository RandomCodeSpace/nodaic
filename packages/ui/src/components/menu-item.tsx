'use client';

import {
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  type ForwardedRef,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { cx } from './cx.ts';
import { icon as drawIcon } from './icon.tsx';
import { menuCode } from './menu-code.ts';
import { LayerContext } from './menu-layer.ts';
import type { Change, Layer } from './menu-start.ts';
import { useMenuState } from './menu-state.ts';
import type { ItemLook, MenuItemProps, MenuItemLink, MenuSubmenuProps, MenuTone } from './menu.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { safeHref } from './safe-href.ts';
import { withRef } from './with-ref.ts';

// The items that also the menu of a row has, which loads later. So `menu.tsx`, which the index exports, gives them a name of
// its own, and this file needs none of the exported ones: `late-parts.test.ts`.

/** The same as `ChevronRightIcon`. */
const SubmenuIcon = /* @__PURE__ */ drawIcon('SubmenuIcon', '\ue007');

/** For the parts that give their properties on. */
interface AnyOff {
  disabled?: boolean | undefined;
  reason?: string | undefined;
}

interface ItemProps extends Omit<NativeProps<'div'>, 'role'>, ItemLook, AnyOff {
  role: 'menuitem' | 'menuitemcheckbox' | 'menuitemradio';
  tone?: MenuTone | undefined;
  /** The numbers in the columns of a group. */
  cells?: ReactNode;
  /** What the state or the submenu draws after all others. */
  mark?: ReactNode;
  target?: ForwardedRef<HTMLDivElement> | undefined;
  /** With it, the item is a link. */
  link?: MenuItemLink | undefined;
  onPress: (event: MouseEvent<HTMLDivElement>) => void;
}

export function isNothing(part: ReactNode): boolean {
  return part === undefined || part === null;
}

export function Item({
  role,
  icon,
  detail,
  hint,
  end,
  disabled = false,
  reason,
  tone,
  cells,
  mark,
  target,
  link,
  onPress,
  className,
  children,
  ...rest
}: ItemProps): ReactElement {
  const id = useId();
  const line = useRef<HTMLDivElement>(null);
  const why = disabled && reason ? reason : undefined;
  useLayoutEffect(() => (line.current ? joinReasons(line.current) : undefined));
  const address = disabled ? undefined : safeHref(link?.href);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the two elements have the same attributes here
  const Element = (link ? 'a' : 'div') as 'div';
  const about = [rest['aria-describedby'], why && `${id}reason`].filter(Boolean).join(' ');
  return (
    <>
      <Element
        role={role}
        tabIndex={-1}
        {...rest}
        {...(address === undefined
          ? undefined
          : { ...link, href: address, rel: link?.target === '_blank' ? 'noopener noreferrer' : undefined })}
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
        {isNothing(icon) ? null : <span className="nd-menu-icon nd">{icon}</span>}
        <span className="nd-menu-words nd">
          <span className="nd-menu-text nd">{children}</span>
          {isNothing(detail) ? null : (
            <>
              {/* The space is for a screen reader. */} <span className="nd-menu-detail nd">{detail}</span>
            </>
          )}
        </span>
        {cells}
        {isNothing(hint) ? null : <span className="nd-menu-hint nd">{hint}</span>}
        {isNothing(end) ? null : <span className="nd-menu-end nd">{end}</span>}
        {mark}
      </Element>
      {why === undefined ? null : (
        <div ref={line} id={`${id}reason`} className="nd-menu-reason nd">
          {why}
        </div>
      )}
    </>
  );
}

/** Closes the complete menu, and then runs the action of an item. */
export function leaveMenu(
  layer: RefObject<Layer | null> | null,
  action: () => void,
  movesFocus = false,
): void {
  const code = menuCode.now();
  if (code) code.leave(layer?.current ?? null, action, movesFocus);
  // It is not in a menu.
  else action();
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

export const OwnItem = withRef(function MenuItem<Label extends ReactNode>(
  { tone = 'neutral', onClick, movesFocus = false, href, target, download, ...rest }: MenuItemProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const layer = useContext(LayerContext);
  return (
    <Item
      {...rest}
      role="menuitem"
      target={ref}
      link={href === undefined ? undefined : { href, target, download }}
      tone={oneOf(tone, ['neutral', 'danger', 'attention'], 'neutral')}
      onPress={(event) => leaveMenu(layer, () => onClick?.(event), movesFocus)}
    />
  );
});

export const OwnSeparator = withRef(function MenuSeparator(
  props: Omit<NativeProps<'div'>, 'children'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a part of a menu is a `div`
    <div role="separator" {...props} ref={ref} className={cx('nd-menu-separator', props.className)} />
  );
});

/** An item that opens a second list. The other attributes go to this list. */
export const OwnSubmenu = withRef(function MenuSubmenu<Label extends ReactNode>(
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
  // An item is only in an open menu, so the code is here.
  const code = menuCode.now();
  const add = (change: Change): (() => void) =>
    (row.current && menuCode.now()?.addSubmenu(row.current, change)) ?? noRow;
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
        mark={<SubmenuIcon className="nd-submenu-mark nd" />}
        onPointerDown={(event) => {
          byTouch.current = event.pointerType === 'touch';
        }}
        onPress={(event) => {
          menuCode
            .now()
            ?.toggleSubmenu(event.currentTarget, event.detail === 0 ? 'first' : 'list', byTouch.current);
        }}
      >
        {label}
      </Item>
      {code && shown.opening && (
        <code.MenuPopup
          {...rest}
          target={ref}
          shown={shown}
          opening={shown.opening}
          row={row}
          title={label}
          wish={{ side: 'beside' }}
        >
          {typeof children === 'function' ? children() : children}
        </code.MenuPopup>
      )}
    </>
  );
});

function noRow(): void {
  // The row is not in the page.
}
