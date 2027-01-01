'use client';

import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
} from 'react';
import { announce } from './announce.ts';
import { ChangedBar } from './changed-bar.tsx';
import {
  folderOf,
  planChangedFiles,
  type ChangedFile,
  type ChangedGroup,
  type ChangedPiece,
} from './changed-files-plan.ts';
import type { Name } from './closed-types.ts';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import { isRtl } from './direction.ts';
import { CheckIcon, ChevronDownIcon, ChevronRightIcon, MessageIcon } from './icons.tsx';
import { SearchInput } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { RowTools, rowAttribute, type ItemAction } from './row-tools.tsx';
import { useMenu, type MenuLink } from './shared-menu.tsx';
import { useNearView } from './use-near-view.ts';
import { useRowFocus } from './use-row-focus.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { useWorkWords, type WorkWords } from './work-words.ts';

export type { ChangedFile, ChangedGroup } from './changed-files-plan.ts';

const kinds = {
  new: 'fileNew',
  deleted: 'fileDeleted',
  renamed: 'fileRenamed',
  binary: 'fileBinary',
} as const satisfies Record<NonNullable<ChangedFile['kind']>, keyof WorkWords>;

interface ChangedFilesBase<Label extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'role'
> {
  /** The name of the list for a screen reader. */
  label: Name<Label>;
  /** Each folder has a line, and its files are together below it. Then they have no bars. */
  folders?: boolean | undefined;
  /** Shows a field above the files, which keeps only the paths with the typed letters. This text is its name. */
  filterLabel?: string | undefined;
  /** A press on a file, for example to show its diff. `group` is the `id` of its group. */
  onOpen?: ((path: string, group: string | undefined) => void) | undefined;
  /** The path of the file that is open now. */
  current?: string | undefined;
  /**
   * What a person can do with a file. It is asked only when somebody wants to do something. All are in the menu of the row:
   * right click, long press, or the key for the menu.
   */
  actions?: ((path: string, group: string | undefined) => readonly ItemAction[]) | undefined;
  onAction?: ((action: string, path: string, group: string | undefined) => void) | undefined;
}

export type ChangedFilesProps<Label extends string = string> = ChangedFilesBase<Label> &
  (
    | { files: readonly ChangedFile[]; groups?: undefined; currentGroup?: undefined }
    | {
        files?: undefined;
        /** Files with titles that fold, for example the ones that are committed and the others. */
        groups: readonly ChangedGroup[];
        /** The group of the `current` file. You need it only if a path can be in two groups. */
        currentGroup?: string | undefined;
      }
  );

const amount = (value: number): number => (value > 0 && value < Infinity ? value : 0);
const linesOf = ({ added, removed }: ChangedFile): number => amount(added) + amount(removed);

/** A list with fewer lines has all of them in the page, and needs no engine. */
const few = 40;

/** The heights of the CSS, in pixels for a letter of 16. */
function heightOf(piece: ChangedPiece, finger: boolean): number {
  if (piece.kind === 'folder') return 26;
  return (finger ? 44 : 28) + (piece.kind === 'group' && !piece.first ? 8 : 0);
}
const keyOf = ({ key }: ChangedPiece): string => key;

const rowOf = (element: Element): string | undefined =>
  element.closest('.nd-changed-item')?.querySelector<HTMLElement>('[data-key]')?.dataset['key'];

/**
 * The files of a change: the name, its folder, and how many lines are new or away, in columns. It draws only what is near the
 * view, so it can have thousands of files. In a place with a height, it scrolls itself. All bars have the same start.
 * Their length follows the root of the number of lines, so that a small change stays visible beside a large one.
 */
