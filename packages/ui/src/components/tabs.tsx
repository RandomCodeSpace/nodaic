'use client';

import { type ForwardedRef } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type { ReactElement, ReactNode } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TabOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

interface TabsBase<Value extends string = string, Label extends string = string> extends Omit<
  NativeProps<'div'>,
  'defaultValue' | 'onChange' | 'children'
> {
  /** The name of the row of tabs. */
  label: Name<Label>;
  options: readonly TabOption<Value>[];
}

export type TabsProps<Value extends string = string, Label extends string = string> = TabsBase<Value, Label> &
  Valued<NoInfer<Value>>;

/** Parts of one view, one at a time. The arrow keys move between them. */
export const Tabs = withRef(function Tabs<Value extends string, Label extends string>(
  { label, options, value, defaultValue, onValueChange, className, ...rest }: TabsProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  const joinedRef = useJoinedRef(read, ref);
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseTabs.Root
        {...rest}
        ref={joinedRef}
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
          <BaseTabs.Panel key={tab.value} value={tab.value} className="nd-tab-panel nd-flow">
            {tab.content}
          </BaseTabs.Panel>
        ))}
      </BaseTabs.Root>
    </DirectionProvider>
  );
});
