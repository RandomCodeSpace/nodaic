import { useCallback, useInsertionEffect, useRef, type ReactElement, type RefObject } from 'react';
import { Button } from './button.tsx';
import { SegmentMeter } from './meters.tsx';
import type { RowItem, RowLine, RowWide, RowWords } from './rows-plan.ts';
import { hasOwnBars } from './scroll-mark.ts';
import { tipAttribute } from './tooltip-control.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

// The part of a row that goes on over the width of the page. The words are in the press of the row, so all of the row is one
// control. Only buttons stand beside it, because a control can have none in it.

/** A button beside a row. */
export interface RowButton {
  /** What `onAction` gets. */
  value: string;
  label: string;
  icon?: ReactElement | undefined;
  /** The one that a person most often wants. */
  primary?: boolean | undefined;
  /** Why it is off now. */
  off?: string | undefined;
}

/** The buttons of a row, or a few words in their place, for example the answer that the person gave. */
export type RowButtons = readonly RowButton[] | string | undefined;

/** Two texts without a space between them would be one word for a screen reader, so the caller puts one there. */
function lineOf(line: RowLine | undefined, at: string): ReactElement | null {
  if (line === undefined) return null;
  const parts: readonly (string | RowWords)[] = typeof line === 'string' ? [line] : line;
  return (
    <span className="nd-items-line nd" data-at={at}>
      {parts.map((part, index) =>
        typeof part === 'string' ? (
          part
        ) : (
          <span
            // oxlint-disable-next-line react/no-array-index-key -- a part is its place in the line
            key={index}
            className="nd-items-word nd"
            data-tone={part.tone}
            data-strong={part.strong ? '' : undefined}
            data-code={part.code ? '' : undefined}
            dir={part.code || part.tone === 'added' || part.tone === 'removed' ? 'ltr' : undefined}
          >
            {part.text}
          </span>
        ),
      )}
    </span>
  );
}

/** The words beside a row. */
export function WideWords({ wide, isChild }: { wide: RowWide | undefined; isChild: boolean }): ReactElement {
  const [first, second] = wide?.lines ?? [];
  const [end, last] = wide?.end ?? [];
  const isOne = isChild || second === undefined;
  return (
    <>
      {lineOf(first, isOne ? 'only' : 'first')} {isOne ? null : lineOf(second, 'second')} {lineOf(end, 'end')}{' '}
      {isChild ? null : lineOf(last, 'last')}
    </>
  );
}

/** The buttons beside a row, or its meter. */
export function WideSlot({
  title,
  buttons,
  meter,
  stop,
  tip,
}: {
  title: string;
  buttons: RowButtons;
  meter: RowItem['meter'];
  /** The Tab key goes from the row to its buttons. */
  stop: boolean;
  tip: string;
}): ReactElement | null {
  if (typeof buttons === 'string')
    return (
      <span className="nd-items-slot nd">
        <bdi>{buttons}</bdi>
      </span>
    );
  if (buttons !== undefined && buttons.length > 0)
    return (
      <SlotButtons
        // With other buttons, the one with the focus can be gone.
        key={buttons.map(({ value }) => value).join(' ')}
        title={title}
        buttons={buttons}
        stop={stop}
        tip={tip}
      />
    );
  if (!meter) return null;
  return (
    // The row has the same words for a screen reader.
    <span className="nd-items-slot nd" data-meter="" aria-hidden>
      <SegmentMeter decorative sorted size="s" states={meter.states} items={meter.items} />
      <bdi>{meter.text}</bdi>
    </span>
  );
}

function SlotButtons({
  title,
  buttons,
  stop,
  tip,
}: {
  title: string;
  buttons: readonly RowButton[];
  stop: boolean;
  tip: string;
}): ReactElement {
  const slot = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = slot.current;
    const press = element?.parentElement?.querySelector<HTMLElement>(':scope > .nd-items-press');
    return () => {
      if (!element?.contains(document.activeElement)) return;
      queueMicrotask(() => {
        const { activeElement, body } = document;
        if (!element.isConnected && (activeElement === null || activeElement === body))
          press?.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <span ref={slot} className="nd-items-slot nd" data-buttons="">
      {buttons.map(({ value, label, icon, primary, off }) => (
        <Button
          key={value}
          size="small"
          variant={primary ? 'primary' : 'secondary'}
          data-act="button"
          data-button={value}
          tabIndex={stop ? 0 : -1}
          aria-label={`${label}: ${title}`}
          {...(off === undefined
            ? undefined
            : { 'aria-disabled': true, 'data-name': off, [tipAttribute]: tip })}
        >
          {icon}
          {label}
        </Button>
      ))}
    </span>
  );
}

/** What the CSS has without a script, in pixels. */
const usual = { wide: 320, bar: 8 };

/**
 * Gives the CSS the width of the narrow part, and the one of the scroll bar that this part has when it is alone. TRAP: a value
 * gives all rows their styles again, so a long list with the usual ones gets none.
 *
 * The answer is for the `ref` of the list. React calls it before all layout effects, so the first measure of the list has the
 * width already. In an effect after it, all rows would get their styles two times.
 */
export function useWideWidth(
  view: RefObject<HTMLElement | null>,
  body: RefObject<HTMLElement | null>,
  wide: number | undefined,
): (element: HTMLElement | null) => void {
  const latest = useRef(wide);
  useInsertionEffect(() => {
    latest.current = wide;
    if (view.current) writeWide(view.current, wide);
  }, [view, wide]);
  const hasWidth = wide !== undefined;
  useLayoutEffect(() => {
    const [box, content] = [view.current, body.current];
    if (!box || !content || !hasWidth) return undefined;
    let last = hasOwnBars() ? usual.bar : 0;
    // The bar comes and goes with the height of the content.
    const sizes = new ResizeObserver(() => {
      const bar = box.offsetWidth - box.clientWidth;
      if (bar === last) return;
      last = bar;
      box.style.setProperty('--nd-items-bar', `${String(bar)}px`);
    });
    sizes.observe(content);
    sizes.observe(box);
    return () => {
      sizes.disconnect();
      box.style.removeProperty('--nd-items-bar');
    };
  }, [view, body, hasWidth]);
  return useCallback((element) => {
    if (element) writeWide(element, latest.current);
  }, []);
}

function writeWide({ style }: HTMLElement, wide = usual.wide): void {
  if (wide === usual.wide) style.removeProperty('--nd-items-narrow');
  else style.setProperty('--nd-items-narrow', `${String(wide)}px`);
}
