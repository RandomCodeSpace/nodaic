'use client';

import { useRef, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import { InProse, useInProse } from './in-prose.ts';
import type { NativeProps } from './native-props.ts';
import { useTableBox } from './table-box.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

interface ProseBase extends NativeProps<'div'> {
  /** `large` is for texts that people read for a long time, for example the answers of an assistant. */
  size?: 'medium' | 'large';
  /** Less space, and titles at the size of the text, for example for an answer in a conversation. */
  compact?: boolean;
}

type ProseTone =
  | {
      /** Smaller and dim, also the titles, for example for the thoughts of an assistant. */
      quiet?: boolean | undefined;
      strong?: false | undefined;
    }
  | {
      quiet?: false | undefined;
      /** The text is a title: a short text with the weight and the lines of a title, for example a question. */
      strong?: boolean | undefined;
    };

export type ProseProps = ProseBase & ProseTone;

/** Gives a long text its styles: plain HTML, for example from Markdown. */
export const Prose = withRef(function Prose(
  { size = 'medium', compact = false, quiet = false, strong = false, className, ...rest }: ProseProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const inner = useInProse();
  return (
    <InProse.Provider value={true}>
      <div
        {...rest}
        ref={ref}
        className={cx(compact ? 'nd-prose nd-flow' : 'nd-prose', className)}
        data-size={size === 'large' ? 'large' : undefined}
        data-compact={compact ? '' : undefined}
        data-quiet={quiet ? '' : undefined}
        data-strong={strong ? '' : undefined}
        data-inner={inner ? '' : undefined}
      />
    </InProse.Provider>
  );
});

export interface ProseTableProps extends NativeProps<'table'> {
  /**
   * The table is a card, and more than 12 rows scroll in it below a head that stays. It has the form of `AnswerTable` of
   * `@nodaic/table`, so nothing moves when one takes the place of this table.
   */
  boxed?: boolean;
}

/**
 * A table in `Prose` that also scrolls with the keyboard. Use it for the element `table` if a library makes React
 * elements from your Markdown. Its children are the parts of a table.
 */
export const ProseTable = withRef(function ProseTable(
  { boxed = false, className, ...rest }: ProseTableProps,
  ref: ForwardedRef<HTMLTableElement>,
): ReactElement {
  const table = useRef<HTMLTableElement>(null);
  const joined = useJoinedRef(table, ref);
  useTableBox(table);
  const box = (
    <div className="nd-prose-table nd" data-boxed={boxed ? '' : undefined}>
      <table {...rest} ref={joined} className={className} />
    </div>
  );
  return boxed ? <div className="nd-prose-card nd">{box}</div> : box;
});
