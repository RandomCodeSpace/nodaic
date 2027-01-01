'use client';
import { useEffect, useId, useMemo, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { isRtl } from './direction.ts';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon } from './icons.tsx';
import { useScrollMark } from './use-scroll-mark.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface TreeItem<Value extends string = string> {
  /** A unique key in the whole tree. */
  value: Value;
  label: string;
  children?: readonly TreeItem<Value>[] | (() => Promise<readonly TreeItem<Value>[]>);
}
interface TreeBase<Value extends string, Label extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'defaultValue'
> {
  /** The name of the tree, for a screen reader. */
  label: Name<Label>;
  options: readonly TreeItem<Value>[];
  /** The user can select more than one item. */
  multiple?: boolean;
  /** The values of the selected items. */
  value?: readonly NoInfer<Value>[] | undefined;
  /** The values of the open folders. */
  expanded?: readonly NoInfer<Value>[] | undefined;
}

type Expandable<Value extends string> =
  | {
      expanded: readonly Value[] | undefined;
      defaultExpanded?: never;
      onExpandedChange: (values: Value[]) => void;
    }
  | {
      expanded?: never;
      defaultExpanded?: readonly Value[] | undefined;
      onExpandedChange?: (values: Value[]) => void;
    };

export type TreeProps<Value extends string = string, Label extends string = string> = TreeBase<Value, Label> &
  Valued<readonly NoInfer<Value>[], NoInfer<Value>[]> &
  Expandable<NoInfer<Value>>;

