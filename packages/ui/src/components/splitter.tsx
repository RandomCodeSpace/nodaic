'use client';
import {
  Fragment,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { ResizeHandle, type ResizeMode } from './resize-handle.tsx';
import { useScrollMark } from './use-scroll-mark.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface SplitPane<Label extends string = string> {
  /** The name of the pane, and of the line that changes its size. */
  label: Name<Label>;
  content: ReactNode;
  /** Minimum share of the space for panes, in percent. */
  min?: number;
  /** Enter or a double click toggles the pane. Use Shift for the second of two collapsible panes. */
  collapsible?: boolean;
}
interface SplitterBase<Label extends string> extends Omit<NativeProps<'div'>, 'children' | 'defaultValue'> {
  panes: readonly SplitPane<Label>[];
  direction?: 'row' | 'column';
  /** One percentage per pane. A zero hides a pane that can collapse. */
  value?: readonly number[];
  defaultValue?: readonly number[];
  /** Runs at the end of a drag, and for each key. */
  onValueChange?: (sizes: number[]) => void;
  /** `line` moves only the line in a drag, and changes the panes at the end. Use it for content that is slow to draw. */
  resize?: ResizeMode;
}

export type SplitterProps<Label extends string = string> = SplitterBase<Label> &
  Valued<readonly number[], number[]>;

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
function shares(panes: readonly SplitPane[], input: readonly number[]): number[] {
  const sizes = panes.map(({ collapsible }, i) =>
    collapsible && input[i] === 0 ? 0 : Math.max(0, input[i] ?? 100 / panes.length),
  );
  const minimum = panes.map((pane, i) =>
    pane.collapsible && sizes[i] === 0 ? 0 : Math.max(0, pane.min ?? 5),
  );

  const total = sum(sizes);
  const floor = sum(minimum);
  if (floor >= 100) return minimum.map((n) => (n * 100) / floor);
  if (!total) return panes.map(() => 100 / panes.length);
  const extra = sizes.map((size, i) => Math.max(0, (size * 100) / total - (minimum[i] ?? 0)));
  const weight = sum(extra);
  return minimum.map((min, i) => min + ((extra[i] ?? 0) * (100 - floor)) / weight);
}

export const Splitter = withRef(function Splitter<Label extends string>(
  {
    panes,
    direction = 'row',
    value,
    defaultValue,
    onValueChange,
    resize: mode = 'live',
    className,
    ...rest
  }: SplitterProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const prefix = useId();
  const [local, setLocal] = useState(defaultValue ?? []);
  const sizes = shares(panes, value ?? local);
  const vertical = direction === 'column';
  const saved = useRef(new Map<number, number>());
  const own = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(own, ref);
  return (
    <div {...rest} ref={joined} data-direction={direction} className={cx('nd-splitter', className)}>
      {panes.map(({ label, content, min = 5, collapsible }, i) => {
        const id = prefix + String(i);
        const size = sizes[i] ?? 0;
        const after = panes[i + 1];
        const pair = size + (sizes[i + 1] ?? 0);
        const max = pair - (after?.min ?? 5);
        function resize(next: number, collapse = false): void {
          if (!collapse && max < min) return;
          const copy = [...sizes];
          copy[i] = collapse ? next : Math.max(min, Math.min(max, next));
          copy[i + 1] = pair - copy[i];
          setLocal(copy);
          onValueChange?.(copy);
        }
        function toggle(second: boolean): void {
          const end = after?.collapsible && (!collapsible || second);
          if (!end && !collapsible) return;
          const index = end ? i + 1 : i;
          const share = sizes[index];
          if (share) {
            saved.current.set(index, share);
            resize(end ? pair : 0, true);
          } else {
            // Adjacent panes can both be closed. Take spare space from the nearest open panes.
            const copy = [...sizes];
            const minimum = panes[index]?.min ?? 5;
            const wanted = saved.current.get(index) ?? Math.max(minimum, pair / 2);
            let taken = 0;
            for (let distance = 1; distance < copy.length && taken < wanted; distance++) {
              const offset = end ? -distance : distance;
              for (const donor of [index + offset, index - offset]) {
                const available = (copy[donor] ?? 0) - (panes[donor]?.min ?? 5);
                if (available <= 0) continue;
                const amount = Math.min(available, wanted - taken);
                copy[donor] = (copy[donor] ?? 0) - amount;
                taken += amount;
              }
            }
            if (taken < minimum) return;
            copy[index] = taken;
            setLocal(copy);
            onValueChange?.(copy);
          }
        }
        return (
          <Fragment key={label}>
            <section
              id={id}
              className="nd-pane nd"
              aria-label={label}
              hidden={size === 0}
              data-share={Math.round(size / 10)}
              ref={(node) => {
                if (node) node.style.flexGrow = String(size);
              }}
            >
              {content}
            </section>
            {after ? (
              <ResizeHandle
                label={label}
                controls={id}
                edge={vertical ? 'bottom' : 'end'}
                mode={oneOf(mode, ['live', 'line'], 'live')}
                className="nd-divider nd"
                steps={[5, 20]}
                initial={{
                  size,
                  min: collapsible ? 0 : min,
                  max: after.collapsible ? pair : Math.max(size, max),
                }}
                valueText={String(Math.round(size)) + '%'}
                read={() => {
                  const root = own.current;
                  if (!root || max < min) return undefined;
                  const lines = [...root.children].filter((part) => part.matches('.nd-divider'));
                  const taken = lines.reduce(
                    (all, line) => all + line.getBoundingClientRect()[vertical ? 'height' : 'width'],
                    0,
                  );
                  const room = (vertical ? root.clientHeight : root.clientWidth) - taken;
                  return { size, min, max, scale: room > 0 ? 100 / room : 0 };
                }}
                show={(next = size) => {
                  for (const [part, share] of [
                    [i, next],
                    [i + 1, pair - next],
                  ] as const) {
                    const node = document.getElementById(prefix + String(part));
                    if (!node) continue;
                    node.hidden = share === 0;
                    node.style.flexGrow = String(share);
                  }
                }}
                commit={(next) => resize(next)}
                reset={toggle}
              />
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
});
