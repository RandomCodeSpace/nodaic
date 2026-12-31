'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import {
  foldByKey,
  OpenCard,
  useOpened,
  useShowOpened,
  type NeverOpens,
  type OpensInPlace,
} from './open-card.tsx';
import { stopAttribute, useStops } from './use-stops.ts';
import { withRef } from './with-ref.ts';
import { useWorkWords, type WorkWords } from './work-words.ts';

/** `waiting` cannot start now. Say in `detail` what it waits for, or why a task is `failed`. */
export type TaskState = 'done' | 'running' | 'failed' | 'waiting' | 'open';

const names = {
  done: 'taskDone',
  running: 'taskRunning',
  failed: 'taskFailed',
  waiting: 'taskWaiting',
  open: 'taskOpen',
} as const satisfies Record<TaskState, keyof WorkWords>;

/** One task, as data. */
export interface TaskItem {
  id: string;
  title: string;
  state: TaskState;
  /** A quiet line below the title, for example "Waits for: Install the tools". */
  detail?: string | undefined;
  /** At the end of the line, for example the time when it was done. */
  end?: string | undefined;
}

/** A state that does not exist, from JavaScript, is a task that did not start. */
const stateOf = ({ state }: TaskItem): TaskState => (Object.hasOwn(names, state) ? state : 'open');

export type TaskListProps<Label extends string = string> = TaskListBase<Label> & TaskOrder & TaskPress;

type TaskOrder =
  | (Openable & {
      /** `work` puts the tasks that are done into one line, and then the ones that run. `open` shows the ones that are done. */
      order?: 'work' | undefined;
    })
  | {
      /** Each task keeps its place in `tasks`, also one that is done, for example below the message that made them. */
      order: 'given';
      open?: undefined;
      defaultOpen?: undefined;
      onOpenChange?: undefined;
    };

type TaskPress =
  | (NeverOpens & {
      /** A press on a task, for example to open its details beside it. The second value is the row that got the press. */
      onOpen: (id: string, row: HTMLElement) => void;
      /** The press opens a window or a menu. A screen reader says it before the press. */
      opens?: 'dialog' | 'menu' | undefined;
    })
  /** A press opens the task in its place. */
  | ((NeverOpens | OpensInPlace) & { onOpen?: undefined; opens?: undefined });

interface TaskListBase<Label extends string> extends Omit<
  NativeProps<'ul'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the list for a screen reader. */
  label: Name<Label>;
  /** In the order of the work. */
  tasks: readonly TaskItem[];
  /** How many tasks show before a button for the others. The tasks that are in one line are counted alone. */
  most?: number;
}

/** The first line, which opens the tasks that are done, and the last one. An id of the application has no space at its start. */
const doneKey = ' done';
const moreKey = ' more';

