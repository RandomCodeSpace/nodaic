'use client';

import {
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { isRtl } from './direction.ts';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { usePanelStop } from './panel-stop.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useScrollRow } from './scroll-row.ts';
import { Tooltip } from './tooltip.tsx';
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

function TabPanel({ id, name, children }: { id: string; name: string; children: ReactNode }): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  usePanelStop(panel);
  return (
    <div
      ref={panel}
      id={id}
      role="tabpanel"
      aria-labelledby={name}
      tabIndex={0}
      className="nd-tab-panel nd-flow nd"
    >
      {children}
    </div>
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
  const id = useId();
  const row = useRef<HTMLDivElement>(null);
  const scrolls = (overflow ?? (fill ? 'scroll' : 'wrap')) === 'scroll';
  useScrollRow(row, scrolls, '[data-active]');
  const [own, setOwn] = useState<string | undefined>(defaultValue);
  const wish = value ?? own;
  // A tab that is gone leaves its place to the first one that a person can use.
  const chosen =
    options.find((tab) => tab.value === wish) ??
    (value === undefined ? options.find(({ disabled }) => !disabled) : undefined);
  const choose = (tab: TabOption<Value> | undefined): void => {
    if (!tab || tab.disabled || tab === chosen) return;
    setOwn(tab.value);
    onValueChange?.(tab.value);
  };
  const tabOf = (target: EventTarget | null): number => {
    const tab = target instanceof Element ? target.closest('[role=tab]') : null;
    return tab ? [...(row.current?.children ?? [])].indexOf(tab) : -1;
  };
  const press = ({ target }: MouseEvent): void => choose(options[tabOf(target)]);
  const move = (event: KeyboardEvent): void => {
    const { key, target } = event;
    const at = tabOf(target);
    const list = row.current;
    if (!list || at < 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const usable = options.flatMap(({ disabled }, index) => (disabled ? [] : [index]));
    const forward = isRtl(list) ? 'ArrowLeft' : 'ArrowRight';
    const back = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const next =
      key === 'Home'
        ? usable[0]
        : key === 'End'
          ? usable.at(-1)
          : key === forward
            ? (usable.find((index) => index > at) ?? usable[0])
            : key === back
              ? (usable.findLast((index) => index < at) ?? usable.at(-1))
              : undefined;
    if (next === undefined) return;
    event.preventDefault();
    const element = list.children[next];
    if (element instanceof HTMLElement) element.focus();
    choose(options[next]);
  };
  const list = (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- one of the tabs in it has the focus
    <div
      ref={row}
      role="tablist"
      aria-label={label}
      className="nd-tab-list nd"
      data-scroll={scrolls ? '' : undefined}
      onClick={press}
      onKeyDown={move}
    >
      {options.map((tab) => (
        <Tooltip key={tab.value} text={tab.text ?? tab.label} onlyIfCut>
          <button
            type="button"
            role="tab"
            id={`${id}${tab.value}`}
            aria-selected={tab === chosen}
            aria-controls={tab === chosen ? `${id}panel` : undefined}
            tabIndex={tab === chosen ? 0 : -1}
            disabled={tab.disabled}
            className="nd-tab nd"
            data-active={tab === chosen ? '' : undefined}
            data-long={isLong(tab.text ?? tab.label) ? '' : undefined}
          >
            {tab.mark}
            <span className="nd-tab-label nd">{tab.label}</span>
          </button>
        </Tooltip>
      ))}
    </div>
  );
  return (
    <div {...rest} ref={ref} className={cx('nd-tabs', className)} data-fill={fill ? '' : undefined}>
      {end === undefined ? (
        list
      ) : (
        <div className="nd-tab-row nd">
          {list}
          <span className="nd-tab-end nd">{end}</span>
        </div>
      )}
      {chosen ? (
        <TabPanel key={chosen.value} id={`${id}panel`} name={`${id}${chosen.value}`}>
          {chosen.content}
        </TabPanel>
      ) : null}
    </div>
  );
});
