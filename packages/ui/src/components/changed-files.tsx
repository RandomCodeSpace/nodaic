'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { RowTools, rowAttribute, type ItemAction } from './row-tools.tsx';
import { ChangedBar } from './changed-bar.tsx';
import { useMenu } from './shared-menu.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { stopAttribute, useStops } from './use-stops.ts';
import { withRef } from './with-ref.ts';
import { useWorkWords, type WorkWords } from './work-words.ts';

/** One file, as data. */
export interface ChangedFile {
  /** The name with its folder. It is also the key, so each path is there one time. */
  path: string;
  /** The number of added lines. */
  added: number;
  /** The number of removed lines. */
  removed: number;
  /** What happened to the file, if it is more than a change of lines. The list says it with a word. */
  kind?: 'new' | 'deleted' | 'renamed' | 'binary' | undefined;
}

const kinds = {
  new: 'fileNew',
  deleted: 'fileDeleted',
  renamed: 'fileRenamed',
  binary: 'fileBinary',
} as const satisfies Record<NonNullable<ChangedFile['kind']>, keyof WorkWords>;

export interface ChangedFilesProps<Label extends string = string> extends Omit<
  NativeProps<'ul'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the list for a screen reader. */
  label: Name<Label>;
  files: readonly ChangedFile[];
  /** A press on a file, for example to show its diff. */
  onOpen?: ((path: string) => void) | undefined;
  /** The path of the file that is open now. */
  current?: string | undefined;
  /**
   * What a person can do with a file. It is asked only when somebody wants to do something. All are in the menu of the row:
   * right click, long press, or the key for the menu.
   */
  actions?: ((path: string) => readonly ItemAction[]) | undefined;
  onAction?: ((action: string, path: string) => void) | undefined;
  /** How many files show before a button for the others. */
  most?: number;
}

/** The button for the other files. A path has no space at its start. */
const moreKey = ' more';

const amount = (value: number): number => (value > 0 && value < Infinity ? value : 0);
const linesOf = ({ added, removed }: ChangedFile): number => amount(added) + amount(removed);

/**
 * The files of a change: the name, its folder, and how many lines are new or away, in columns. All bars have the same start.
 * Their length follows the root of the number of lines, so that a small change stays visible beside a large one.
 */
export const ChangedFiles = withRef(function ChangedFiles<Label extends string>(
  {
    label,
    files,
    onOpen,
    current,
    actions,
    onAction,
    most = 100,
    className,
    onFocus,
    onKeyDown,
    ...rest
  }: ChangedFilesProps<Label>,
  ref: ForwardedRef<HTMLUListElement>,
): ReactElement {
  const words = useWorkWords();
  const own = useRef<HTMLUListElement>(null);
  const joined = useJoinedRef(own, ref);
  const menu = useMenu();
  const [all, setAll] = useState(false);
  // A button for a few files more helps nobody.
  const cut = !all && files.length > most * 1.1;
  const shown = cut ? files.filter(({ path }, at) => at < most || path === current) : files;
  const largest = files.reduce((max, file) => Math.max(max, linesOf(file)), 1);
  const { stop, keys } = useStops(
    own,
    [...(onOpen ? shown.map(({ path }) => path) : []), ...(cut ? [moreKey] : [])],
    current,
  );
  const stops = (key: string): object => ({ [stopAttribute]: key, tabIndex: key === stop ? 0 : -1 });
  return (
    <>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys go between the buttons in it */}
      <ul
        {...rest}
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
        className={cx('nd-changed', className)}
      >
        {shown.map((file) => {
          const { path, kind } = file;
          const word = kind && Object.hasOwn(kinds, kind) ? words[kinds[kind]] : undefined;
          const [added, removed] = [amount(file.added), amount(file.removed)];
          const at = path.lastIndexOf('/') + 1;
          // The spaces are for a screen reader: without them, it reads two parts as one word.
          const content = (
            <>
              <span className="nd-changed-name nd">
                {path.slice(at)}
                {at > 0 ? <span className="nd-changed-folder nd"> {path.slice(0, at)}</span> : null}
              </span>{' '}
              {word === undefined ? null : (
                <span className="nd-changed-kind nd" data-kind={kind}>
                  {word}
                </span>
              )}{' '}
              <span className="nd-changed-count nd" dir="ltr" data-side="added">
                {added > 0 ? `+${countText(added, words.locale)}` : ''}
              </span>{' '}
              <span className="nd-changed-count nd" dir="ltr" data-side="removed">
                {removed > 0 ? `−${countText(removed, words.locale)}` : ''}
              </span>
              <ChangedBar added={added} removed={removed} largest={largest} />
            </>
          );
          return (
            <li
              key={path}
              className="nd-changed-item nd"
              {...(actions && { [rowAttribute]: path, ...menu.area(path) })}
            >
              {onOpen ? (
                <button
                  type="button"
                  className="nd-changed-row nd"
                  title={path}
                  aria-current={path === current || undefined}
                  {...stops(path)}
                  onClick={() => onOpen(path)}
                >
                  {content}
                </button>
              ) : (
                <div className="nd-changed-row nd" title={path}>
                  {content}
                </div>
              )}
            </li>
          );
        })}
        {cut ? (
          <li className="nd-part nd">
            <button
              type="button"
              className="nd-changed-more nd"
              {...stops(moreKey)}
              onClick={() => setAll(true)}
            >
              {words.showMore(files.length - shown.length)}
            </button>
          </li>
        ) : null}
      </ul>
      {actions ? (
        <RowTools
          list={own}
          menu={menu}
          actionsOf={actions}
          size="tiny"
          onAction={(value, path) => onAction?.(value, path)}
        />
      ) : null}
    </>
  );
});
