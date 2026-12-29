'use client';

import { type ForwardedRef } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { withRef } from './with-ref.ts';

export interface TabOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps<Value extends string = string> extends Omit<
  ComponentProps<'div'>,
  'defaultValue' | 'onChange' | 'children'
> {
  /** The name of the row of tabs. */
  label: string;
  options: readonly TabOption<Value>[];
  value?: NoInfer<Value>;
  defaultValue?: NoInfer<Value>;
  onValueChange?: (value: Value) => void;
}

/** Parts of one view, one at a time. The arrow keys move between them. */
export const Tabs = withRef(function Tabs<Value extends string = string>(
  { label, options, value, defaultValue, onValueChange, className, ...rest }: TabsProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseTabs.Root
        {...rest}
        ref={(element) => {
          read(element);
          if (typeof ref === 'function') ref(element);
          else if (ref) ref.current = element;
        }}
        {...(value === undefined ? { defaultValue: defaultValue ?? options[0]?.value } : { value })}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a tab of this list has the value
        onValueChange={(next) => onValueChange?.(next as Value)}
        className={cx('nd-tabs', className)}
      >
        <BaseTabs.List activateOnFocus aria-label={label} className="nd-tab-list">
          {options.map((tab) => (
            <BaseTabs.Tab key={tab.value} value={tab.value} disabled={tab.disabled} className="nd-tab">
              {tab.label}
            </BaseTabs.Tab>
          ))}
        </BaseTabs.List>
        {options.map((tab) => (
          <BaseTabs.Panel key={tab.value} value={tab.value} className="nd-tab-panel">
            {tab.content}
          </BaseTabs.Panel>
        ))}
      </BaseTabs.Root>
    </DirectionProvider>
  );
});
