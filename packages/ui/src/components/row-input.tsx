'use client';

import { useRef, useState, type ReactElement } from 'react';
import { IconButton } from './button.tsx';
import type { Off } from './closed-types.ts';
import { Tooltip } from './tooltip.tsx';
import { useFirst } from './use-first.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** A name that the user can change in the row. */
export interface RowRename {
  /** The name of the field, for a screen reader, for example "Name of the file". */
  label: string;
  value: string;
  /** Shows the field. */
  open: boolean;
  /** The user pressed F2, or pressed the row two times. */
  onOpen: () => void;
  /**
   * The new name. It is `''` if the user took the name away, and `null` if they pressed Escape or changed nothing. So an
   * application that needs a name must keep the old one for `''`.
   */
  onDone: (value: string | null) => void;
  /**
   * A button in the field that finds a name. With `null`, the text stays. If `run` gives nothing, the field closes without a
   * change, for example because the name comes later with the data. The button can be off for now, and say why.
   */
  suggest?: {
    label: string;
    icon: ReactElement;
    run: () => Promise<string | null | void> | void;
  } & Off;
}

/**
 * On a phone, a tap takes the focus out of the field before its click, and Safari does not say where it goes. So a press in
 * the row waits for its click: on the button in the field, the edit goes on. All others call `leave`.
 */
function followPress(input: HTMLElement, leave: () => void): { waits: () => boolean; stop: () => void } {
  const field = input.parentElement;
  const row = input.closest('.nd-row, .nd-items-row');
  let press: AbortController | undefined;
  let late: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(late);
    press?.abort();
    press = undefined;
  };
  const settle = (event?: Event): void => {
    stop();
    if (field?.contains(document.activeElement)) return;
    if (event?.target instanceof Node && field?.contains(event.target)) input.focus();
    else leave();
  };
  const start = (): void => {
    stop();
    press = new AbortController();
    const options = { capture: true, signal: press.signal };
    // In the capture phase, the name is there before an action of the row runs.
    window.addEventListener('click', settle, options);
    window.addEventListener('pointercancel', () => settle(), options);
    window.addEventListener(
      'pointerup',
      () => {
        // Not each press becomes a click.
        late = setTimeout(settle, 500);
      },
      options,
    );
  };
  row?.addEventListener('pointerdown', start, true);
  return {
    waits: () => press !== undefined,
    stop: () => {
      stop();
      row?.removeEventListener('pointerdown', start, true);
    },
  };
}

/** The field with the name of a row. A press on a different place, Enter and Tab keep the new name. */
export function RowInput({ label, value, onDone, suggest }: RowRename): ReactElement {
  const [text, setText] = useState(value);
  // The application can have a new name while the field is open. It must not get the old one back.
  const [first] = useState(value);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const isFirst = useFirst();
  const ended = useRef(false);
  const end = (name: string | null): void => {
    if (ended.current) return;
    ended.current = true;
    onDone(name);
  };
  const save = (): void => {
    const name = text.trim();
    end(name === first.trim() || name === value.trim() ? null : name);
  };
  const latest = useRef(save);
  const waits = useRef<() => boolean>(null);
  useLayoutEffect(() => {
    latest.current = save;
  });
  useLayoutEffect(() => {
    ended.current = false;
    const field = input.current;
    if (isFirst()) {
      field?.focus();
      field?.select();
    }
    if (!field) return undefined;
    const press = followPress(field, () => latest.current());
    waits.current = press.waits;
    return press.stop;
  }, [isFirst]);
  const find = async (): Promise<void> => {
    const result = suggest?.run();
    if (result) setBusy(true);
    const name = result && (await result.catch(() => null));
    if (ended.current) return;
    setBusy(false);
    if (name === undefined) {
      end(null);
      return;
    }
    if (name) setText(name);
    input.current?.focus();
  };
  return (
    <span
      className="nd-row-rename nd"
      onBlur={(event) => {
        // The button in the field is a part of it.
        if (event.currentTarget.contains(event.relatedTarget)) return;
        if (event.relatedTarget !== null || !waits.current?.()) save();
      }}
    >
      <input
        ref={input}
        className="nd-row-input nd"
        aria-label={label}
        value={text}
        spellCheck={false}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // The keys of the list are not for a text.
          event.stopPropagation();
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Enter') save();
          else if (event.key === 'Escape') end(null);
          else return;
          event.preventDefault();
        }}
      />
      {suggest ? (
        <Tooltip text={suggest.reason} disabled={!suggest.disabled}>
          <IconButton
            label={suggest.label}
            size="tiny"
            tone="neutral"
            busy={busy}
            disabled={suggest.disabled}
            onClick={() => void find()}
          >
            {suggest.icon}
          </IconButton>
        </Tooltip>
      ) : null}
    </span>
  );
}
