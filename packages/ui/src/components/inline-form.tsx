'use client';

import { useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import type { NativeProps } from './native-props.ts';
import { cancelOnEscape } from './question.tsx';
import { isAfter, nothingHasFocus, tabStops } from './tab-stops.ts';
import { useFirst } from './use-first.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

export interface InlineFormProps extends NativeProps<'form'> {
  /** The buttons in the foot, the one that sends the form first. */
  actions: ReactNode;
  /** Quiet words at the end of the foot, for example what is still missing. */
  note?: ReactNode;
  /**
   * The person pressed Escape, and wrote nothing. Take the form away: the focus goes back to where it was before, or to what
   * stands in the place of the form.
   */
  onCancel?: (() => void) | undefined;
}

const hasWords = (field: HTMLInputElement): boolean => !/^(?:checkbox|radio|range|color)$/.test(field.type);

/** An element around the form, and what stands before the form in it. */
interface Place {
  around: Element;
  previous: Element | null;
}

function placesOf(form: Element): Place[] {
  const places: Place[] = [];
  for (let one = form; one.parentElement; one = one.parentElement)
    places.push({ around: one.parentElement, previous: one.previousElementSibling });
  return places;
}

/** The first control where the form was. The nearest place that has one counts. */
function stopAt(places: readonly Place[]): HTMLElement | undefined {
  for (const { around, previous } of places) {
    if (!around.isConnected) continue;
    const stops = tabStops(around, () => true);
    const next = stops.find((stop) => !previous || (isAfter(stop, previous) && !previous.contains(stop)));
    const found = next ?? stops.at(-1);
    if (found) return found;
  }
  return undefined;
}

/**
 * A form that opens in the page, below the title or the row that it belongs to. Its first field gets the focus. Its foot
 * stays in view while a person scrolls the fields.
 */
export const InlineForm = withRef(function InlineForm(
  { actions, note, onCancel, onInput, onKeyDown, className, children, ...rest }: InlineFormProps,
  ref: ForwardedRef<HTMLFormElement>,
): ReactElement {
  const root = useRef<HTMLFormElement>(null);
  const joined = useJoinedRef(root, ref);
  // The fields that a person wrote in
  const written = useRef(new Set<HTMLInputElement | HTMLTextAreaElement>());
  const isFirst = useFirst();
  const opener = useRef<Element>(null);
  useLayoutEffect(() => {
    const form = root.current;
    if (isFirst()) {
      const { activeElement } = document;
      opener.current = activeElement;
      // An application can give a field the focus with `autoFocus`.
      if (form && !form.contains(activeElement)) tabStops(form, () => true)[0]?.focus();
    }
    const { current: before } = opener;
    return () => {
      const places = form ? placesOf(form) : [];
      const isMine = nothingHasFocus() || form?.contains(document.activeElement) === true;
      // The button that opened the form can stand in its place again a moment later.
      queueMicrotask(() => {
        if (!isMine || form?.isConnected || !nothingHasFocus()) return;
        if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
        if (nothingHasFocus()) stopAt(places)?.focus({ preventScroll: true });
      });
    };
  }, [isFirst]);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape in a field takes the form away
    <form
      {...rest}
      ref={joined}
      className={cx('nd-inline-form', className)}
      onInput={(event) => {
        onInput?.(event);
        const { target } = event;
        if (target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && hasWords(target)))
          written.current.add(target);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!onCancel) return;
        const loses = [...written.current].some((field) => field.isConnected && field.value !== '');
        // Also not a window around the form: it would take the words away too.
        cancelOnEscape(event, loses ? () => undefined : onCancel);
      }}
    >
      {children}
      <div className="nd-inline-form-foot nd">
        {actions}
        {given(note) ? <div className="nd-inline-form-note nd">{note}</div> : null}
      </div>
    </form>
  );
});
