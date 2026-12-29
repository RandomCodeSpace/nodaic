'use client';

import {
  memo,
  useRef,
  type ComponentProps,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronRightIcon, CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { Tooltip } from './tooltip.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface DocumentTab<Value extends string = string, Text extends string = string> {
  value: Value;
  /** The name of the tab. A long one is cut in the middle, and its last 7 characters stay visible. */
  label: Name<Text>;
  /** The full text for the tooltip, for example the path of a file. Without it, the tooltip has the label. */
  tooltip?: string;
  /** Shows after the label, for example a count. It is part of the name of the tab. */
  detail?: ReactNode;
  /** The user cannot close it. */
  fixed?: boolean;
  /** A long label gives up its width before the others, for example the text of a command. */
  shrinks?: boolean;
}

export interface DocumentTabsProps<
  Value extends string = string,
  Label extends string = string,
  Text extends string = string,
> extends Omit<NativeProps<'div'>, 'id' | 'children' | 'onChange' | 'defaultValue'> {
  /** Connects the tabs with their `DocumentTabPanel`, which gets it as `tabs`. */
  id: string;
  /** The name of the row of tabs. */
  label: Name<Label>;
  options: readonly DocumentTab<Value, Text>[];
  /** The chosen tab. */
  value: NoInfer<Value> | undefined;
  onValueChange: (value: NoInfer<Value>) => void;
  /** The user closes a tab. Take it out of `options`. */
  onClose: (value: NoInfer<Value>) => void;
  /** `false` takes the line below the tabs away, for a bar that has more than the tabs. */
  line?: boolean;
}

function tabId(tabs: string, value: string): string {
  // A space would cut an id in a list of ids.
  return `${tabs}-tab-${encodeURIComponent(value)}`;
}

/**
 * A row of open documents. The user can close them. The application draws the panel of the chosen one with
 * `DocumentTabPanel`.
 */
