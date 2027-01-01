import { Fragment, type ReactElement } from 'react';
import { SoftBreak } from './soft-break.tsx';

export interface FileNameProps {
  /** The name, with or without its folder. */
  path: string;
}

/** The end of a name that always stays: the ending, for example `.test.tsx`, and three letters before it. */
function endOf(name: string): number {
  const ending = /(?:\.[^.\s]{1,8}){1,2}$/.exec(name)?.[0].length ?? 0;
  return Math.max(8, ending + 3);
}

/** Hebrew, Arabic and the other letters from right to left. The two parts of such a name would change their places. */
export const leftward = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
let letters: Intl.Segmenter | undefined;

/** The last edge between two letters at or before this place. One emoji can be many signs. */
export function edgeBefore(name: string, place: number): number {
  // Without this function, the name stays in one piece.
  if (typeof Intl.Segmenter !== 'function') return name.length;
  letters ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let edge = 0;
  for (const { index } of letters.segment(name)) {
    if (index > place) break;
    edge = index;
  }
  return edge;
}

/** The folder, the start of the name and its end. Without room, they go away in this order, and the end stays. */
export function cutName(path: string): { folder: string; start: string; end: string } {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'), -1) + 1;
  const name = path.slice(at);
  const keep = endOf(name);
  // A name that is not long needs no cut in the middle.
  let cut = name.length > keep + 6 ? name.length - keep : name.length;
  if (leftward.test(name)) cut = name.length;
  else if (cut < name.length && /[^ -~]/.test(name)) cut = edgeBefore(name, cut);
  return { folder: path.slice(0, at), start: name.slice(0, cut), end: name.slice(cut) };
}

/** The complete name. It breaks after a "/" if there is not enough room. `children` stay beside a name that is not long. */
export function FullName({ path, children }: FileNameProps & { children?: ReactElement }): ReactElement {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'), -1) + 1;
  return (
    <>
      <span className="nd-full-name-folder nd">
        {path
          .slice(0, at)
          .split(/(?<=[/\\])/)
          .map((piece, index) => (
            // The pieces of one path never change their order.
            // oxlint-disable-next-line react/no-array-index-key
            <Fragment key={index}>
              {piece}
              <SoftBreak />
            </Fragment>
          ))}
      </span>
      {children ? (
        <span className="nd-full-name-end nd" data-short={path.length - at <= 24 ? '' : undefined}>
          {path.slice(at)} {children}
        </span>
      ) : (
        path.slice(at)
      )}
    </>
  );
}

/** The folder of a name. Without room, its "…" stands exactly on the edge, and not beside it by a part of a letter. */
export function EdgeFolder({ folder }: { folder: string }): ReactElement {
  return (
    <span className="nd-cut-name-folder nd" data-edge="" aria-hidden="true">
      <span className="nd-cut-name-text nd">{folder}</span>
      <span className="nd-cut-name-mark nd" data-text={folder} />
    </span>
  );
}

/** The name of a file in one line of a component. Without room, its folder goes away, and then the middle of the name. */
export function FileName({
  path,
  inOne = false,
  onEdge = false,
}: FileNameProps & {
  /** The start of the name is the edge of a part, so a folder that is cut starts exactly there. */
  onEdge?: boolean;
  /** Puts the name in an element of its own, so that the folder can go to a different line. */
  inOne?: boolean;
}): ReactElement {
  const { folder, start, end } = cutName(path);
  const name = (
    <>
      <span className="nd-cut-name-start nd">{start}</span>
      {end === '' ? null : <span className="nd-cut-name-end nd">{end}</span>}
    </>
  );
  if (folder === '' && end === '') return <span className="nd-cut-name-only nd">{path}</span>;
  return (
    <>
      {/* A screen reader and a copy would take the parts as different words. */}
      <span className="nd-hidden nd">{path}</span>
      <span className="nd-cut-name nd" data-long={path.length > 12 ? '' : undefined} aria-hidden="true">
        {folder === '' ? null : onEdge ? (
          <EdgeFolder folder={folder} />
        ) : (
          <span className="nd-cut-name-folder nd">{folder}</span>
        )}
        {inOne ? (
          <span className="nd-cut-name-own nd" data-nd-end={end}>
            {name}
          </span>
        ) : (
          name
        )}
      </span>
    </>
  );
}
