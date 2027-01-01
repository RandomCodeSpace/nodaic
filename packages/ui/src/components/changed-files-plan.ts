// What a list of changed files draws, in its order: titles of groups, lines for folders, and files.

/** One file, as data. */
export interface ChangedFile {
  /** The name with its folder. It is also the key, so each path is there one time in a group. */
  path: string;
  /** The number of added lines. */
  added: number;
  /** The number of removed lines. */
  removed: number;
  /** What happened to the file, if it is more than a change of lines. The list says it with a word. */
  kind?: 'new' | 'deleted' | 'renamed' | 'binary' | undefined;
  /** The person looked at it. It has a tick, and its name is quiet. */
  viewed?: boolean | undefined;
  /** The number of comments in it. With one or more, a sign for comments stands before the name, in the place of the tick. */
  comments?: number | undefined;
}

/** Some files with a title that folds them, for example "Not committed". */
export interface ChangedGroup {
  id: string;
  title: string;
  files: readonly ChangedFile[];
  /** Is it open before the person said something else? Without a value, it is. */
  open?: boolean | undefined;
}

export type ChangedPiece =
  | { key: string; kind: 'group'; group: ChangedGroup; count: number; open: boolean; first: boolean }
  | { key: string; kind: 'folder'; name: string }
  | { key: string; kind: 'file'; file: ChangedFile; group: string | undefined };

/** The place of a file in the list. The same path can be in two groups. No path starts with a space. */
export const fileKey = (path: string, group: string | undefined): string =>
  group === undefined ? path : ` ${group} ${path}`;
const groupKey = (id: string): string => `  ${id}`;

/** A path without its last part, and with the "/" at its end. In the first folder, it is empty. */
export const folderOf = (path: string): string => path.slice(0, path.lastIndexOf('/') + 1);

/** The files of a folder are together, also if other files are between them in the data. */
function byFolder(files: readonly ChangedFile[]): ReadonlyMap<string, readonly ChangedFile[]> {
  // Files without a folder come first. After a folder, they would look like files of it.
  const folders = new Map<string, ChangedFile[]>([['', []]]);
  for (const file of files) {
    const folder = folderOf(file.path);
    const own = folders.get(folder);
    if (own) own.push(file);
    else folders.set(folder, [file]);
  }
  return folders;
}

export interface ChangedPlanOptions {
  files: readonly ChangedFile[] | undefined;
  groups: readonly ChangedGroup[] | undefined;
  /** Each folder has a line. */
  folders: boolean;
  /** Only the files with these letters in their path. */
  filter: string;
  /** The groups that the person opened or closed: always the opposite of the start. */
  folds: ReadonlySet<string>;
}

export function planChangedFiles({
  files,
  groups,
  folders,
  filter,
  folds,
}: ChangedPlanOptions): readonly ChangedPiece[] {
  const words = filter.trim().toLowerCase();
  const pieces: ChangedPiece[] = [];
  const add = (all: readonly ChangedFile[], group: string | undefined): void => {
    const own = folders ? byFolder(all) : new Map([['', all]]);
    for (const [name, inFolder] of own) {
      if (name !== '') pieces.push({ key: `${fileKey(name, group)} `, kind: 'folder', name });
      for (const file of inFolder) pieces.push({ key: fileKey(file.path, group), kind: 'file', file, group });
    }
  };
  const found = (all: readonly ChangedFile[]): readonly ChangedFile[] =>
    words === '' ? all : all.filter(({ path }) => path.toLowerCase().includes(words));
  if (!groups) add(found(files ?? []), undefined);
  else
    for (const group of groups) {
      const own = found(group.files);
      // A group without a hit says nothing. With one, the person must see it.
      if (words !== '' && own.length === 0) continue;
      const open = words !== '' || folds.has(group.id) !== (group.open ?? true);
      const first = pieces.length === 0;
      pieces.push({ key: groupKey(group.id), kind: 'group', group, count: own.length, open, first });
      if (open) add(own, group.id);
    }
  return pieces;
}