export const ChangedFiles = withRef(function ChangedFiles<Label extends string>(
  {
    label,
    files,
    groups,
    folders = false,
    filterLabel,
    onOpen,
    current,
    currentGroup,
    actions,
    onAction,
    className,
    ...rest
  }: ChangedFilesProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const words = useWorkWords();
  const id = useId();
  const menu = useMenu();
  const hasStarted = useStarted();
  const [text, setText] = useState('');
  const [folds, setFolds] = useState<ReadonlySet<string>>(new Set());
  const letters = filterLabel === undefined ? '' : text;
  const pieces = useMemo(
    () => planChangedFiles({ files, groups, folders, filter: letters, folds }),
    [files, groups, folders, letters, folds],
  );
  const near = useNearView<ChangedPiece, HTMLDivElement, HTMLUListElement>({
    items: pieces,
    keyOf,
    guess: (piece) => heightOf(piece, hasStarted && matchMedia('(pointer: coarse)').matches),
    whole: pieces.length <= few,
  });
  const inPage = pieces.slice(near.range.first, near.range.end);
  const all = useMemo(() => files ?? (groups ?? []).flatMap((group) => group.files), [files, groups]);
  const largest = useMemo(() => all.reduce((max, file) => Math.max(max, linesOf(file)), 1), [all]);
  const hasMarks = useMemo(() => all.some(({ viewed, comments = 0 }) => viewed || comments > 0), [all]);

  // One row is the stop of the Tab key: the last one with the focus, or the current one, or the first one in the page.
  const opens = onOpen !== undefined;
  const isStop = ({ kind }: ChangedPiece): boolean => kind === 'group' || (opens && kind === 'file');
  const isCurrent = (piece: ChangedPiece): boolean =>
    piece.kind === 'file' &&
    piece.file.path === current &&
    (currentGroup === undefined || currentGroup === piece.group);
  const [focused, setFocused] = useState<string>();
  const stops = inPage.filter(isStop);
  const stop = (stops.find(({ key }) => key === focused) ?? stops.find(isCurrent) ?? stops[0])?.key;

  const controlOf = (key: string): HTMLElement | null =>
    near.body.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) ?? null;
  const focus = (key: string | undefined): void => {
    if (key === undefined) return;
    if (!controlOf(key)) near.control.goTo(key);
    const own = controlOf(key);
    own?.focus({ preventScroll: true });
    own?.scrollIntoView({ block: 'nearest' });
  };
  const keys = useMemo(
    () => pieces.filter(({ kind }) => kind === 'group' || (opens && kind === 'file')).map(keyOf),
    [pieces, opens],
  );
  useRowFocus(near.body, keys, rowOf, focus);

  // A new filter starts at the first hit.
  const { view } = near;
  const filtered = useRef(letters);
  const found = useRef(0);
  useEffect(() => {
    found.current = pieces.filter(({ kind }) => kind === 'file').length;
  }, [pieces]);
  useEffect(() => {
    // At the start it is at the top, and a look at it would cost a layout of the page.
    if (filtered.current === letters) return undefined;
    filtered.current = letters;
    const box = view.current;
    if (box) box.scrollTop = 0;
    if (letters === '') return undefined;
    // A screen reader hears the result when the person rests, and not after each letter.
    const timer = setTimeout(() => {
      if (box) announce(box, found.current === 0 ? words.noMatch : words.filesFound(found.current));
    }, 600);
    return () => clearTimeout(timer);
  }, [letters, view, words]);

  const fold = (group: string): void => {
    const next = new Set(folds);
    if (!next.delete(group)) next.add(group);
    setFolds(next);
  };
  const pieceAt = (key: string | undefined): ChangedPiece | undefined =>
    key === undefined ? undefined : pieces.find((piece) => piece.key === key);
  const press = ({ target }: MouseEvent): void => {
    const piece = pieceAt(
      target instanceof Element ? target.closest<HTMLElement>('[data-key]')?.dataset['key'] : undefined,
    );
    if (piece?.kind === 'group') fold(piece.group.id);
    else if (piece?.kind === 'file') onOpen?.(piece.file.path, piece.group);
  };
  const keyDown = (event: KeyboardEvent): void => {
    const { key, target, currentTarget } = event;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const piece = pieceAt(target instanceof HTMLElement ? target.dataset['key'] : undefined);
    if (!piece) return;
    const at = keys.indexOf(piece.key);
    const [open, close] = isRtl(currentTarget) ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    if (key === 'ArrowDown') focus(keys[at + 1]);
    else if (key === 'ArrowUp') focus(keys[at - 1]);
    else if (key === 'Home') focus(keys[0]);
    else if (key === 'End') focus(keys.at(-1));
    else if (piece.kind === 'group' && key === (piece.open ? close : open)) fold(piece.group.id);
    else if (piece.kind === 'file' && key === close && piece.group !== undefined)
      focus(pieces.find((one) => one.kind === 'group' && one.group.id === piece.group)?.key);
    else return;
    event.preventDefault();
  };

  return (
    <div {...rest} ref={ref} className={cx('nd-changed', className)}>
      {filterLabel === undefined ? null : (
        <SearchInput
          label={filterLabel}
          placeholder={filterLabel}
          value={text}
          aria-controls={id}
          autoComplete="off"
          spellCheck={false}
          className="nd-changed-filter nd"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === 'Escape' && text !== '') setText('');
            else if (event.key === 'ArrowDown') focus(keys[0]);
            else return;
            event.preventDefault();
          }}
        />
      )}
      {/* The engine gives it the focus if the line with the focus goes away. Without this, Firefox makes it a tab stop. */}
      <div ref={near.view} tabIndex={-1} className="nd-changed-view nd">
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- one listener for the buttons in it */}
        <ul
          id={id}
          ref={near.body}
          // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
          role="list"
          aria-label={label}
          className="nd-changed-list nd"
          data-marks={hasMarks || groups || folders ? '' : undefined}
          onClick={press}
          onKeyDown={keyDown}
          onFocus={({ target }) => {
            const key = target instanceof HTMLElement ? target.dataset['key'] : undefined;
            if (key !== undefined) setFocused(key);
          }}
        >
          {inPage.map((piece) =>
            piece.kind === 'group' ? (
              <GroupLine key={piece.key} piece={piece} stop={piece.key === stop} />
            ) : piece.kind === 'folder' ? (
              <li key={piece.key} className="nd-changed-line nd" title={piece.name}>
                {piece.name}
              </li>
            ) : (
              <FileLine
                key={piece.key}
                id={piece.key}
                file={piece.file}
                inFolder={folders}
                largest={folders ? undefined : largest}
                opens={opens}
                current={isCurrent(piece)}
                stop={piece.key === stop}
                menu={actions && menu}
              />
            ),
          )}
        </ul>
        {letters !== '' && pieces.length === 0 ? (
          <div className="nd-changed-none nd">{words.noMatch}</div>
        ) : null}
      </div>
      {actions ? (
        <RowTools
          list={near.body}
          menu={menu}
          actionsOf={(key) => {
            const piece = pieceAt(key);
            return piece?.kind === 'file' ? actions(piece.file.path, piece.group) : [];
          }}
          size="tiny"
          onAction={(value, key) => {
            const piece = pieceAt(key);
            if (piece?.kind === 'file') onAction?.(value, piece.file.path, piece.group);
          }}
        />
      ) : null}
    </div>
  );
});

