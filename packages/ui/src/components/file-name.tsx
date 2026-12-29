import type { ReactElement } from 'react';

export interface FileNameProps {
  /** The name, with or without its folder. */
  path: string;
}

/** The end of a name that always stays: the ending, and some letters before it. */
function endOf(name: string): number {
  const dot = name.lastIndexOf('.');
  const ending = dot > 0 ? name.length - dot : 0;
  return Math.min(16, Math.max(8, ending + 4));
}

/** The name of a file. If there is no room, its folder goes away first, and then the middle of the name. */
export function FileName({ path }: FileNameProps): ReactElement {
  const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'), -1) + 1;
  const name = path.slice(at);
  const keep = endOf(name);
  // A name that is not long needs no cut in the middle.
  const cut = name.length > keep + 6 ? name.length - keep : name.length;
  if (at === 0 && cut === name.length) return <span className="nd-cut-name-only">{name}</span>;
  return (
    <>
      {/* A screen reader would say the parts as different words. */}
      <span className="nd-hidden nd-cut-name-full">{path}</span>
      <span className="nd-cut-name" aria-hidden="true">
        {at > 0 ? <span className="nd-cut-name-folder">{path.slice(0, at)}</span> : null}
        <span className="nd-cut-name-start">{name.slice(0, cut)}</span>
        {cut < name.length ? <span className="nd-cut-name-end">{name.slice(cut)}</span> : null}
      </span>
    </>
  );
}
