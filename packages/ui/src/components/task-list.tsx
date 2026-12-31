'use client';

import { useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name, Openable } from './closed-types.ts';
import { cx } from './cx.ts';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWorkWords, type WorkWords } from './work-words.ts';

/** `waiting` cannot start now. Say in `detail` what it waits for. */
export type TaskState = 'done' | 'running' | 'waiting' | 'open';

const names = {
  done: 'taskDone',
  running: 'taskRunning',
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

export type TaskListProps<Label extends string = string> = TaskListBase<Label> & Openable;

interface TaskListBase<Label extends string> extends Omit<
  NativeProps<'ul'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the list for a screen reader. */
  label: Name<Label>;
  /**
   * In the order of the work. The list puts the tasks that are done into one line, and then the ones that run. `open` shows
   * the ones that are done.
   */
  tasks: readonly TaskItem[];
  /** A press on a task, for example to open its details beside it. The second value is the row that got the press. */
  onOpen?: ((id: string, row: HTMLElement) => void) | undefined;
}

/** A list of tasks: what is done as one line, what runs now, and what comes. Nothing in it moves. */
export const TaskList = withRef(function TaskList<Label extends string>(
  { label, tasks, onOpen, open, defaultOpen = false, onOpenChange, className, ...rest }: TaskListProps<Label>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const words = useWorkWords();
  const [own, setOwn] = useState(defaultOpen);
  const shown = open ?? own;
  const done = tasks.filter((task) => stateOf(task) === 'done');
  const now = tasks.filter((task) => stateOf(task) === 'running');
  const later = tasks.filter((task) => !['done', 'running'].includes(stateOf(task)));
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
    return (
      <li key={task.id} className="nd-part nd">
        {onOpen ? (
          <button
            type="button"
            className="nd-task nd"
            data-state={state}
            aria-haspopup="dialog"
            onClick={({ currentTarget }) => onOpen(task.id, currentTarget)}
          >
            {content}
          </button>
        ) : (
          <div className="nd-task nd" data-state={state}>
            {content}
          </div>
        )}
      </li>
    );
  };
  return (
    <ul
      {...rest}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
      role="list"
      aria-label={label}
      className={cx('nd-tasks', className)}
      data-opens={onOpen ? '' : undefined}
    >
      {done.length > 0 ? (
        <li className="nd-part nd">
          <button
            type="button"
            className="nd-task nd"
            data-state="done"
            aria-expanded={shown}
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
      {shown ? done.map(row) : null}
      {now.map(row)}
      {later.map(row)}
    </ul>
  );
});

/** The one element that shows the state. A check is an icon, and the others are drawn by the CSS. */
function Mark({ state, label }: { state: TaskState; label?: string }): ReactElement {
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return state === 'done' ? (
    <span {...named} className="nd-task-check nd-icon nd" data-icon={CheckIcon.glyph} />
  ) : (
    <span {...named} className="nd-task-mark nd" data-state={state} />
  );
}
