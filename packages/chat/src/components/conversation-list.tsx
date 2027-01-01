'use client';

import { cx, ownKeys, safeHref, useBack, useHidden, withRef } from '@nodaic/ui/internal';
import { MoreIcon, Dot, type Tone } from '@nodaic/ui';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useChatWords, chatEnglish, type ChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface ConversationItem<Id extends string = string> {
  id: Id;
  title: string;
  /** When it changed last: a date, or milliseconds as from `Date.now()`. The groups need it. */
  time?: Date | number;
  /** With an address, the item is a link. Without it, the item is a button. */
  href?: string;
  /** A state as a dot. The label says it in words, for example "Answer is ready". */
  state?: { tone: Tone; label: string };
}

export interface ConversationAction<Action extends string = string> {
  value: Action;
  label: string;
  /** The action causes a loss, for example "Delete". */
  danger?: boolean;
}

interface ConversationListBase<Item extends ConversationItem> extends Omit<
  NativeProps<'nav'>,
  'children' | 'onSelect' | 'aria-label' | 'aria-labelledby'
> {
  /** The name of the list. */
  label?: string;
  /** The newest first. Items that follow each other in one group show below one title. */
  items: readonly Item[];
  /** The id of the conversation that the user looks at. */
  current?: NoInfer<Item['id']> | undefined;
  /**
   * The title of the group of an item. Without it, the groups are English dates: "Today",
   * "Yesterday", "Last 7 days", "Last 30 days" and "Older".
   */
  group?: (item: Item) => string;
  /** The moment that "Today" comes from. A page from a server needs it, so that both make the same groups. */
  now?: Date | number;
  /** What the list says when it has no items. */
  empty?: ReactNode;
}

/** An item without an address needs the application to open it. */
type Opening<Item extends ConversationItem> =
  | { onSelect: (id: Item['id']) => void }
  | { onSelect?: undefined; items: readonly (ConversationItem & { href: string })[] };

type Menu<Item extends ConversationItem, Action extends string> =
  | {
      /** The menu of each item. */
      actions: readonly ConversationAction<Action>[];
      onAction: (action: Action, id: Item['id']) => void;
    }
  | { actions?: undefined; onAction?: undefined };

export type ConversationListProps<
  Item extends ConversationItem = ConversationItem,
  Action extends string = string,
> = ConversationListBase<Item> & Opening<Item> & Menu<Item, Action>;

const day = 86_400_000;

/** The group of a time: "Today", "Yesterday", "Last 7 days", "Last 30 days" or "Older". */
export function dateGroup(
  time: Date | number,
  now: Date | number = Date.now(),
  words: ChatWords = chatEnglish,
): string {
  const today = new Date(now).setHours(0, 0, 0, 0);
  // Half a day more, so that a day of 23 or 25 hours has no effect.
  const age = Math.round((today - new Date(time).setHours(0, 0, 0, 0)) / day);
  if (age <= 0) return words.today;
  if (age === 1) return words.yesterday;
  if (age < 7) return words.last7Days;
  return age < 30 ? words.last30Days : words.older;
}

interface Section<Item> {
  title: string;
  items: Item[];
}

