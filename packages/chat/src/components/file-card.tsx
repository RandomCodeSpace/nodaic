import { cx, safeHref, withRef } from '@nodaic/ui/internal';
import { CloseIcon, IconButton, Progress } from '@nodaic/ui';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export interface FileCardProps extends Omit<NativeProps<'div'>, 'children'> {
  name: string;
  /** The size in bytes, or a text of your own. */
  size?: number | string;
  /** The kind in a few letters. Without it, the end of the name, for example "PDF". */
  kind?: string;
  /** Where the file is. A file with an address that can run code, for example `javascript:`, gets no link. */
  href?: string;
  /** A small picture of the file. It replaces the kind. */
  preview?: ReactNode;
  /** The part that is sent, from 0 to 1. */
  progress?: number;
  /** What is wrong with the file. */
  error?: ReactNode;
  /** With it, a button removes the file. */
  onRemove?: () => void;
}

const units = ['kB', 'MB', 'GB', 'TB'] as const;

/** A size for people, with 1000 bytes in a kB. The form is the same on the server and in each browser. */
function bytes(size: number): string {
  let value = size;
  let unit = 'B';
  for (const next of units) {
    if (value < 1000) break;
    value /= 1000;
    unit = next;
  }
  return `${value < 10 && unit !== 'B' ? value.toFixed(1) : String(Math.round(value))} ${unit}`;
}

/** One file: in a message, or in the composer while it waits. */
export const FileCard = withRef(function FileCard(
  { name, size, kind, href, preview, progress, error, onRemove, className, ...rest }: FileCardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const dot = name.lastIndexOf('.');
  const letters = (kind ?? (dot > 0 ? name.slice(dot + 1) : '')).slice(0, 4).toUpperCase();
  const address = safeHref(href);
  // An empty file has 0 of 0 bytes, and that is not a number.
  const sent = progress === undefined ? undefined : Math.min(1, Math.max(0, progress || 0));
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-file-card nd-chat', className)}
      data-tone={error ? 'danger' : undefined}
    >
      <span className="nd-file-card-kind" aria-hidden={preview ? undefined : true}>
        {preview ?? (letters || '?')}
      </span>
      <span className="nd-file-card-text">
        {address === undefined ? (
          <span className="nd-file-card-name">{name}</span>
        ) : (
          <a className="nd-file-card-name" href={address} rel="noreferrer">
            {name}
          </a>
        )}
        {error ? (
          <span className="nd-file-card-error">{error}</span>
        ) : (
          <span className="nd-file-card-detail">
            <span className="nd-part">{typeof size === 'number' ? bytes(size) : size}</span>
            {sent === undefined ? null : <span className="nd-part">{Math.round(sent * 100)}%</span>}
          </span>
        )}
        {sent === undefined || error ? null : <Progress label={words.uploadOf(name)} value={sent} max={1} />}
      </span>
      {onRemove ? (
        <IconButton label={words.removeFile(name)} onClick={onRemove}>
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
});
