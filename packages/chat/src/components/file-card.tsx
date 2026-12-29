import { CloseIcon, IconButton, Progress } from '@nodaic/ui';
import type { ComponentProps, ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { safeHref } from './safe-href.ts';
import { withRef } from './with-ref.ts';

export interface FileCardProps extends Omit<ComponentProps<'div'>, 'children'> {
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
  removeLabel?: string;
  /** The name of the progress bar. */
  progressLabel?: string;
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
  {
    name,
    size,
    kind,
    href,
    preview,
    progress,
    error,
    onRemove,
    removeLabel = `Remove ${name}`,
    progressLabel = `Upload of ${name}`,
    className,
    ...rest
  }: FileCardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const dot = name.lastIndexOf('.');
  const letters = (kind ?? (dot > 0 ? name.slice(dot + 1) : '')).slice(0, 4).toUpperCase();
  const address = safeHref(href);
  const sent = progress === undefined ? undefined : Math.min(1, Math.max(0, progress));
  return (
    <div {...rest} ref={ref} className={cx('nd-file', className)} data-tone={error ? 'danger' : undefined}>
      <span className="nd-file-kind" aria-hidden={preview ? undefined : true}>
        {preview ?? (letters || '?')}
      </span>
      <span className="nd-file-text">
        {address === undefined ? (
          <span className="nd-file-name">{name}</span>
        ) : (
          <a className="nd-file-name" href={address} rel="noreferrer">
            {name}
          </a>
        )}
        {error ? (
          <span className="nd-file-error">{error}</span>
        ) : (
          <span className="nd-file-detail">
            <span>{typeof size === 'number' ? bytes(size) : size}</span>
            {sent === undefined ? null : <span>{Math.round(sent * 100)}%</span>}
          </span>
        )}
        {sent === undefined || error ? null : <Progress label={progressLabel} value={sent} max={1} />}
      </span>
      {onRemove ? (
        <IconButton label={removeLabel} onClick={onRemove}>
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
});