/** Earlier conversations, in groups by date. */
export const ConversationList = withRef(function ConversationList<
  const Item extends ConversationItem,
  Action extends string = string,
>(
  {
    label,
    items,
    current,
    onSelect,
    group,
    now,
    actions,
    onAction,
    empty,
    className,
    ...rest
  }: ConversationListProps<Item, Action>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useChatWords();
  const id = useId();
  const moment = now ?? Date.now();
  const sections: Section<Item>[] = [];
  for (const item of items) {
    const title = group ? group(item) : item.time === undefined ? '' : dateGroup(item.time, moment, words);
    const last = sections.at(-1);
    if (last?.title === title) last.items.push(item);
    else sections.push({ title, items: [item] });
  }

  return (
    <nav
      {...rest}
      ref={ref}
      aria-label={label ?? words.conversations}
      className={cx('nd-chats nd-chat', className)}
    >
      {sections.map((section, index) => {
        // A group can come back later in the list, so its place is in the id.
        const titleId = `${id}-${String(index)}`;
        return (
          <div key={titleId} className="nd-chats-group nd">
            {section.title ? (
              <h2 id={titleId} className="nd-rail-title nd">
                {section.title}
              </h2>
            ) : null}
            <ul className="nd-chats-list nd" aria-labelledby={section.title ? titleId : undefined}>
              {section.items.map((item) => {
                const here = item.id === current;
                const href = safeHref(item.href);
                const content = (
                  <>
                    <span className="nd-chats-title nd">{item.title}</span>
                    {/* At the end, so that all titles start at one line and nothing moves when a state comes. */}
                    {item.state ? <Dot tone={item.state.tone} label={item.state.label} /> : null}
                  </>
                );
                return (
                  <li key={item.id} className="nd-chats-row nd" data-current={here || undefined}>
                    {href === undefined ? (
                      <button
                        type="button"
                        className="nd-chats-item nd"
                        aria-current={here || undefined}
                        onClick={() => onSelect?.(item.id)}
                      >
                        {content}
                      </button>
                    ) : (
                      <a
                        className="nd-chats-item nd"
                        href={href}
                        aria-current={here ? 'page' : undefined}
                        onClick={() => onSelect?.(item.id)}
                      >
                        {content}
                      </a>
                    )}
                    {actions && actions.length > 0 ? (
                      <RowMenu
                        label={words.actionsFor(item.title)}
                        actions={actions}
                        onAction={(action) => onAction?.(action, item.id)}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      {items.length === 0 ? <p className="nd-chats-empty nd">{empty ?? words.noConversations}</p> : null}
    </nav>
  );
});

interface RowMenuProps<Action extends string> {
  label: string;
  actions: readonly ConversationAction<Action>[];
  onAction: (action: Action) => void;
}

/** A small menu. The `Menu` of `@nodaic/ui` replaces it when that package has one. */
function RowMenu<Action extends string>({ label, actions, onAction }: RowMenuProps<Action>): ReactElement {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useHidden(() => setOpen(false));

  // A press at a different place closes the menu.
  useEffect(() => {
    if (!open) return undefined;
    const press = (event: PointerEvent): void => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', press);
    return () => {
      document.removeEventListener('pointerdown', press);
    };
  }, [open]);

  const close = (): void => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div
      ref={root}
      className="nd-part nd"
      onBlur={(event) => {
        // Tab went out of the menu.
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="nd-chats-more nd"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <MoreIcon />
      </button>
      {open ? (
        <RowActions
          label={label}
          actions={actions}
          onClose={close}
          onAction={(action) => {
            close();
            onAction(action);
          }}
        />
      ) : null}
    </div>
  );
}

// The open menu is a component of its own, because the server must not see its layout effect.
function RowActions<Action extends string>({
  label,
  actions,
  onAction,
  onClose,
}: RowMenuProps<Action> & { onClose: () => void }): ReactElement {
  const menu = useRef<HTMLDivElement>(null);
  useBack(true, onClose);

  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    // The part that scrolls cuts the menu. Without room below the row, the menu opens above it.
    let limit = window.innerHeight;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (getComputedStyle(parent).overflowY !== 'visible') {
        limit = Math.min(limit, parent.getBoundingClientRect().bottom);
        break;
      }
    }
    if (element.getBoundingClientRect().bottom > limit) element.dataset['side'] = 'top';
    element.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, []);

  const key = (event: KeyboardEvent<HTMLDivElement>): void => {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = items.findIndex((item) => item === document.activeElement);
    const last = items.length - 1;
    const to =
      event.key === 'ArrowDown'
        ? at === last
          ? 0
          : at + 1
        : event.key === 'ArrowUp'
          ? at <= 0
            ? last
            : at - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined;
    if (to !== undefined) items[to]?.focus();
    else if (event.key === 'Escape') onClose();
    else return;
    event.preventDefault();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- the focus is on an item of the menu
    <div
      ref={menu}
      className="nd-chats-menu nd"
      role="menu"
      aria-label={label}
      data-nd-popup="menu"
      onKeyDown={ownKeys(key)}
    >
      {actions.map((action) => (
        <button
          key={action.value}
          type="button"
          className="nd-chats-action nd"
          role="menuitem"
          tabIndex={-1}
          data-tone={action.danger ? 'danger' : undefined}
          onClick={() => {
            onAction(action.value);
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
