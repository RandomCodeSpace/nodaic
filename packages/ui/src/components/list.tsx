import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Answer } from './answer.tsx';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { CheckIcon } from './icons.tsx';
import { ItemAnswer } from './list-answer.tsx';
import { TightList } from './list-tight.tsx';
import { oneOf } from './one-of.ts';
import { cancelOnEscape, KeepButton, QuestionText, type RowQuestion } from './question.tsx';
import { toneOrNone, type Tone } from './tone.ts';
import { UndoInPlace, type ItemGone } from './undo-in-place.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface ListBase extends NativeProps<'ul'> {
  /**
   * The width of the column for the marks. `word` has room for a word such as "High", so that all titles start at one
   * place. `number` shows the number of each row, for example for steps, and makes an ordered list.
   */
  marks?: 'icon' | 'word' | 'number';
}

type ListForm =
  | {
      /**
       * Low rows without lines, with a title of normal weight. With `tight`, a row is 24 px and not 28, for example for files, and
       * the children of an item stand beside its title in one line.
       */
      compact?: boolean | 'tight' | undefined;
      /** Thin lines between the rows, for a compact list in a text. A list that is not compact has them always. */
      lines?: boolean | undefined;
      dense?: false | undefined;
      columns?: false | undefined;
    }
  | {
      compact?: false | undefined;
      lines?: false | undefined;
      /** Rows with a line between them and little space, for a long list that a person looks through. */
      dense?: boolean | undefined;
      /**
       * The `cells` and the buttons of all rows stand below each other. A row is 52 px, or 40 px with `dense`. In a narrow
       * place, the cells stand below the title.
       */
      columns?: boolean | undefined;
    };

export type ListProps = ListBase & ListForm;

/** Rows of the same kind. Put `ListItem` in it. */
export const List = withRef(function List(
  {
    compact = false,
    lines = false,
    dense = false,
    columns = false,
    marks = 'icon',
    className,
    ...rest
  }: ListProps,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  // Both elements have the same attributes here.
  const Tag = marks === 'number' ? 'ol' : 'ul';
  const props = {
    ...rest,
    className: cx('nd-list', className),
    'data-compact': compact === 'tight' ? compact : compact ? '' : undefined,
    'data-columns': columns && !compact ? '' : undefined,
    'data-dense': dense && !compact ? '' : undefined,
    'data-lines': lines ? '' : undefined,
    'data-marks': marks === 'word' || marks === 'number' ? marks : undefined,
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a list with an order has the type of the other one
  const listRef = ref as ForwardedRef<HTMLUListElement & HTMLOListElement>;
  return compact === 'tight' ? (
    <TightList {...props} tag={Tag} listRef={listRef} />
  ) : (
    <Tag {...props} ref={listRef} />
  );
});

export interface ListCellProps extends NativeProps<'div'> {
  /** The width of the column. Give the same one in each row. */
  width?: 's' | 'm' | 'l' | 'xl';
  /** The color of the words. It is not the only sign: say it in the words too. */
  tone?: Tone;
  /** A number stands at the end of its column. */
  numeric?: boolean;
  /** A quiet second line. */
  detail?: ReactNode;
  /** Draws a thin line below the value that shows its part of the largest one, from 0 to 1. */
  share?: number;
}

/** One more value of a row, for example its state or its size. Put it in the `cells` of a `ListItem`. */
export const ListCell = withRef(function ListCell(
  { width = 'm', tone, numeric = false, detail, share, className, children, ...rest }: ListCellProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-list-cell', className)}
      data-width={oneOf(width, ['s', 'm', 'l', 'xl'], 'm')}
      data-tone={toneOrNone(tone)}
      data-numeric={numeric ? '' : undefined}
    >
      {children}
      {given(detail) ? <div className="nd-list-detail nd">{detail}</div> : null}
      {share === undefined ? null : (
        // The width is an SVG attribute. A strict content policy blocks a style attribute, but not this.
        <svg className="nd-list-share nd" aria-hidden="true" focusable="false">
          <rect
            className="nd-part nd"
            width={`${String(Math.min(1, Math.max(0, share)) * 100)}%`}
            height="100%"
          />
        </svg>
      )}
    </div>
  );
});