function GroupLine({
  piece: { key, group, count, open, first },
  stop,
}: {
  piece: Extract<ChangedPiece, { kind: 'group' }>;
  stop: boolean;
}): ReactElement {
  const { locale } = useWorkWords();
  return (
    <li className="nd-changed-group nd" data-first={first ? '' : undefined}>
      <button
        type="button"
        className="nd-changed-title nd"
        data-key={key}
        aria-expanded={open}
        tabIndex={stop ? 0 : -1}
      >
        {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
        {group.title} <span className="nd-changed-total nd">{countText(count, locale)}</span>
      </button>
    </li>
  );
}

interface FileLineProps {
  id: string;
  file: ChangedFile;
  /** The line of the folder says where it is. */
  inFolder: boolean;
  /** The most lines of one file. Without it, there is no bar. */
  largest: number | undefined;
  opens: boolean;
  current: boolean;
  stop: boolean;
  menu: MenuLink | undefined;
}

const FileLine = memo(function FileLine({
  id,
  file,
  inFolder,
  largest,
  opens,
  current,
  stop,
  menu,
}: FileLineProps): ReactElement {
  const words = useWorkWords();
  const { path, kind, viewed } = file;
  const comments = amount(file.comments ?? 0);
  const marks = [comments > 0 && words.fileComments(comments), viewed && words.fileViewed].filter(Boolean);
  const word = kind && Object.hasOwn(kinds, kind) ? words[kinds[kind]] : undefined;
  const [added, removed] = [amount(file.added), amount(file.removed)];
  const folder = folderOf(path);
  // The spaces are for a screen reader: without them, it reads two parts as one word.
  const content = (
    <>
      <span className="nd-changed-name nd">
        {path.slice(folder.length)}
        {folder === '' || inFolder ? null : <span className="nd-changed-folder nd"> {folder}</span>}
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
      {largest === undefined ? null : <ChangedBar added={added} removed={removed} largest={largest} />}
      {marks.length > 0 ? (
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a letter of the font of the icons
          role="img"
          aria-label={marks.join(', ')}
          className="nd-changed-mark nd-icon nd"
          data-icon={(comments > 0 ? MessageIcon : CheckIcon).glyph}
          data-comments={comments > 0 ? '' : undefined}
        />
      ) : null}
    </>
  );
  const looks = {
    className: 'nd-changed-row nd',
    title: path,
    'data-viewed': viewed ? '' : undefined,
    'data-bar': largest === undefined ? undefined : '',
  };
  return (
    <li className="nd-changed-item nd" {...(menu && { [rowAttribute]: id, ...menu.area(id) })}>
      {opens ? (
        <button
          {...looks}
          type="button"
          data-key={id}
          aria-current={current || undefined}
          tabIndex={stop ? 0 : -1}
        >
          {content}
        </button>
      ) : (
        <div {...looks}>{content}</div>
      )}
    </li>
  );
});
