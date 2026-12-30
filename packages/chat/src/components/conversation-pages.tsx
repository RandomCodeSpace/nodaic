'use client';

import { Button, Spinner } from '@nodaic/ui';
import type { NativeProps } from '@nodaic/ui';
import { useJoinedRef, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  Component,
  startTransition,
  useEffect,
  useImperativeHandle,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import type { RailValue } from './conversation-context.ts';
import { ConversationFrame, type ConversationLook } from './conversation-frame.tsx';
import type { GoToOptions } from './go-to.ts';
import {
  pageEngine,
  type PageAction,
  type PageEngine,
  type PageHost,
  type PageStatus,
  type PageTarget,
  type ReadPage,
} from './page-engine.ts';
import { pageReducer, shownOf } from './page-state.ts';
import { empty, hasMore, type PageItem, type Side } from './page-window.ts';
import { useChatWords } from './words.tsx';

export type { PageRequest, PageTarget, ReadPage } from './page-engine.ts';
export type { Page, PageItem } from './page-window.ts';

/** What an application can do with a long history. */
export interface ConversationPagesControl<Item extends PageItem = PageItem> {
  /** Goes to the newest message and follows it again, for example after the user sent a message. */
  toEnd: () => void;
  /**
   * Goes to a message, lights it and gives it the focus. If the message is not in the page, the list reads it. A function
   * gets the items of each page and gives the id, the side to go on, or `null` if the message does not exist. The answer is
   * `false` if nothing was found, or if the reader did something else.
   */
  goTo: (target: PageTarget<Item>, options?: GoToOptions) => Promise<boolean>;
  /** Reads again what is in the page, for example after items went away or after a lost connection. */
  reload: () => void;
}

export interface ConversationPagesProps<Item extends PageItem>
  extends Omit<NativeProps<'div'>, 'children'>, ConversationLook {
  /**
   * Gives one part of the history. `null` means that this question has no direct answer: then the list reads page after page.
   */
  read: ReadPage<Item>;
  /** The messages. Each row has the `id` of its item, or `data-nd-items` with the ids of all items in it. */
  children: (items: readonly Item[], more: { older: boolean; newer: boolean }) => ReactNode;
  /** The newest items as the application has them now. The last one can still grow. */
  live?: readonly Item[] | undefined;
  /** The name of this conversation. With it, the reader comes back to the same place. */
  memory?: string | undefined;
  /** The size of an item in bytes, if some of them are very large. */
  sizeOf?: ((item: Item) => number) | undefined;
  /** Gets `toEnd`, `goTo` and `reload`. */
  control?: Ref<ConversationPagesControl<Item>> | undefined;
  /** The reader came to the end of the newest message, or left it. */
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
}

/**
 * A `Conversation` for a history of any length. It reads pages when the reader comes near to an edge, and it takes pages
 * away that are far. The text of the reader never moves.
 */
export const ConversationPages = withRef(function ConversationPages<Item extends PageItem>(
  props: ConversationPagesProps<Item>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  // A different conversation starts again.
  return <Pages key={props.memory} {...props} outerRef={ref} />;
});

interface KeeperProps {
  shown: unknown;
  before: () => void;
  after: () => void;
}

/** Only a class can look at the page just before React changes it. */
class Keeper extends Component<KeeperProps> {
  override getSnapshotBeforeUpdate(): null {
    this.props.before();
    return null;
  }
  override componentDidUpdate(): void {
    this.props.after();
  }
  override render(): null {
    return null;
  }
}

const noItems: readonly never[] = [];
const waits: PageStatus = { first: 'reading', older: undefined, newer: undefined, jump: undefined };

function Pages<Item extends PageItem>({
  label,
  size,
  width,
  scrollRef = null,
  start,
  end,
  dock,
  over,
  rail,
  toEndButton,
  newMessages,
  read,
  live = noItems,
  memory,
  sizeOf,
  control,
  onAtEndChange,
  outerRef,
  children,
  ...outer
}: ConversationPagesProps<Item> & { outerRef: ForwardedRef<HTMLDivElement> }): ReactElement {
  const words = useChatWords();
  const view = useRef<HTMLElement>(null);
  const joinedView = useJoinedRef(view, typeof scrollRef === 'string' ? null : scrollRef);
  const list = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const engine = useRef<PageEngine<Item>>(null);

  const [state, change] = useReducer(pageReducer<Item>, { window: empty, live, tail: false });
  // The newest items belong to the same picture as the rest. So it does not wait for an effect.
  if (state.live !== live) change({ type: 'live', live });
  const shown = useMemo(() => shownOf(state), [state]);
  const [status, setStatus] = useState(waits);
  const [following, setFollowing] = useState(true);
  const more = { older: hasMore(state.window, 'older'), newer: hasMore(state.window, 'newer') };
  const atEnd = following && !more.newer;

  const tell = useRef(onAtEndChange);
  useEffect(() => {
    tell.current = onAtEndChange;
  });
  const told = useRef(true);
  useEffect(() => {
    if (told.current === atEnd) return;
    told.current = atEnd;
    tell.current?.(atEnd);
  }, [atEnd]);

  const say = (next: Partial<PageStatus>): void =>
    setStatus((now) => (isSameStatus(now, next) ? now : { ...now, ...next }));
  const host: PageHost<Item> = {
    read,
    sizeOf,
    change: (action: PageAction<Item>, soft) => {
      const run = (): void => {
        change(action);
        if (action.type === 'page') say({ [action.side]: undefined });
      };
      if (soft) startTransition(run);
      else run();
    },
    status: say,
    following: setFollowing,
  };
  const latest = useRef({ host, shown });
  useLayoutEffect(() => {
    latest.current = { host, shown };
  });

  useLayoutEffect(() => {
    if (!view.current || !list.current || !above.current || !below.current) return undefined;
    const now = pageEngine(
      { view: view.current, list: list.current, above: above.current, below: below.current },
      () => latest.current.host,
      memory,
      latest.current.shown,
    );
    engine.current = now;
    return () => {
      now.end();
      engine.current = null;
    };
  }, [memory]);

  useImperativeHandle(
    control,
    () => ({
      toEnd: () => engine.current?.toEnd(),
      goTo: async (target, options) =>
        (await engine.current?.goTo(target, { ...options, focus: true })) ?? false,
      reload: () => engine.current?.reload(),
    }),
    [],
  );
  const beside = useMemo<RailValue>(
    () => ({
      view,
      list,
      goTo: (target, options) => void engine.current?.goTo(target, { ...options }),
      find: async (id, { signal }) => (await engine.current?.goTo(id, { signal })) ?? false,
      atEnd,
    }),
    [atEnd],
  );

  const edge = (side: Side): ReactElement => (
    <div className="nd-conversation-more nd">
      {status[side] === 'reading' ? <Spinner late label={words.loading} /> : null}
      {status[side] === 'failed' ? (
        <>
          <span role="alert">{words.notLoaded}</span>
          <Button size="small" onClick={() => engine.current?.retry(side)}>
            {words.tryAgain}
          </Button>
        </>
      ) : null}
    </div>
  );
  const { first, jump } = status;
  return (
    <ConversationFrame
      {...{ label, size, width, dock, over, rail, toEndButton, newMessages, view, beside, outerRef }}
      outer={outer}
      box={{ 'aria-busy': first === 'reading' || undefined }}
      viewRef={joinedView}
      listRef={list}
      start={more.older ? edge('older') : start}
      end={more.newer ? edge('newer') : end}
      toEnd={() => engine.current?.toEnd()}
      hasNews={() => atEnd}
      pages={{ above, below, waits: first !== undefined }}
      note={
        first === 'reading' ? (
          <Spinner late label={words.loading} />
        ) : first === 'failed' ? (
          <>
            <span role="alert">{words.notLoaded}</span>
            <Button size="small" onClick={() => engine.current?.retry('first')}>
              {words.tryAgain}
            </Button>
          </>
        ) : jump?.failed ? (
          <>
            <span role="alert">{words.notLoaded}</span>
            <Button size="small" onClick={() => engine.current?.retry('jump')}>
              {words.tryAgain}
            </Button>
          </>
        ) : jump ? (
          <>
            <Spinner />
            <span>{jump.count > 0 ? words.readMessages(jump.count) : words.loading}</span>
            <Button size="small" onClick={() => engine.current?.stop()}>
              {words.stop}
            </Button>
          </>
        ) : null
      }
    >
      {children(shown.items, { older: more.older || shown.tail, newer: more.newer })}
      <Keeper
        shown={shown}
        before={() => engine.current?.before(shown)}
        after={() => engine.current?.after(shown)}
      />
    </ConversationFrame>
  );
}

function isSameStatus(now: PageStatus, next: Partial<PageStatus>): boolean {
  return (['first', 'older', 'newer', 'jump'] as const).every(
    (name) => !(name in next) || now[name] === next[name],
  );
}
