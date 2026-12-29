'use client';
import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { useState, type ComponentProps, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

export interface ToolbarProps extends Omit<ComponentProps<'div'>, 'children'> {
  label: string;
  options: readonly { label: string; onClick: () => void; disabled?: boolean; pressed?: boolean }[];
  orientation?: 'horizontal' | 'vertical';
}

export const Toolbar = withRef(function Toolbar(
  { label, options, orientation = 'horizontal', className, ...rest }: ToolbarProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, setDirection] = useState<'rtl' | 'ltr'>('ltr');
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
        {options.map(({ label: name, pressed, ...action }, i) => (
          <BaseToolbar.Button
            key={name}
            {...action}
            ref={
              i === 0
                ? (node) => {
                    if (node) setDirection(getComputedStyle(node).direction === 'rtl' ? 'rtl' : 'ltr');
                  }
                : undefined
            }
            aria-pressed={pressed}
            className="nd-button"
            data-variant={pressed ? 'primary' : 'quiet'}
          >
            {name}
          </BaseToolbar.Button>
        ))}
      </BaseToolbar.Root>
    </DirectionProvider>
  );
});
