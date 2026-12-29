import { Fragment, type ReactElement } from 'react';

export interface FileNameProps {
  /** The name, with or without its folder. */
  path: string;
}

/** The end of a name that always stays: the ending, for example `.test.tsx`, and three letters before it. */
function endOf(name: string): number {
  const ending = /(?:\.[^.\s]{1,8}){1,2}$/.exec(name)?.[0].length ?? 0;
  return Math.max(8, ending + 3);
}

/** The folder, the start of the name and its end. Without room, they go away in this order, and the end stays. */
export function cutName(path: string): { folder: string; start: string; end: string } {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'), -1) + 1;
  const name = path.slice(at);
  const keep = endOf(name);
  // A name that is not long needs no cut in the middle.
  const cut = name.length > keep + 6 ? name.length - keep : name.length;
  return { folder: path.slice(0, at), start: name.slice(0, cut), end: name.slice(cut) };
}

/** The complete name. It breaks after a "/" if there is not enough room. */
export function FullName({ path }: FileNameProps): ReactElement {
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
              <wbr className="nd-part nd" />
            </Fragment>
          ))}
      </span>
      {path.slice(at)}
    </>
  );
}

/** The name of a file in one line of a component. Without room, its folder goes away, and then the middle of the name. */
export function FileName({ path }: FileNameProps): ReactElement {
  const { folder, start, end } = cutName(path);
  if (folder === '' && end === '') return <span className="nd-cut-name-only nd">{path}</span>;
  return (
    <>
      {/* A screen reader and a copy would take the parts as different words. */}
      <span className="nd-hidden nd">{path}</span>
      <span className="nd-cut-name nd" data-long={path.length > 12 ? '' : undefined} aria-hidden="true">
        {folder === '' ? null : <span className="nd-cut-name-folder nd">{folder}</span>}
        <span className="nd-cut-name-start nd">{start}</span>
        {end === '' ? null : <span className="nd-cut-name-end nd">{end}</span>}
      </span>
    </>
  );
}