export const DocumentTabs = withRef(function DocumentTabs<
  Value extends string,
  Label extends string,
  Text extends string,
>(
  {
    id,
    label,
    options,
    value,
    onValueChange,
    onClose,
    line = true,
    className,
    ...rest
  }: DocumentTabsProps<Value, Label, Text>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const joinedRef = useJoinedRef(root, ref);
  const chosen = options.findIndex((tab) => tab.value === value);
  const values = options.map((tab) => tab.value);
  const hint = `${id}-close-hint`;

  const before = useRef<readonly Value[]>([]);
  const closed = useRef<{ value: Value; focus: boolean } | null>(null);
  useLayoutEffect(() => {
    const old = before.current;
    before.current = values;
    // The chosen tab is gone, so its neighbor gets its place.
    if (value !== undefined && !values.includes(value)) {
      const at = old.indexOf(value);
      if (at === -1) return;
      const stays = (other: Value): boolean => values.includes(other);
      const next = old.slice(at + 1).find(stays) ?? old.slice(0, at).findLast(stays);
      if (next !== undefined) onValueChange(next);
      return;
    }
    const gone = closed.current;
    if (!gone || values.includes(gone.value)) return;
    closed.current = null;
    if (gone.focus && list.current) giveFocus(list.current, chosen);
  });

  // The chosen tab is visible, and a sign at an edge says that there are more.
  const all = values.join('\n');
  useLayoutEffect(() => {
    const row = list.current;
    const box = root.current;
    if (!row || !box) return undefined;
    const show = (): void => {
      reveal(row, tabAt(row, chosen));
      mark(box, row);
    };
    show();
    const sizes = new ResizeObserver((entries) => {
      if (entries.some((entry) => entry.target === row)) show();
      else mark(box, row);
    });
    sizes.observe(row);
    for (const tab of row.children) sizes.observe(tab);
    return () => sizes.disconnect();
  }, [chosen, all]);

  const choose = (at: number): void => {
    const next = options[at]?.value;
    if (next !== undefined && next !== value) onValueChange(next);
  };

  const close = (at: number): void => {
    const tab = options[at];
    const row = list.current;
    if (!tab || tab.fixed || !row) return;
    closed.current = {
      value: tab.value,
      focus: at === chosen || tabAt(row, at)?.contains(row.ownerDocument.activeElement) === true,
    };
    onClose(tab.value);
  };

  const keys = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const at = indexOf(event.currentTarget, event.target);
    if (at === -1) return;
    const { length } = options;
    const forward = getComputedStyle(event.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    let next: number;
    switch (event.key) {
      case 'Delete':
        event.preventDefault();
        // A key that stays down must not close all tabs.
        if (!event.repeat) close(at);
        return;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = length - 1;
        break;
      case 'ArrowLeft':
      case 'ArrowRight':
        next = (at + (event.key === forward ? 1 : -1) + length) % length;
        break;
      default:
        return;
    }
    event.preventDefault();
    tabAt(event.currentTarget, next)?.focus();
    choose(next);
  };

  return (
    <div
      {...rest}
      ref={joinedRef}
      className={cx('nd-document-tabs', className)}
      data-line={line ? undefined : 'none'}
    >
      <div
        ref={list}
        id={id}
        role="tablist"
        tabIndex={-1}
        aria-label={label}
        className="nd-document-tab-list"
        onKeyDown={keys}
        onClick={(event) => {
          const at = indexOf(event.currentTarget, event.target);
          if (onCross(event.target)) close(at);
          else choose(at);
        }}
        onMouseDown={(event) => {
          // The middle button would start to scroll, and a press on the cross would take the focus.
          if (event.button === 1 || onCross(event.target)) event.preventDefault();
        }}
        onAuxClick={(event) => {
          if (event.button !== 1) return;
          event.preventDefault();
          close(indexOf(event.currentTarget, event.target));
        }}
        onScroll={(event) => {
          if (root.current) mark(root.current, event.currentTarget);
        }}
      >
        {options.map((tab, at) => (
          <Tab
            key={tab.value}
            tabs={id}
            value={tab.value}
            label={tab.label}
            tooltip={tab.tooltip}
            detail={tab.detail}
            fixed={tab.fixed === true}
            shrinks={tab.shrinks === true}
            chosen={at === chosen}
            focusable={at === Math.max(0, chosen)}
            hint={hint}
            closeText={words.close}
          />
        ))}
      </div>
      <span className="nd-document-tabs-more" data-side="left" aria-hidden="true">
        <ChevronRightIcon />
      </span>
      <span className="nd-document-tabs-more" data-side="right" aria-hidden="true">
        <ChevronRightIcon />
      </span>
      <span id={hint} className="nd-part" hidden>
        {words.closeTabHint}
      </span>
    </div>
  );
});

interface TabProps {
  tabs: string;
  value: string;
  label: string;
  tooltip: string | undefined;
  detail: ReactNode;
  fixed: boolean;
  shrinks: boolean;
  chosen: boolean;
  focusable: boolean;
  hint: string;
  closeText: string;
}

/** The characters that stay visible at the end of a long label. */
const end = 7;
/** A longer label is cut. */
const long = 9;

/** One tab. It draws again only if something of it changes. */
const Tab = memo(function Tab({
  tabs,
  value,
  label,
  tooltip,
  detail,
  fixed,
  shrinks,
  chosen,
  focusable,
  hint,
  closeText,
}: TabProps): ReactElement {
  // A mark such as an accent stays with its letter.
  const letters = label.match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];
  const cut = letters.length > long;
  return (
    <Tooltip text={tooltip || label}>
      <Described
        id={tabId(tabs, value)}
        role="tab"
        aria-selected={chosen}
        aria-controls={chosen ? `${tabs}-panel` : undefined}
        aria-keyshortcuts={fixed ? undefined : 'Delete'}
        hint={fixed ? undefined : hint}
        tabIndex={focusable ? 0 : -1}
        className="nd-document-tab"
        data-cut={cut || undefined}
        data-shrinks={shrinks || undefined}
        data-fixed={fixed || undefined}
      >
        <span className="nd-document-tab-row">
          {/* The text can be from right to left in a page from left to right, and the other way. */}
          <span className="nd-document-tab-name" dir="auto">
            {cut ? (
              <>
                <span className="nd-document-tab-head" aria-hidden="true">
                  {letters.slice(0, -end).join('')}
                </span>
                <span className="nd-part" aria-hidden="true">
                  {letters.slice(-end).join('')}
                </span>
                <span className="nd-hidden">{label}</span>
              </>
            ) : (
              <span className="nd-part">{label}</span>
            )}
          </span>
          {/* The space is for a screen reader: without it, it reads the label and the detail as one word. */}{' '}
          {detail === undefined || detail === null || detail === false ? null : (
            <span className="nd-document-tab-detail" dir="auto">
              {detail}
            </span>
          )}
          {fixed ? null : (
            <Tooltip text={closeText}>
              <span className="nd-document-tab-close" aria-hidden="true">
                <CloseIcon />
              </span>
            </Tooltip>
          )}
        </span>
      </Described>
    </Tooltip>
  );
});

