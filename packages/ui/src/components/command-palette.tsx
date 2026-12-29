'use client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { ActionDialog, type LaunchProps } from './action-dialog.tsx';
import { ask, type OpenReason } from './popup.ts';
import { ChoiceList, type Choice } from './choice-list.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { Kbd } from './kbd.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface Command {
  /** A unique key. */
  id: string;
  label: string;
  group?: string;
  /** A key combination such as Ctrl+Shift+S. It works while the palette is open. */
  shortcut?: string;
  /** Runs when the user selects the command, after the palette closes. */
  run: () => void;
}
interface CommandOptions {
  /** The commands, or a promise of them. */
  options: readonly Command[] | Promise<readonly Command[]>;
  /** Press Control or Command with this key. Set false to turn it off. */
  shortcut?: string | false;
}

export type CommandPaletteProps<Label extends string = string> = LaunchProps<Label> & CommandOptions;

export const CommandPalette = withRef(function CommandPalette<Label extends string>(
  { options, shortcut = 'k', open, defaultOpen = false, onOpenChange, ...rest }: CommandPaletteProps<Label>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const words = useWords();
  const [local, setLocal] = useState(defaultOpen);
  const visible = open ?? local;
  const [result, setResult] = useState<{
    source: Promise<readonly Command[]>;
    items: readonly Command[] | null;
  }>();
  const loaded = 'then' in options ? (result?.source === options ? result.items : undefined) : options;
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const joinedRef = useJoinedRef(trigger, ref);
  useEffect(() => {
    if (!('then' in options)) return undefined;
    let live = true;
    void options.then(
      (items) => {
        if (live) setResult({ source: options, items });
        return undefined;
      },
      () => {
        if (live) setResult({ source: options, items: null });
      },
    );
    return () => {
      live = false;
    };
  }, [options]);
  const toggle = useCallback(
    (next: boolean, reason: OpenReason): boolean => {
      const agreed = ask(onOpenChange, next, reason);
      if (agreed) {
        setLocal(next);
        setQuery('');
      }
      return agreed;
    },
    [onOpenChange],
  );
  useEffect(() => {
    if (!shortcut) return undefined;
    function press(event: KeyboardEvent): void {
      if (
        shortcut &&
        !event.defaultPrevented &&
        !event.repeat &&
        // A `fieldset` around the button can also turn it off.
        !trigger.current?.matches(':disabled') &&
        !event.altKey &&
        !event.shiftKey &&
        event.ctrlKey !== event.metaKey &&
        event.key.toLowerCase() === shortcut.toLowerCase()
      ) {
        event.preventDefault();
        toggle(!visible, 'press');
      }
    }
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, [shortcut, toggle, visible]);
  function run(item: Command): void {
    setRecent([item.id, ...recent.filter((id) => id !== item.id)].slice(0, 5));
    toggle(false, 'item');
    item.run();
  }
  const choices = useMemo(() => {
    const byId = new Map(loaded?.map((item) => [item.id, item]));
    const last = query ? [] : recent.flatMap((id) => byId.get(id) ?? []);
    const wanted = query.trim().toLocaleLowerCase();
    const others = (loaded ?? []).filter(
      (item) => !last.includes(item) && item.label.toLocaleLowerCase().includes(wanted),
    );
    const choice = (item: Command, group: string): Choice => ({
      value: item.id,
      label: item.label,
      group,
      ...(item.shortcut ? { end: <Kbd>{item.shortcut}</Kbd> } : undefined),
    });
    return [
      ...last.map((item) => choice(item, words.recent)),
      ...others.map((item) => choice(item, item.group ?? words.commands)),
    ];
  }, [loaded, query, recent, words]);
  return (
    <ActionDialog
      {...rest}
      ref={joinedRef}
      open={visible}
      onOpenChange={(next, { reason, cancel }) => {
        if (!toggle(next, reason)) cancel();
      }}
      initialFocus={input}
      popupClass="nd-command-palette"
      popupKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.repeat ||
          event.nativeEvent.isComposing ||
          !(event.ctrlKey || event.metaKey || event.altKey)
        )
          return;
        const keys = [
          event.ctrlKey && 'Ctrl',
          event.metaKey && 'Meta',
          event.altKey && 'Alt',
          event.shiftKey && 'Shift',
          event.key,
        ]
          .filter(Boolean)
          .join('+')
          .toLowerCase();
        const command = loaded?.find((item) => item.shortcut?.toLowerCase() === keys);
        if (command) {
          event.preventDefault();
          run(command);
        }
      }}
    >
      <input
        ref={input}
        type="text"
        aria-label={words.searchCommands}
        placeholder={words.search}
        autoComplete="off"
        className="nd-input"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ChoiceList
        field={input}
        label={words.commands}
        className="nd-commands"
        options={choices}
        empty={
          loaded === undefined
            ? words.commandsLoading
            : loaded === null
              ? words.commandsFailed
              : words.noCommands
        }
        onTake={(id) => {
          const item = loaded?.find((command) => command.id === id);
          if (item) run(item);
        }}
      />
    </ActionDialog>
  );
});