interface Row<Value extends string> {
  item: TreeItem<Value>;
  parent: number;
  level: number;
  position: number;
  count: number;
  open?: boolean;
  pending: boolean;
  failed: boolean;
}
type Loaded<Value extends string> = Map<string, readonly TreeItem<Value>[] | null>;
function flatten<Value extends string>(
  options: readonly TreeItem<Value>[],
  expanded: readonly Value[],
  loaded: Loaded<Value>,
): Row<Value>[] {
  const open = new Set(expanded);
  const rows: Row<Value>[] = [];
  function visit(items: readonly TreeItem<Value>[], parent: number, level: number): void {
    items.forEach((item, i) => {
      const { value, children } = item;
      const list = typeof children === 'function' ? loaded.get(value) : children;
      const branch = list ? list.length > 0 : typeof children === 'function';
      const show = branch && open.has(value);
      const index = rows.length;
      rows.push({
        item,
        parent,
        level,
        position: i + 1,
        count: items.length,
        open: branch ? show : undefined,
        pending: show && list === undefined,
        failed: show && list === null,
      });
      if (show && list) visit(list, index, level + 1);
    });
  }
  visit(options, -1, 1);
  return rows;
}
function toggle<Value extends string>(keys: readonly Value[], key: Value): Value[] {
  return keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key];
}
export const Tree = withRef(function Tree<Value extends string, Label extends string>(
  {
    label,
    options,
    multiple = false,
    value,
    defaultValue,
    onValueChange,
    expanded,
    defaultExpanded,
    onExpandedChange,
    className,
    onKeyDown,
    onScroll,
    onFocus,
    ...rest
  }: TreeProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const words = useWords();
  const [selection, setSelection] = useState<readonly Value[]>(defaultValue ?? []);
  const [branches, setBranches] = useState<readonly Value[]>(defaultExpanded ?? []);
  const selected = value ?? selection;
  const opened = expanded ?? branches;
  const [loaded, setLoaded] = useState<Loaded<Value>>(() => new Map());
  const loading = useRef(new Set<string>());
  const rows = useMemo(() => flatten(options, opened, loaded), [options, opened, loaded]);
  useEffect(() => {
    for (const {
      pending,
      item: { children, value: key },
    } of rows) {
      if (!pending || typeof children !== 'function' || loading.current.has(key)) continue;
      loading.current.add(key);
      function finish(result: readonly TreeItem<Value>[] | null): void {
        loading.current.delete(key);
        setLoaded((old) => new Map(old).set(key, result));
      }
      void Promise.resolve()
        .then(children)
        .then(finish, () => finish(null));
    }
  }, [rows]);
  const prefix = useId();
  const root = useRef<HTMLDivElement>(null);
  const joinedRef = useJoinedRef(root, ref);
  const [active, setActive] = useState<string>();
  const current = useMemo(
    () =>
      Math.max(
        0,
        rows.findIndex((row) => row.item.value === (active ?? selected[0])),
      ),
    [rows, active, selected],
  );
  const [start, setStart] = useState(0);
  const [height, setHeight] = useState(0);
  const [page, setPage] = useState(12);
  const search = useRef({ time: 0, text: '' });
  const anchor = useRef(0);
  const length = rows.length;
  useEffect(() => {
    const node = root.current;
    const first = node?.querySelector('[role=treeitem]');
    if (!node || !first) return undefined;
    const measure = (): void => {
      const size = first.getBoundingClientRect().height;
      if (size) {
        setHeight(size);
        setPage(Math.ceil(node.clientHeight / size));
        setStart(Math.floor(node.scrollTop / size));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(first);
    observer.observe(node);
    return () => observer.disconnect();
  }, [length, options]);
  function focus(index: number): void {
    const row = rows[index];
    const node = root.current;
    if (!row || !node) return;
    setActive(row.item.value);
    const top = index * height;
    if (top < node.scrollTop) node.scrollTop = top;
    else if (top + height > node.scrollTop + node.clientHeight)
      node.scrollTop = top + height - node.clientHeight;
    if (height) setStart(Math.floor(node.scrollTop / height));
  }
  function choose(next: Value[]): void {
    setSelection(next);
    onValueChange?.(next);
  }
  function select(index: number, range: boolean): void {
    const row = rows[index];
    if (!row) return;
    const key = row.item.value;
    if (range && multiple) {
      choose(
        rows
          .slice(Math.min(anchor.current, index), Math.max(anchor.current, index) + 1)
          .map((r) => r.item.value),
      );
    } else {
      anchor.current = index;
      choose(multiple ? toggle(selected, key) : [key]);
    }
  }
  function expand(row: Row<Value>, retry = true): void {
    if (row.open === undefined) return;
    const key = row.item.value;
    if (row.failed) {
      setLoaded((old) => {
        const next = new Map(old);
        next.delete(key);
        return next;
      });
      if (retry) return;
    }
    const next = toggle(opened, key);
    setBranches(next);
    onExpandedChange?.(next);
  }
  const selectedKeys = useMemo(() => new Set(selected), [selected]);
  // Keep the active descendant in the document even when the user scrolls it out of view.
  const first = Math.max(0, Math.min(start, length - page) - 4);
  const visible = rows.slice(first, first + page + 8).map((_, i) => first + i);
  // Keep the measured row mounted so the observer also sees text size changes.
  if (first > 0) visible.unshift(0);
  if (length && !visible.includes(current)) visible.push(current);
  return (
    <div
      {...rest}
      ref={joinedRef}
      role="tree"
      tabIndex={0}
      aria-label={label}
      aria-multiselectable={multiple || undefined}
      aria-activedescendant={length ? prefix + String(current) : undefined}
      className={cx('nd-tree', className)}
      onFocus={(event) => {
        onFocus?.(event);
        if (event.currentTarget.matches(':focus-visible')) focus(current);
      }}
      onScroll={(event) => {
        onScroll?.(event);
        if (height) setStart(Math.floor(event.currentTarget.scrollTop / height));
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        const row = rows[current];
        if (event.defaultPrevented || !row || event.altKey) return;
        const rtl = isRtl(event.currentTarget);
        let next = current;
        switch (event.key) {
          case 'ArrowDown':
            next++;
            break;
          case 'ArrowUp':
            next--;
            break;
          case 'Home':
            next = 0;
            break;
          case 'End':
            next = length - 1;
            break;
          case 'PageDown':
            next = Math.min(length - 1, current + page);
            break;
          case 'PageUp':
            next = Math.max(0, current - page);
            break;
          case rtl ? 'ArrowLeft' : 'ArrowRight':
            if (!row.open || row.failed) expand(row);
            else if (rows[current + 1]?.parent === current) next++;
            break;
          case rtl ? 'ArrowRight' : 'ArrowLeft':
            if (row.open) expand(row, false);
            else next = row.parent;
            break;
          case 'Enter':
          case ' ':
            select(current, event.shiftKey);
            break;
          default: {
            if (event.ctrlKey || event.metaKey) {
              if (!multiple || event.key.toLowerCase() !== 'a') return;
              choose(rows.every((r) => selectedKeys.has(r.item.value)) ? [] : rows.map((r) => r.item.value));
              break;
            }
            if (event.key.length !== 1 || event.nativeEvent.isComposing) return;
            const time = Date.now();
            const letter = event.key.toLocaleLowerCase();
            const previous = search.current;
            const text =
              time - previous.time > 600 || previous.text === letter ? letter : previous.text + letter;
            search.current = { time, text };
            for (let i = 1; i <= length; i++) {
              const index = (current + i) % length;
              if (rows[index]?.item.label.toLocaleLowerCase().startsWith(text)) {
                next = index;
                break;
              }
            }
          }
        }
        event.preventDefault();
        if (next !== current && rows[next]) {
          focus(next);
          if (event.shiftKey && multiple) select(next, true);
        }
      }}
    >
      <div
        role="none"
        className="nd-tree-list nd"
        ref={(node) => {
          if (node && height) node.style.height = String(length * height) + 'px';
        }}
      >
        {visible.map((index) => {
          const row = rows[index];
          if (!row) return null;
          const { item, level, position, count, open, pending, failed } = row;
          return (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- the tree keeps focus and handles keys for the active row
            <div
              key={item.value}
              id={prefix + String(index)}
              role="treeitem"
              aria-level={level}
              aria-posinset={position}
              aria-setsize={count}
              aria-selected={selectedKeys.has(item.value)}
              aria-expanded={open}
              aria-busy={pending || undefined}
              data-active={index === current || undefined}
              className="nd-tree-row nd"
              ref={(node) => {
                if (node) {
                  node.style.setProperty('--nd-indent', String(level - 1) + 'rem');
                  if (height) {
                    node.style.position = 'absolute';
                    node.style.top = String(index * height) + 'px';
                  }
                }
              }}
              onClick={(event) => {
                root.current?.focus({ preventScroll: true });
                focus(index);
                if (
                  open !== undefined &&
                  event.target instanceof Element &&
                  event.target.closest('.nd-tree-toggle')
                )
                  expand(row);
                else select(index, event.shiftKey);
              }}
            >
              <span aria-hidden="true" className="nd-tree-toggle nd">
                {open === undefined ? null : open ? <ChevronDownIcon /> : <ChevronRightIcon />}
              </span>
              <span className="nd-tree-text nd" title={item.label}>
                {item.label}
                {pending ? ` ${words.loading}` : failed ? ` ${words.loadingFailed}` : ''}
              </span>
              {selectedKeys.has(item.value) ? <CheckIcon /> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
});
