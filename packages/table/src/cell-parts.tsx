import {
  AlertIcon,
  CheckIcon,
  CloseIcon,
  MinusIcon,
  type IconProps,
  type NativeProps,
  type Tone,
} from '@nodaic/ui';
import { cx, withRef } from '@nodaic/ui/internal';
import { Fragment, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Extent, RowState } from './values.ts';

const looks: Readonly<Record<RowState, readonly [Tone, (props: IconProps) => ReactElement]>> = {
  passed: ['success', CheckIcon],
  failed: ['danger', CloseIcon],
  warning: ['warning', AlertIcon],
  skipped: ['neutral', MinusIcon],
};

export interface StateCellProps extends NativeProps<'span'> {
  state: RowState;
  /** The state in words. The color and the icon never say it alone. */
  children: string;
}

/** The state of a row in a cell of a table: an icon and a word. */
export const StateCell = withRef(function StateCell(
  { state, className, children, ...rest }: StateCellProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const [tone, Icon] = Object.hasOwn(looks, state) ? looks[state] : looks.skipped;
  return (
    <span {...rest} ref={ref} className={cx('nd-cell-state', className)} data-tone={tone}>
      <Icon />
      {children}
    </span>
  );
});

export interface PathCellProps extends Omit<NativeProps<'span'>, 'children'> {
  path: string;
}

/** The path of a file in a cell of a table. It goes to the next line only after a "/". */
export const PathCell = withRef(function PathCell(
  { path, className, ...rest }: PathCellProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  return (
    <span {...rest} ref={ref} className={cx('nd-cell-path', className)}>
      {path.split(/(?<=[/\\])(?=.)/).map((piece, index) => (
        // The pieces of one path never change their order.
        // oxlint-disable-next-line react/no-array-index-key
        <Fragment key={index}>
          {index === 0 ? null : <wbr className="nd-part nd" />}
          <span className="nd-cell-piece nd">{piece}</span>
        </Fragment>
      ))}
    </span>
  );
});

const percent = (part: number): string => `${String(Math.round(part * 1000) / 10)}%`;

/**
 * A quiet bar below the number of a cell. It is a drawing with attributes, because the content policy blocks a style in
 * the HTML of a server. The cell is its box, so it changes no size.
 */
export function Bar({ value, extent }: { value: number; extent: Extent }): ReactElement | null {
  const size = extent.to - extent.from;
  if (size === 0 || !Number.isFinite(value)) return null;
  const zero = -extent.from / size;
  const end = (value - extent.from) / size;
  return (
    <svg className="nd-cell-bar nd" aria-hidden="true" focusable="false">
      <rect className="nd-cell-bar-track nd" width="100%" height="100%" />
      <rect
        className={value < 0 ? 'nd-cell-bar-below nd' : 'nd-cell-bar-value nd'}
        x={percent(Math.min(zero, end))}
        width={percent(Math.abs(end - zero))}
        height="100%"
      />
    </svg>
  );
}

/** The cell shows nothing. */
export function isBlank(content: ReactNode): boolean {
  if (content === null || content === undefined || typeof content === 'boolean') return true;
  return typeof content === 'string' && content.trim() === '';
}

/** The content of the first cell, as a button that makes its row the current one. A second press takes it back. */
export function CurrentButton({
  current,
  name,
  onPress,
  children,
}: {
  current: boolean;
  /** For a cell without a text. */
  name?: string | undefined;
  onPress: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      className="nd-cell-current nd"
      aria-label={name}
      // Without a content, it fills the cell, and does not change its size.
      data-nd-blank={isBlank(children) ? '' : undefined}
      aria-pressed={current}
      onClick={onPress}
    >
      {children}
    </button>
  );
}