/** A button that keeps its own description when a tooltip adds one. */
function Described({
  'aria-describedby': tip,
  hint,
  ...rest
}: ComponentProps<'button'> & { hint: string | undefined }): ReactElement {
  const by = [hint, tip].filter(Boolean).join(' ');
  return <button {...rest} type="button" aria-describedby={by || undefined} />;
}

/** The list has one child for each tab. */
function tabAt(list: Element, at: number): HTMLElement | undefined {
  const tab = list.children[at];
  return tab instanceof HTMLElement ? tab : undefined;
}

/** The tab around the target, or -1, for example for a tooltip, which is in a different place of the page. */
function indexOf(list: Element, target: EventTarget): number {
  return target instanceof Node ? [...list.children].findIndex((tab) => tab.contains(target)) : -1;
}

function onCross(target: EventTarget): boolean {
  return target instanceof Element && target.closest('.nd-document-tab-close') !== null;
}

/**
 * Gives the focus to a tab, but not away from a place where the application moved it. A dialog that asked about the
 * closing gives the focus back to the tab that is gone, so this waits until the dialog is away.
 */
function giveFocus(row: Element, at: number): void {
  const page = row.ownerDocument;
  const give = (): void => {
    const active = page.activeElement;
    if (!active || active === page.body || row.contains(active)) tabAt(row, at)?.focus();
  };
  const dialog = page.activeElement?.closest('[role="dialog"], [role="alertdialog"]');
  if (!dialog || dialog.contains(row)) {
    give();
    return;
  }
  // The end of the movement of a dialog takes a few frames.
  const wait = (frames: number): void => {
    if (dialog.isConnected && frames > 0) requestAnimationFrame(() => wait(frames - 1));
    else setTimeout(give);
  };
  wait(60);
}

/** Scrolls the row, and not the page, until the tab is visible and free of the sign at the edge. */
function reveal(row: HTMLElement, tab: Element | undefined): void {
  if (!tab) return;
  const room = row.getBoundingClientRect();
  const box = tab.getBoundingClientRect();
  const edge = Math.min(40, Math.max(0, (room.width - box.width) / 2));
  const left = box.left - room.left - edge;
  const right = box.right - room.right + edge;
  if (left < 0) row.scrollLeft += left;
  else if (right > 0) row.scrollLeft += right;
}

/** Says at which side of the window of the row there are more tabs. */
function mark(box: HTMLElement, row: HTMLElement): void {
  const room = row.getBoundingClientRect();
  const first = row.firstElementChild?.getBoundingClientRect();
  const last = row.lastElementChild?.getBoundingClientRect();
  box.toggleAttribute(
    'data-more-left',
    first !== undefined && last !== undefined && Math.min(first.left, last.left) < room.left - 1,
  );
  box.toggleAttribute(
    'data-more-right',
    first !== undefined && last !== undefined && Math.max(first.right, last.right) > room.right + 1,
  );
}

export interface DocumentTabPanelProps<Value extends string = string> extends Omit<
  NativeProps<'div'>,
  'id' | 'role' | 'aria-labelledby'
> {
  /** The `id` of the `DocumentTabs`. */
  tabs: string;
  /** The chosen tab, the same as the `value` of the tabs. */
  value: Value;
}

/** The panel of the chosen tab of `DocumentTabs`. The application draws only this one. */
export const DocumentTabPanel = withRef(function DocumentTabPanel<Value extends string>(
  { tabs, value, className, ...rest }: DocumentTabPanelProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      tabIndex={0}
      {...rest}
      ref={ref}
      id={`${tabs}-panel`}
      role="tabpanel"
      aria-labelledby={tabId(tabs, value)}
      className={cx('nd-document-tab-panel', className)}
    />
  );
});
