import { cx, FileName, safeHref, withRef } from '@nodaic/ui/internal';
import { AlertIcon, CloseIcon, FileIcon, IconButton, ImageIcon, Progress } from '@nodaic/ui';
import { isValidElement, useContext, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { FilesContext } from './files-context.ts';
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
  /**
   * `card` is for a file in a message. `compact` is lower and flat, with an icon in the place of the letters, for files that
   * wait on a card: a file in the `attachments` of a `Composer` has this form. `line` is one low line, for some files above a message field.
   */
  variant?: 'card' | 'compact' | 'line';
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

const pictures = /\.(?:avif|bmp|gif|heic|jpe?g|png|svg|webp)$/i;

/** One file: in a message, or in the composer while it waits. */
export const FileCard = withRef(function FileCard(
  {
    name,
    variant: given,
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
  const place = useContext(FilesContext);
  // A form that does not exist, from JavaScript, is the form of the place.
  const variant = given === 'card' || given === 'compact' || given === 'line' ? given : place;
  const button = variant === 'card' ? 'medium' : 'tiny';
  const dot = name.lastIndexOf('.');
  const letters = (kind ?? (dot > 0 ? name.slice(dot + 1) : '')).slice(0, 4).toUpperCase();
  // In a draft, the letters are already at the end of the name, so the icon says only a picture or a different file.
  const icon = error ? <AlertIcon /> : pictures.test(name) ? <ImageIcon /> : <FileIcon />;
  const address = safeHref(href);
  const shown = <FileName path={name} inOne={variant !== 'card'} />;
  // An empty file has 0 of 0 bytes, and that is not a number.
  const sent = progress === undefined ? undefined : Math.min(1, Math.max(0, progress || 0));
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-file-card nd-chat', className)}
      data-variant={variant === 'card' ? undefined : variant}
      data-tone={error ? 'danger' : undefined}
    >
      <span
        className="nd-file-card-kind nd"
        aria-hidden={preview ? undefined : true}
        data-own={
          preview !== undefined && !(isValidElement(preview) && preview.type === 'img') ? '' : undefined
        }
      >
        {preview ?? (variant === 'compact' ? icon : letters || '?')}
      </span>
      <span className="nd-file-card-text nd">
        {onOpen ? (
          <button type="button" className="nd-file-card-name nd" onClick={onOpen}>
            {shown}
          </button>
        ) : address === undefined ? (
          <span className="nd-file-card-name nd">{shown}</span>
        ) : (
          <a
            className="nd-file-card-name nd"
            href={address}
            target={target}
            rel={target === undefined ? 'noreferrer' : 'noopener noreferrer'}
          >
            {shown}
            {target === '_blank' ? <span className="nd-hidden nd"> {words.inNewTab}</span> : null}
          </a>
        )}
        {error ? (
          <span className="nd-file-card-error nd">{error}</span>
        ) : size === undefined && sent === undefined ? null : (
          <span className="nd-file-card-detail nd">
            {size === undefined ? null : (
              <span className="nd-part nd">{typeof size === 'number' ? bytes(size) : size}</span>
            )}
            {sent === undefined ? null : <span className="nd-part nd">{Math.round(sent * 100)}%</span>}
          </span>
        )}
        {sent === undefined || error ? null : <Progress label={words.uploadOf(name)} value={sent} max={1} />}
      </span>
      {action ? (
        <IconButton label={action.label} size={button} onClick={action.onClick}>
          {action.icon}
        </IconButton>
      ) : null}
      {onRemove ? (
        <IconButton label={words.removeFile(name)} size={button} onClick={onRemove}>
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
});
