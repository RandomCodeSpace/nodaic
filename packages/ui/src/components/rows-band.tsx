import { useId, useRef, type ForwardedRef, type MouseEvent, type ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import type { RowTile } from './rows-plan.ts';
import { safeHref } from './safe-href.ts';
import { Tile } from './tile.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

/** One row of a band, as data. The names are the ones of `RowItem`. */
export interface RowsBandItem {
  id: string;
  title: string;
  /** At the start. */
  tile?: RowTile | undefined;
  /** Quiet words after the title, for example the name of the project. */
  detail?: string | undefined;
  /** A few words at the place where a list with `wide` has its buttons, for example a date. */
  beside?: string | undefined;
  /** At the end of the row, for example how long it is until then. */
  end?: string | undefined;
  /** The row is a link: a person can open it in a new tab. */
  href?: string | undefined;
}

export interface RowsBandProps<Label extends string = string> extends Omit<
  NativeProps<'section'>,
  'children' | 'title' | 'aria-label' | 'aria-labelledby'
> {
  /** What the rows are. It stands at the start of the band. */
  label: Name<Label>;
  rows: readonly RowsBandItem[];
  /** A press on a row. A press for a new tab goes to the browser. */
  onOpen: (id: string) => void;
  /** The same number as `wide` of the list above it. Then the words of both stand in the same columns. */
  wide: number;
}

/** A few rows of a different kind at the foot of a list with `wide`, for example what comes next. */
export const RowsBand = withRef(function RowsBand<Label extends string>(
  { label, rows, onOpen, wide, className, ...rest }: RowsBandProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const own = useRef<HTMLElement>(null);
  const name = useId();
  useLayoutEffect(() => {
    own.current?.style.setProperty('--nd-band-narrow', `${String(wide)}px`);
  }, [wide]);
  return (
    <section
      {...rest}
      ref={useJoinedRef(own, ref)}
      aria-labelledby={name}
      className={cx('nd-band', className)}
    >
      <div id={name} className="nd-band-label nd">
        {label}
      </div>
      <ul className="nd-band-list nd">
        {rows.map((row) => (
          <li key={row.id} className="nd-band-item nd">
            <Press row={row} onOpen={onOpen} />
          </li>
        ))}
      </ul>
    </section>
  );
});

function Press({
  row: { id, title, tile, detail, beside, end, href },
  onOpen,
}: { row: RowsBandItem } & Pick<RowsBandProps, 'onOpen'>): ReactElement {
  const looks = { className: 'nd-band-press nd', 'data-tile': tile ? '' : undefined };
  const content = (
    <>
      <span className="nd-band-words nd">
        {tile ? (
          <Tile
            src={tile.src}
            series={tile.series}
            {...(tile.icon && { icon: tile.icon })}
            {...(tile.text !== undefined && { text: tile.text })}
            size="s"
          />
        ) : null}
        <span className="nd-band-name nd" dir="auto">
          {title}
        </span>{' '}
        {detail === undefined ? null : (
          <span className="nd-band-quiet nd" dir="auto">
            {detail}
          </span>
        )}
        {tile?.label === undefined ? null : <span className="nd-hidden nd"> {tile.label}</span>}
      </span>{' '}
      {beside === undefined ? null : <span className="nd-band-beside nd">{beside}</span>}{' '}
      {end === undefined ? null : <span className="nd-band-end nd">{end}</span>}
    </>
  );
  if (href === undefined)
    return (
      <button type="button" {...looks} onClick={() => onOpen(id)}>
        {content}
      </button>
    );
  const press = (event: MouseEvent): void => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onOpen(id);
  };
  return (
    <a href={safeHref(href)} {...looks} onClick={press}>
      {content}
    </a>
  );
}