const itemRow = '.nd-list-item';

/** With the `title` `null`, the children have the complete row, so a value beside them does not compile. */
type Beside<Heading, Value> = Heading extends null ? undefined : Value;

export interface ListItemProps<Heading extends ReactNode = ReactNode> extends Omit<
  NativeProps<'li'>,
  'title'
> {
  /** With `null`, the children take the complete row, for example a form in the place of an item. */
  title: Title<Heading>;
  /** A mark before the text, for example an `Avatar` or an icon. */
  mark?: Beside<Heading, ReactNode>;
  /** Buttons or a state at the end of the row. */
  actions?: Beside<Heading, ReactNode>;
  /** One or more `ListCell` between the text and the buttons, in a list with `columns`. */
  cells?: ReactNode;
  /** It is turned off, or it waits, so its words are quiet. Say why in a cell or in the text. */
  off?: boolean;
  /**
   * What happened to the last change in the row, as in a `Setting`. In a list with `columns`, "Saved" stands on the line of the
   * title, and `null` keeps the room for it. In other lists, in a narrow place and for a reason, the answer has a line below the row.
   */
  answer?: Beside<Heading, Answer | null | undefined>;
  /** It asks in its own place, before it does something that a person cannot take back. The safe button takes the place of `actions`. */
  question?: RowQuestion | null | undefined;
  /** It is gone, and "Undo" stands in its place. Take the item out of the list when `onEnd` runs. */
  gone?: ItemGone | null | undefined;
  /** This is the present or the new one. It has a line at its start, so it is clear also without its color. */
  chosen?: boolean;
}

/** One row. Its children are the text below the title. */
export const ListItem = withRef(function ListItem<Heading extends ReactNode>(
  {
    title,
    mark,
    cells,
    actions,
    off = false,
    answer,
    question,
    gone,
    chosen = false,
    onKeyDown,
    className,
    children,
    ...rest
  }: ListItemProps<Heading>,
  ref: ForwardedRef<HTMLLIElement>,
): ReactElement {
  const asks = question && !gone ? question : undefined;
  const isWhole = !given(title) && !gone;
  const text = gone ? gone.text : children;
  // Without a mark in the list, a tick would move the words.
  const shown = gone ? (gone.icon ?? (given(mark) ? <CheckIcon /> : undefined)) : mark;
  const buttons = gone ? (
    <UndoInPlace gone={gone} />
  ) : asks ? (
    <KeepButton question={asks} row={itemRow} />
  ) : (
    actions
  );
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape is the safe answer of its buttons
    <li
      {...rest}
      ref={ref}
      onKeyDown={
        asks
          ? (event) => {
              onKeyDown?.(event);
              cancelOnEscape(event, asks.onCancel);
            }
          : onKeyDown
      }
      aria-current={chosen || undefined}
      className={cx('nd-list-item', className)}
      data-chosen={chosen ? '' : undefined}
      data-off={off ? '' : undefined}
      data-asks={asks ? '' : undefined}
      data-whole={isWhole ? '' : undefined}
      data-gone={gone ? '' : undefined}
      data-answer={answer === undefined ? undefined : given(text) ? 'text' : ''}
    >
      {shown === undefined ? null : <div className="nd-list-mark nd">{shown}</div>}
      <div className="nd-list-body nd">
        {given(title) ? <div className="nd-list-title nd">{title}</div> : null}
        {isWhole ? children : text === undefined ? null : <div className="nd-list-text nd">{text}</div>}
      </div>
      {given(cells) && !gone ? <div className="nd-list-cells nd">{cells}</div> : null}
      {buttons === undefined ? null : <div className="nd-list-actions nd">{buttons}</div>}
      {answer === undefined ? null : <ItemAnswer answer={asks || gone ? null : answer} />}
      {asks ? <QuestionText question={asks} /> : null}
    </li>
  );
});