/** A list of tasks: what is done as one line, what runs now, and what comes. Nothing in it moves. */
export const TaskList = withRef(function TaskList<Label extends string>(
  {
    label,
    tasks,
    order = 'work',
    onOpen,
    opens,
    contentOf,
    multiple,
    opened,
    defaultOpened,
    onOpenedChange,
    open,
    defaultOpen = false,
    onOpenChange,
    most = 100,
    className,
    onFocus,
    onKeyDown,
    ...attributes
  }: TaskListProps<Label>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const words = useWorkWords();
  const [own, setOwn] = useState(defaultOpen);
  const shown = open ?? own;
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const joined = useJoinedRef(list, ref);
  const isGiven = order === 'given';
  const done = isGiven ? [] : tasks.filter((task) => stateOf(task) === 'done');
  const rest = isGiven
    ? tasks
    : [
        ...tasks.filter((task) => stateOf(task) === 'running'),
        ...tasks.filter((task) => !['done', 'running'].includes(stateOf(task))),
      ];
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- they are together in the properties
  const inPlace = { contentOf, multiple, opened, defaultOpened, onOpenedChange } as OpensInPlace | NeverOpens;
  const { ids, toggle } = useOpened(inPlace);
  // A button for a few tasks more helps nobody. A task that is open shows in each case.
  const cut = (some: readonly TaskItem[]): readonly TaskItem[] =>
    all || some.length <= most * 1.1 ? some : some.filter(({ id }, at) => at < most || ids.has(id));
  const [first, others] = [shown ? cut(done) : done.filter(({ id }) => ids.has(id)), cut(rest)];
  useShowOpened(ids, (id) =>
    list.current?.querySelector<HTMLElement>(`:scope > li > [${stopAttribute}="${CSS.escape(id)}"]`),
  );
  const presses = onOpen !== undefined || contentOf !== undefined;
  const hidden = (shown ? done.length - first.length : 0) + rest.length - others.length;
  const { stop, keys } = useStops(list, [
    ...(done.length > 0 ? [doneKey] : []),
    ...(presses ? [...first, ...others].map(({ id }) => id) : []),
    ...(hidden > 0 ? [moreKey] : []),
  ]);
  const stops = (key: string): object => ({ [stopAttribute]: key, tabIndex: key === stop ? 0 : -1 });
  const row = (task: TaskItem): ReactElement => {
    const state = stateOf(task);
    // The spaces are for a screen reader: without them, it reads two parts as one word.
    const content = (
      <>
        <Mark state={state} label={words[names[state]]} />{' '}
        <span className="nd-task-title nd">{task.title}</span>{' '}
        {task.end ? <span className="nd-task-end nd">{task.end}</span> : null}{' '}
        {task.detail ? <span className="nd-task-detail nd">{task.detail}</span> : null}
      </>
    );
    const isOpen = ids.has(task.id);
    return (
      <li key={task.id} className={isOpen ? 'nd-task-card nd' : 'nd-part nd'}>
        {presses ? (
          <button
            type="button"
            className="nd-task nd"
            data-state={state}
            aria-haspopup={opens}
            aria-expanded={contentOf && isOpen}
            {...stops(task.id)}
            onClick={({ currentTarget }) => {
              if (onOpen) onOpen(task.id, currentTarget);
              else toggle(task.id);
            }}
            onKeyDown={contentOf && ((event) => foldByKey(event, isOpen, () => toggle(task.id)))}
          >
            {content}
          </button>
        ) : (
          <div className="nd-task nd" data-state={state}>
            {content}
          </div>
        )}
        {isOpen ? <OpenCard onClose={() => toggle(task.id)}>{contentOf?.(task.id)}</OpenCard> : null}
      </li>
    );
  };
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys go between the buttons in it
    <ul
      {...attributes}
      ref={joined}
      onFocus={(event) => {
        onFocus?.(event);
        keys.onFocus(event);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!event.defaultPrevented) keys.onKeyDown(event);
      }}
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
      role="list"
      aria-label={label}
      className={cx('nd-tasks', className)}
      data-opens={presses ? '' : undefined}
    >
      {done.length > 0 ? (
        <li className="nd-part nd">
          <button
            type="button"
            className="nd-task nd"
            data-state="done"
            aria-expanded={shown}
            {...stops(doneKey)}
            onClick={() => {
              setOwn(!shown);
              onOpenChange?.(!shown);
            }}
          >
            <Mark state="done" />
            <span className="nd-task-title nd-task-fold nd">
              {words.tasksDone(done.length)}
              {shown ? <ChevronDownIcon /> : <ChevronRightIcon />}
            </span>
          </button>
        </li>
      ) : null}
      {first.map(row)}
      {others.map(row)}
      {hidden > 0 ? (
        <li className="nd-part nd">
          <button type="button" className="nd-task-more nd" {...stops(moreKey)} onClick={() => setAll(true)}>
            {words.showMore(hidden)}
          </button>
        </li>
      ) : null}
    </ul>
  );
});

/** The one element that shows the state. A check and a cross are icons, and the others are drawn by the CSS. */
function Mark({ state, label }: { state: TaskState; label?: string }): ReactElement {
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return state === 'done' || state === 'failed' ? (
    <span
      {...named}
      className="nd-task-check nd-icon nd"
      data-state={state}
      data-icon={(state === 'done' ? CheckIcon : CloseIcon).glyph}
    />
  ) : (
    <span {...named} className="nd-task-mark nd" data-state={state} />
  );
}
