import { cx, FileName, safeHref, withRef } from '@nodaic/ui/internal';
import { CloseIcon, IconButton, Progress } from '@nodaic/ui';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

/** A press on the file goes to its address, or the application opens it. */
type Press =
  | { href?: undefined; target?: never; onOpen?: never }
  | {
      /** Where the file is. A file with an address that can run code, for example `javascript:`, gets no link. */
      href: string | undefined;
      /** `_blank` opens the file in a new tab, and not over the application. A screen reader says it. */
      target?: '_blank' | undefined;
      onOpen?: never;
    }
  | {
      /** Opens the file, for example in a `Lightbox`. */
      onOpen: () => void;
      href?: never;
      target?: never;
    };

export interface FileCardAction {
  label: string;
  icon: ReactElement;
  onClick: () => void;
}

interface FileCardBase extends Omit<NativeProps<'div'>, 'children'> {
  name: string;
  /** `line` is one low line, for some files above a message field or in a message. */
  variant?: 'card' | 'line';
  /** The size in bytes, or a text of your own. */
  size?: number | string;
  /** The kind in a few letters. Without it, the end of the name, for example "PDF". */
  kind?: string;
  /** A small picture of the file. It replaces the kind. */
  preview?: ReactNode;
  /** The part that is sent, from 0 to 1. */
  progress?: number;
  /** What is wrong with the file. */
  error?: ReactNode;
  /** One more button, for example "Show in the folder". */
  action?: FileCardAction;
  /** With it, a button removes the file. */
  onRemove?: () => void;
}

export type FileCardProps = FileCardBase & Press;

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
    variant = 'card',
    size,
    kind,
    href,
    target,
    onOpen,
    preview,
    progress,
    error,
    action,
    onRemove,
    className,
    ...rest
  }: FileCardProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const line = variant === 'line';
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
      data-variant={line ? 'line' : undefined}
      data-tone={error ? 'danger' : undefined}
    >
      <span className="nd-file-card-kind nd" aria-hidden={preview ? undefined : true}>
        {preview ?? (letters || '?')}
      </span>
      <span className="nd-file-card-text nd">
        {onOpen ? (
          <button type="button" className="nd-file-card-name nd" onClick={onOpen}>
            <FileName path={name} />
          </button>
        ) : address === undefined ? (
          <span className="nd-file-card-name nd">
            <FileName path={name} />
          </span>
        ) : (
          <a
            className="nd-file-card-name nd"
            href={address}
            target={target}
            rel={target === undefined ? 'noreferrer' : 'noopener noreferrer'}
          >
            <FileName path={name} />
            {target === '_blank' ? <span className="nd-hidden nd"> {words.inNewTab}</span> : null}
          </a>
        )}
        {error ? (
          <span className="nd-file-card-error nd">{error}</span>
        ) : (
          <span className="nd-file-card-detail nd">
            <span className="nd-part nd">{typeof size === 'number' ? bytes(size) : size}</span>
            {sent === undefined ? null : <span className="nd-part nd">{Math.round(sent * 100)}%</span>}
          </span>
        )}
        {sent === undefined || error ? null : <Progress label={words.uploadOf(name)} value={sent} max={1} />}
      </span>
      {action ? (
        <IconButton label={action.label} size={line ? 'tiny' : 'medium'} onClick={action.onClick}>
          {action.icon}
        </IconButton>
      ) : null}
      {onRemove ? (
        <IconButton label={words.removeFile(name)} size={line ? 'tiny' : 'medium'} onClick={onRemove}>
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
});
