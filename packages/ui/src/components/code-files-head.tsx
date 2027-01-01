/* oxlint-disable jsx-a11y/prefer-tag-over-role -- the counts are a text from CSS, and no picture file */

import { useId, type ReactElement, type ReactNode } from 'react';
import { Button } from './button.tsx';
import { groupOf, type CodeFile, type CodeReverted, type FilePlan } from './code-files-plan.ts';
import type { CodeFilesWords } from './code-files-words.ts';
import { useCountText } from './count-text.ts';
import type { DiffStatus } from './diff-parse.ts';
import { Dot } from './dot.tsx';
import { cutName, EdgeFolder, FileName, FullName } from './file-name.tsx';
import { ArrowRightIcon, ChevronDownIcon, ChevronRightIcon, UndoIcon } from './icons.tsx';
import { oneOf } from './one-of.ts';
import { Tag } from './tag.tsx';
import type { Tone } from './tone.ts';

const tones: Record<DiffStatus, Tone> = {
  changed: 'neutral',
  added: 'success',
  removed: 'danger',
  renamed: 'info',
};

/** The path and the facts of a file. The button that folds it lies below the text, so a person can still select the path. */
export function FileHead({
  plan,
  words,
  small,
  isSheet,
  folded,
  statusTag,
  aside,
}: {
  plan: FilePlan;
  words: CodeFilesWords & { loading: string };
  small: boolean;
  isSheet: boolean;
  /** Nothing if the file cannot fold. */
  folded: boolean | undefined;
  statusTag: boolean | undefined;
  aside: ((file: CodeFile, group?: string) => ReactNode) | undefined;
}): ReactElement {
  const { file, added, removed } = plan;
  const { path, oldPath } = file;
  const status = oneOf<DiffStatus>(
    file.status ?? 'changed',
    ['changed', 'added', 'removed', 'renamed'],
    'changed',
  );
  const moved = oldPath !== undefined && oldPath !== '' && oldPath !== path;
  // They stand directly behind the name, because they are about this file. `aside` is alone at the end.
  const counts = <Counts added={added} removed={removed} words={words} />;
  const more = aside?.(file, ...groupOf(plan));
  const say = {
    changed: words.diffChanged,
    added: words.diffAdded,
    removed: words.diffRemoved,
    renamed: words.diffRenamed,
  }[status];
  const hasStatus = statusTag ?? status !== 'changed';
  return (
    <div className="nd-listing-head nd" data-nd-viewed={(isSheet && file.viewed) || undefined}>
      {folded === undefined ? null : (
        <button type="button" className="nd-listing-fold nd" aria-expanded={!folded} aria-label={path} />
      )}
      {hasStatus && !isSheet ? <Tag tone={tones[status]}>{say}</Tag> : null}
      {isSheet ? (
        <>
          {folded === undefined ? null : folded ? <ChevronRightIcon /> : <ChevronDownIcon />}
          <span className="nd-listing-name nd" title={path} translate="no">
            <NameFirst path={path} oldPath={moved ? oldPath : undefined} />
          </span>
          {hasStatus ? <span className="nd-listing-status nd">{say}</span> : null}
          {counts}
        </>
      ) : small ? (
        <span className="nd-listing-path nd" title={path} translate="no">
          <span className="nd-listing-names nd" dir="ltr">
            {moved ? (
              <>
                <span className="nd-listing-from nd">{oldPath}</span>
                {/* An icon, because `→` is in a font file of its own, and the line would move when it comes. */}
                <span className="nd-listing-to nd">
                  <ArrowRightIcon />
                </span>
              </>
            ) : null}
            <FileName path={path} onEdge />
          </span>
          {counts}
        </span>
      ) : moved ? (
        <span className="nd-listing-path nd" data-full="" dir="ltr" translate="no">
          <span className="nd-listing-from nd">
            <FullName path={oldPath} />
          </span>{' '}
          <span className="nd-listing-to nd">
            <ArrowRightIcon />
          </span>{' '}
          <FullName path={path}>{counts}</FullName>
        </span>
      ) : (
        <OneName path={path} added={added} removed={removed}>
          {counts}
        </OneName>
      )}
      {/* Many files can load at the same time, so this mark stands still. */}
      {file.state === 'loading' ? <Dot tone="work" label={words.loading} /> : null}
      {more ? <span className="nd-listing-aside nd">{more}</span> : null}
    </div>
  );
}

