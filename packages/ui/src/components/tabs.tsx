'use client';

import { useRef, type ForwardedRef } from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type { ReactElement, ReactNode } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { usePanelStop } from './panel-stop.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useScrollRow } from './scroll-row.ts';
import { Tooltip } from './tooltip.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TabOption<Value extends string = string> {
  value: Value;
  /** A long one is cut, and a tooltip has the complete text. */
  label: ReactNode;
  /** The words that a person sees, if `label` is not a text. The tooltip shows them, and a long name can get shorter. */
  text?: string;
  /** A mark before the label, for example a `Dot` or an icon. */
  mark?: ReactNode;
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
  /** A fact at the end of the row of tabs, for example "1 of 3 answered". */
  end?: ReactNode;
  /**
   * What tabs do without room: `wrap` starts a new line, and `scroll` keeps one line that moves to the side. The chosen
   * tab always comes into view. The normal value is `wrap`, and `scroll` with `fill`.
   */
  overflow?: 'wrap' | 'scroll';
  /**
   * The tabs stay, and the content scrolls in the rest of the height of the parent. In a column, for example a `Stack`,
   * it also takes this height if it is short.
   */
  fill?: boolean;
}

export type TabsProps<Value extends string = string, Label extends string = string> = TabsBase<Value, Label> &
  Valued<NoInfer<Value>>;

function TabPanel({ value, children }: { value: string; children: ReactNode }): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  usePanelStop(panel);
  return (
    <BaseTabs.Panel ref={panel} value={value} className="nd-tab-panel nd-flow nd">
      {children}
    </BaseTabs.Panel>
  );
}

/**
 * A name with more letters is wider than the smallest width of a tab, so it can get shorter. CSS has no smallest width that
 * is "this, or the own width if that is less".
 */
const shortest = 15;
const isLong = (name: ReactNode): boolean => typeof name === 'string' && name.length > shortest;

/** Parts of one view, one at a time. The arrow keys move between them. */
export const Tabs = withRef(function Tabs<Value extends string, Label extends string>(
  {
    label,
    options,
    end,
    overflow,
    fill = false,
    value,
    defaultValue,
    onValueChange,
    className,
    ...rest
  }: TabsProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const [direction, read] = useDirectionOf();
  const joinedRef = useJoinedRef(read, ref);
  const row = useRef<HTMLDivElement>(null);
  const scrolls = (overflow ?? (fill ? 'scroll' : 'wrap')) === 'scroll';
  useScrollRow(row, scrolls, '[data-active]');
  const list = (
    <BaseTabs.List
      ref={row}
      activateOnFocus
      aria-label={label}
      className="nd-tab-list nd"
      data-scroll={scrolls ? '' : undefined}
    >
      {options.map((tab) => (
        <Tooltip key={tab.value} text={tab.text ?? tab.label} onlyIfCut>
          <BaseTabs.Tab
            value={tab.value}
            disabled={tab.disabled}
            className="nd-tab nd"
            data-long={isLong(tab.text ?? tab.label) ? '' : undefined}
          >
            {tab.mark}
            <span className="nd-tab-label nd">{tab.label}</span>
          </BaseTabs.Tab>
        </Tooltip>
      ))}
    </BaseTabs.List>
  );
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseTabs.Root
        {...rest}
        ref={joinedRef}
        {...(value === undefined ? { defaultValue: defaultValue ?? options[0]?.value } : { value })}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a tab of this list has the value
        onValueChange={(next) => onValueChange?.(next as Value)}
        className={cx('nd-tabs', className)}
        data-fill={fill ? '' : undefined}
      >
        {end === undefined ? (
          list
        ) : (
          <div className="nd-tab-row nd">
            {list}
            <span className="nd-tab-end nd">{end}</span>
          </div>
        )}
        {options.map((tab) => (
          <TabPanel key={tab.value} value={tab.value}>
            {tab.content}
          </TabPanel>
        ))}
      </BaseTabs.Root>
    </DirectionProvider>
  );
});
