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
  /** The kind of the file. Without it, it is a sheet of paper. */
  icon?: ReactElement;
}

type Taken = 'children' | 'type' | 'disabled' | 'aria-label' | 'aria-busy' | 'aria-disabled';

type FileLinkForm =
  /** With an address, it is a link. */
  | (Omit<NativeProps<'a'>, Taken> & { href: string; busy?: never; missing?: never })
  | (Omit<NativeProps<'button'>, Taken> & {
      href?: never;
      /** The file opens now. A press does nothing until it is false again. */
      busy?: boolean;
      missing?: never;
    })
  | (Omit<NativeProps<'code'>, Taken> & {
      href?: never;
      busy?: never;
      /** The file is not there. The name is plain code, and nothing can press it. */
      missing: true;
    });

export type FileLinkProps<Path extends string = string> = FileLinkBase<Path> & FileLinkForm;

const short = 32;

/** Each piece ends after a "/", where a cell of a table can start a new line. */
function pieces(path: string): ReactElement[] {
  return path.split(/(?<=[/\\])(?=.)/).map((piece, index) => (
    // The pieces of one path never change their order.
    // oxlint-disable-next-line react/no-array-index-key
    <Fragment key={index}>
      {index === 0 ? null : <wbr className="nd-part" />}
      <span className="nd-file-link-piece">{piece}</span>
    </Fragment>
  ));
}

/** The parts of a long name are boxes, so that CSS can cut them. A copy, and "Find", take the complete name before them. */
function Long({ path, children }: { path: string; children: ReactElement }): ReactElement {
  const { folder, start, end } = cutName(path);
  return (
    <>
      <span className="nd-file-link-text">{path}</span>
      <span className="nd-file-link-box" aria-hidden="true">
        {children}
        {folder === '' ? null : <span className="nd-file-link-folder" data-text={inCell(folder)} />}
        <span className="nd-file-link-name" data-start={inCell(start)} data-end={inCell(end)} />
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
  { path, icon, busy = false, missing, href, className, ...rest }: FileLinkProps<Path>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const address = safeHref(href);
  if (missing || (href !== undefined && address === undefined))
    return (
      <code {...rest} ref={ref} className={cx('nd-code nd-file-missing', className)}>
        {path}
      </code>
    );
  const mark = (
    <span className="nd-file-link-icon" aria-hidden="true">
      {busy ? <Spinner kind="dots" /> : (icon ?? <FileIcon />)}
    </span>
  );
  // A short name fits in each line, so it is a normal text.
  const content =
    path.length <= short ? (
      <span className="nd-file-link-short">
        {mark}
        {pieces(path)}
      </span>
    ) : (
      <Long path={path}>{mark}</Long>
    );
  if (address !== undefined)
    return (
      <a
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives the attributes of this element
        {...(rest as NativeProps<'a'>)}
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the element is this one
        ref={ref as ForwardedRef<HTMLAnchorElement>}
        href={address}
        aria-label={path}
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
      aria-label={path}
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