/** The only line of a file that the person took back. */
export function RevertedHead({
  reverted,
  words,
  onUndo,
}: {
  reverted: CodeReverted;
  words: CodeFilesWords & { undo: string };
  onUndo: (reverted: CodeReverted) => void;
}): ReactElement {
  const { path, added, removed } = reverted;
  const id = useId();
  return (
    <div className="nd-listing-head nd" data-nd-viewed="" data-nd-back="">
      <UndoIcon />
      <span className="nd-listing-name nd" title={path} translate="no">
        <NameFirst path={path} oldPath={undefined} />
      </span>
      <span id={id} className="nd-listing-status nd">
        {words.codeFileReverted}
      </span>
      <Counts added={added} removed={removed} words={words} />
      <Button variant="link" size="small" aria-describedby={id} onClick={() => onUndo(reverted)}>
        {words.undo}
      </Button>
    </div>
  );
}

/** The numbers of a `DiffCount` in one element. A page can have the heads of many files. */
export function Counts({
  added,
  removed,
  words,
}: {
  added: number;
  removed: number;
  words: CodeFilesWords;
}): ReactElement | null {
  const text = useCountText();
  const [plus, minus] = [added > 0, removed > 0];
  if (!plus && !minus) return null;
  return (
    <span
      role="img"
      aria-label={[plus && words.diffLinesAdded(added), minus && words.diffLinesRemoved(removed)]
        .filter(Boolean)
        .join(', ')}
      className="nd-listing-sum nd"
      data-nd-plus={plus ? `+${text(added)}` : undefined}
      data-nd-minus={minus ? `−${text(removed)}` : undefined}
    />
  );
}

/**
 * The path and its counts in one line. The attribute has the shortest form that a person can use: the name without its folder,
 * and the counts. CSS takes its width to know if the head needs a second line.
 */
function OneName({
  path,
  added,
  removed,
  children,
}: {
  path: string;
  added: number;
  removed: number;
  children: ReactElement;
}): ReactElement {
  const { folder, start, end } = cutName(path);
  const text = useCountText();
  const shortest = [start + end, added > 0 && `+${text(added)}`, removed > 0 && `−${text(removed)}`];
  return (
    <span
      className="nd-listing-path nd"
      data-nd-name={shortest.filter(Boolean).join(' ')}
      title={path}
      translate="no"
    >
      <span className="nd-listing-names nd" dir="ltr">
        {/* A screen reader and a copy would take the parts as different words. */}
        <span className="nd-hidden nd">{path}</span>
        {folder === '' ? null : <EdgeFolder folder={folder} />}
        <span className="nd-listing-own nd">
          <span className="nd-cut-name-start nd" aria-hidden="true">
            {start}
          </span>
          {end === '' ? null : (
            <span className="nd-cut-name-end nd" aria-hidden="true">
              {end}
            </span>
          )}
          {children}
        </span>
      </span>
    </span>
  );
}

/** The name, and then its folder in quiet letters. Without room, the old name goes away first, then the end of the folder. */
function NameFirst({ path, oldPath }: { path: string; oldPath: string | undefined }): ReactElement {
  const { folder, start, end } = cutName(path);
  return (
    <>
      {oldPath === undefined ? null : (
        <>
          <span className="nd-listing-from nd" dir="ltr">
            {oldPath}
          </span>
          <span className="nd-listing-to nd">
            <ArrowRightIcon />
          </span>
        </>
      )}
      {/* A screen reader and a copy would take the parts as different words. */}
      <span className="nd-hidden nd">{path}</span>
      <span className="nd-listing-own nd" dir="ltr" aria-hidden="true">
        <span className="nd-cut-name-start nd">{start}</span>
        {end === '' ? null : <span className="nd-cut-name-end nd">{end}</span>}
      </span>
      {folder === '' ? null : (
        <span className="nd-listing-folder nd" dir="ltr" aria-hidden="true">
          {folder}
        </span>
      )}
    </>
  );
}
