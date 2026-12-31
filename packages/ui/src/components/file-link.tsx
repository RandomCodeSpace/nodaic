import { Fragment, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { cutName } from './file-name.tsx';
import { FileIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { safeHref } from './safe-href.ts';
import { SoftBreak } from './soft-break.tsx';
import { Spinner } from './spinner.tsx';
import { withRef } from './with-ref.ts';

interface FileLinkBase<Path extends string> {
  /** The name of the file, with or without its folder, for example `src/app.ts`. */
  path: Name<Path>;
  /** Your words in the place of the name, for example "the report". */
  label?: string;
  /** The lines, for example "25" or "25-30". They stand after the name. */
  lines?: string;
  /** A quiet word at the end, for example "temporary". */
  note?: string;
  /** The kind of the file. Without it, it is a sheet of paper. */
  icon?: ReactElement;
  /** What a screen reader says, for example "Open src/app.ts at line 25". Without it, it says what is visible. */
  'aria-label'?: string;
}

type Taken = 'children' | 'type' | 'disabled' | 'aria-label' | 'aria-busy' | 'aria-disabled';

type FileLinkForm =
  /** With an address, it is a link. */
  | (Omit<NativeProps<'a'>, Taken> & {
      href: string;
      busy?: never;
      missing?: never;
      plain?: false;
      waiting?: false;
    })
  | (Omit<NativeProps<'button'>, Taken> & {
      href?: never;
      /** The file opens now. A press does nothing until it is false again. */
      busy?: boolean;
      missing?: never;
      plain?: false;
      waiting?: false;
    })
  | (Omit<NativeProps<'span'>, Taken | 'onClick'> & {
      /** The address that the link gets later, if it gets one. A link and a button do not break a line at the same places. */
      href?: string;
      busy?: never;
      missing?: never;
      plain?: false;
      onClick?: never;
      'aria-label'?: never;
      /**
       * Nobody checked yet if the file is there. It has the ground and the size of the link, and nothing to press, so no word
       * around it moves when it becomes a link.
       */
      waiting: true;
    })
  | (Omit<NativeProps<'span'>, Taken | 'onClick'> & {
      href?: never;
      busy?: never;
      missing?: never;
      onClick?: never;
      'aria-label'?: never;
      /**
       * Only the name, with nothing to press, for example in a row or a card that is a button itself. It looks as the text
       * around it and has the height of the link.
       */
      plain: true;
      waiting?: false;
    })
  | (Omit<NativeProps<'code'>, Taken> & {
      href?: never;
      busy?: never;
      plain?: false;
      waiting?: false;
      /** The file is not there. The name is plain code, and nothing can press it. */
      missing: true;
    });

export type FileLinkProps<Path extends string = string> = FileLinkBase<Path> & FileLinkForm;

const short = 32;

/** They go to the next line with the number, because a number alone says nothing. */
const lastLetters = (name: string): string => /.{1,3}$/u.exec(name)?.[0] ?? '';

function withNumber(name: string, lines: string | undefined): [rest: string, end: ReactNode] {
  if (!lines) return [name, null];
  const last = lastLetters(name);
  return [
    name.slice(0, name.length - last.length),
    <span key="" className="nd-file-link-lines nd">
      {`${last}:${lines}`}
    </span>,
  ];
}

/**
 * Each piece ends after a "/", where a cell of a table can start a new line. The number of the line is in the last one, because
 * alone it says nothing. The folder is quiet, because the name of the file leads.
 */
function pieces(path: string, mark: ReactElement, lines: string | undefined): ReactElement[] {
  return path.split(/(?<=[/\\])(?=.)/).map((piece, index, all) => (
    // The pieces of one path never change their order.
    // oxlint-disable-next-line react/no-array-index-key
    <Fragment key={index}>
      {index === 0 ? null : <SoftBreak />}
      <span className="nd-file-link-piece nd">
        {index === 0 ? mark : null}
        {index === all.length - 1 ? (
          withNumber(piece, lines)
        ) : (
          <span className="nd-file-link-quiet nd">{piece}</span>
        )}
      </span>
    </Fragment>
  ));
}

/** Words can go to the next line, but the icon stays at the first word, and the number of the line at the last one. */
function wordsOf(label: string, mark: ReactElement, lines: string | undefined): ReactElement {
  // A very long word must break, so it does not keep the icon.
  const first = /^\S{1,24}(?!\S)/.exec(label)?.[0] ?? '';
  const [rest, end] = withNumber(label.slice(first.length), lines);
  const alone = rest === '' && end !== null;
  return (
    <>
      <span className="nd-file-link-piece nd">
        {mark}
        {alone ? withNumber(first, lines) : first}
      </span>
      {alone ? null : (
        <>
          {rest}
          {end}
        </>
      )}
    </>
  );
}

/** The parts of a long name are boxes, so that CSS can cut them. A copy, and "Find", take the complete name before them. */
function Long({
  path,
  lines,
  note,
  mark,
}: {
  path: string;
  lines: string | undefined;
  note: string | undefined;
  mark: ReactElement;
}): ReactElement {
  const { folder, start, end } = cutName(path);
  const last = lines ? lastLetters(end || start) : '';
  const rest = (end || start).slice(0, (end || start).length - last.length);
  return (
    <>
      <span className="nd-file-link-text nd">{lines ? `${path}:${lines}` : path}</span>
      <span className="nd-file-link-box nd" aria-hidden="true">
        {mark}
        {folder === '' ? null : <span className="nd-file-link-folder nd" data-text={inCell(folder)} />}
        <span
          className="nd-file-link-name nd"
          data-start={inCell(end ? start : rest)}
          data-end={inCell(end ? rest : '')}
        />
        {/* With a text in them, a copy would have one more line. */}
        {lines ? <span className="nd-file-link-lines nd" data-text={`${last}:${lines}`} /> : null}
        {note ? <span className="nd-file-link-note nd" data-text={` ${note}`} /> : null}
      </span>
    </>
  );
}

/** A line can break only after a "/", and not at a hyphen, a space or the icon. Only the screen gets these signs. */
function inCell(text: string): string {
  return `\u2060${text}`
    .replaceAll('-', '-\u2060')
    .replaceAll(' ', '\u00A0')
    .replaceAll(/[/\\]/g, '$&\u200B');
}

/**
 * The name of a file in a line of text, which opens the file. The line keeps its height. Without room, the folder goes
 * away first, and then the middle of the name.
 */
export const FileLink = withRef(function FileLink<Path extends string>(
  {
    path,
    label,
    lines,
    note,
    icon,
    busy = false,
    missing,
    plain = false,
    waiting = false,
    href,
    className,
    'aria-label': name,
    ...rest
  }: FileLinkProps<Path>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const address = plain ? undefined : safeHref(href);
  if (missing || (!plain && href !== undefined && address === undefined))
    return (
      <code {...rest} ref={ref} className={cx('nd-code nd-file-missing', className)}>
        {label ?? path}
        {lines ? `:${lines}` : null}
      </code>
    );
  const said = name ?? [label ?? path, lines, note].filter(Boolean).join(' ');
  const quiet = note ? <span className="nd-file-link-note nd"> {note}</span> : null;
  const mark = (
    <span className="nd-file-link-icon nd" aria-hidden="true">
      {busy ? <Spinner kind="dots" /> : (icon ?? <FileIcon />)}
    </span>
  );
  // A short name fits in each line, so it is a normal text.
  const content =
    label !== undefined || path.length <= short ? (
      <span className="nd-file-link-short nd" data-label={label === undefined ? undefined : ''}>
        {label === undefined ? pieces(path, mark, lines) : wordsOf(label, mark, lines)}
        {quiet}
      </span>
    ) : (
      <Long path={path} lines={lines} note={note} mark={mark} />
    );
  if (plain || waiting) {
    // An application in JavaScript can give a handler too.
    const { onClick: _, ...text } = rest as NativeProps<'span'>;
    return (
      <span
        {...text}
        ref={ref}
        className={cx('nd-file-link', className)}
        data-plain={plain ? '' : undefined}
        data-waiting={plain ? undefined : address === undefined ? 'button' : 'link'}
      >
        {content}
      </span>
    );
  }
  if (address !== undefined)
    return (
      <a
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives the attributes of this element
        {...(rest as NativeProps<'a'>)}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is this one
        ref={ref as ForwardedRef<HTMLAnchorElement>}
        href={address}
        aria-label={said}
        className={cx('nd-file-link', className)}
      >
        {content}
      </a>
    );
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives the attributes of this element
  const { onClick, ...button } = rest as NativeProps<'button'>;
  return (
    <button
      type="button"
      {...button}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is this one
      ref={ref as ForwardedRef<HTMLButtonElement>}
      aria-label={said}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={(event) => {
        if (busy) event.preventDefault();
        else onClick?.(event);
      }}
      className={cx('nd-file-link', className)}
    >
      {content}
    </button>
  );
});
