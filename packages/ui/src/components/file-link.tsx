import { Fragment, type ForwardedRef, type ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { cutName } from './file-name.tsx';
import { FileIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { safeHref } from './safe-href.ts';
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
  | (Omit<NativeProps<'a'>, Taken> & { href: string; busy?: never; missing?: never; plain?: false })
  | (Omit<NativeProps<'button'>, Taken> & {
      href?: never;
      /** The file opens now. A press does nothing until it is false again. */
      busy?: boolean;
      missing?: never;
      plain?: false;
    })
  | (Omit<NativeProps<'span'>, Taken | 'onClick'> & {
      href?: never;
      busy?: never;
      missing?: never;
      onClick?: never;
      'aria-label'?: never;
      /**
       * Only the name, with nothing to press: for a path that nobody checked yet, and in a row or a card that is a button
       * itself. It looks as the text around it and has the height of the link, so no line moves when it becomes one. Only the
       * small space of the ground comes at its two sides.
       */
      plain: true;
    })
  | (Omit<NativeProps<'code'>, Taken> & {
      href?: never;
      busy?: never;
      plain?: false;
      /** The file is not there. The name is plain code, and nothing can press it. */
      missing: true;
    });

export type FileLinkProps<Path extends string = string> = FileLinkBase<Path> & FileLinkForm;

const short = 32;

/** Each piece ends after a "/", where a cell of a table can start a new line. */
function pieces(path: string, mark: ReactElement): ReactElement[] {
  return path.split(/(?<=[/\\])(?=.)/).map((piece, index) => (
    // The pieces of one path never change their order.
    // oxlint-disable-next-line react/no-array-index-key
    <Fragment key={index}>
      {index === 0 ? null : <wbr className="nd-part nd" />}
      <span className="nd-file-link-piece nd">
        {index === 0 ? mark : null}
        {piece}
      </span>
    </Fragment>
  ));
}

/** Words can go to the next line, but the icon stays at the first word. */
function wordsOf(label: string, mark: ReactElement): ReactElement {
  // A very long word must break, so it does not keep the icon.
  const first = /^\S{1,24}(?!\S)/.exec(label)?.[0] ?? '';
  return (
    <>
      <span className="nd-file-link-piece nd">
        {mark}
        {first}
      </span>
      {label.slice(first.length)}
    </>
  );
}

/** The parts of a long name are boxes, so that CSS can cut them. A copy, and "Find", take the complete name before them. */
function Long({
  path,
  end: more,
  children,
}: {
  path: string;
  end: ReactElement;
  children: ReactElement;
}): ReactElement {
  const { folder, start, end } = cutName(path.replace(/:[\d-]+$/, ''));
  return (
    <>
      <span className="nd-file-link-text nd">{path}</span>
      <span className="nd-file-link-box nd" aria-hidden="true">
        {children}
        {folder === '' ? null : <span className="nd-file-link-folder nd" data-text={inCell(folder)} />}
        <span className="nd-file-link-name nd" data-start={inCell(start)} data-end={inCell(end)} />
        {more}
      </span>
    </>
  );
}

/** A line can break only after a "/", and not at a hyphen or a space. Only the screen gets these signs. */
function inCell(text: string): string {
  return text.replaceAll('-', '-\u2060').replaceAll(' ', '\u00A0').replaceAll(/[/\\]/g, '$&\u200B');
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
  const end = (
    <>
      {lines ? <span className="nd-file-link-lines nd">:{lines}</span> : null}
      {note ? <span className="nd-file-link-note nd"> {note}</span> : null}
    </>
  );
  const mark = (
    <span className="nd-file-link-icon nd" aria-hidden="true">
      {busy ? <Spinner kind="dots" /> : (icon ?? <FileIcon />)}
    </span>
  );
  // A short name fits in each line, so it is a normal text.
  const content =
    label !== undefined || path.length <= short ? (
      <span className="nd-file-link-short nd" data-label={label === undefined ? undefined : ''}>
        {label === undefined ? pieces(path, mark) : wordsOf(label, mark)}
        {end}
      </span>
    ) : (
      <Long path={lines ? `${path}:${lines}` : path} end={end}>
        {mark}
      </Long>
    );
  if (plain) {
    // An application in JavaScript can give a handler too.
    const { onClick: _, ...text } = rest as NativeProps<'span'>;
    return (
      <span {...text} ref={ref} className={cx('nd-file-link', className)} data-plain="">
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
