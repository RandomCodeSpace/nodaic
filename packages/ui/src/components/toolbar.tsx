'use client';
import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { useCallback, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ToolbarOption {
  /** The name of the action. With an `icon`, a screen reader says it, and it is the title of the button. */
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
}

export interface ToolbarProps extends Omit<NativeProps<'div'>, 'children'> {
  /** The name of the toolbar, for a screen reader. */
  label: string;
  /** The commands in their order. A command with `pressed` turns something on and off. */
  options: readonly ToolbarOption[];
  orientation?: 'horizontal' | 'vertical';
}

export const Toolbar = withRef(function Toolbar(
  { label, options, orientation = 'horizontal', className, ...rest }: ToolbarProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, setDirection] = useState<'rtl' | 'ltr'>('ltr');
  const readDirection = useCallback((node: HTMLElement | null) => {
    if (node) setDirection(getComputedStyle(node).direction === 'rtl' ? 'rtl' : 'ltr');
  }, []);
  return (
    <DirectionProvider direction={direction}>
      <BaseToolbar.Root
        {...rest}
        ref={ref}
        aria-label={label}
        orientation={orientation}
        onKeyDown={(event) => {
          rest.onKeyDown?.(event);
          if (event.defaultPrevented || !(event.key === 'Home' || event.key === 'End')) return;
          event.preventDefault();
          const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
          buttons.at(event.key === 'Home' ? 0 : -1)?.focus();
        }}
        className={cx('nd-toolbar', className)}
      >
        {options.map(({ label: name, icon, pressed, ...action }, i) => (
          <BaseToolbar.Button
            key={name}
            {...action}
            ref={i === 0 ? readDirection : undefined}
            aria-pressed={pressed}
            aria-label={icon ? name : undefined}
            title={icon ? name : undefined}
            className={icon ? 'nd-button nd-icon-button' : 'nd-button'}
            data-variant={pressed ? 'primary' : 'quiet'}
          >
            {icon ?? name}
          </BaseToolbar.Button>
        ))}
      </BaseToolbar.Root>
    </DirectionProvider>
  );
});
