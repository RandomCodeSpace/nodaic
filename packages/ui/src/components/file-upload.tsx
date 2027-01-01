'use client';

import { useEffect, useRef, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { CloseIcon, FileIcon, UploadIcon } from './icons.tsx';
import { FrameButton } from './input-group.tsx';
import { Progress } from './progress.tsx';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface FileState {
  /** The part that is sent, from 0 to 100. Leave it out before the upload and after it. */
  progress?: number;
  /** What went wrong with this file. */
  error?: ReactNode;
  /** A short text after the size, for example "Sent". */
  note?: ReactNode;
}

export type RefusedReason = 'type' | 'size' | 'count';

interface FileUploadBase extends Omit<
  NativeProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'readOnly' | 'children'
> {
  /** The largest size of one file, in bytes. */
  maxSize?: number;
  /** The state of a file while the application sends it. */
  fileState?: (file: File) => FileState | undefined;
  /** The text in the drop area. Say here which files you accept. */
  children?: ReactNode;
  /** The text that looks like a button. */
  buttonText?: ReactNode;
  /** Why the control did not take a file. */
  refusedText?: (reason: RefusedReason, file: File) => string;
}

type FileValue =
  | { value: readonly File[] | undefined; onValueChange: (files: readonly File[]) => void }
  | { value?: never; onValueChange?: (files: readonly File[]) => void };

type FileCount =
  | {
      multiple: boolean;
      /** How many files the user can select. */
      maxFiles?: number;
    }
  | { multiple?: false; maxFiles?: never };

export type FileUploadProps = FileUploadBase & FileValue & FileCount;

/**
 * Selects files with a button or with a drop. It is the file input of the browser, so a form sends the
 * files. The application can also send them, and show the progress with `fileState`.
 */
export const FileUpload = withRef(function FileUpload(
  {
    value,
    onValueChange,
    accept = '',
    multiple = false,
    maxSize = Infinity,
    maxFiles = Infinity,
    fileState,
    children = 'or drop it here',
    buttonText,
    refusedText,
    disabled,
    className,
    onChange,
    onDragEnter,
    onDragLeave,
    onDrop,
    ...rest
  }: FileUploadProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const words = useWords();
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [over, setOver] = useState(false);
  const [refused, setRefused] = useState<readonly Refused[]>([]);
  const [files, setFiles] = useFormValue(input, value, none, onValueChange, () => {
    setRefused([]);
  });
  // The form sends what is in the input, so the input must have the same files as the list.
  // A reset of the form empties the input, also if the application keeps the list. Thus this runs always.
  useEffect(() => {
    if (input.current) putFiles(input.current, files);
  });

  const add = (picked: readonly File[]): void => {
    const next = multiple ? [...files] : [];
    const bad: Refused[] = [];
    for (const file of picked) {
      if (next.some((old) => isSame(old, file))) continue;
      if (!isAccepted(file, accept)) bad.push({ file, reason: 'type' });
      else if (file.size > maxSize) bad.push({ file, reason: 'size' });
      else if (next.length >= (multiple ? maxFiles : 1)) bad.push({ file, reason: 'count' });
      else next.push(file);
    }
    setRefused(bad);
    // A wrong file does not take the place of a good one.
    if (next.length > (multiple ? files.length : 0)) setFiles(next);
  };

  return (
    <div className={cx('nd-upload', className)}>
      <div className="nd-drop nd" data-over={over || undefined}>
        <UploadIcon />
        <span className="nd-button nd" data-size="small" aria-hidden="true">
          {buttonText ?? words.selectFile}
        </span>
        <span className="nd-drop-text nd">{children}</span>
        {/* The input covers the area. Thus the browser does the press, the drop and the focus. */}
        <input
          className="nd-part nd"
          {...rest}
          ref={joinedRef}
          {...useFieldControl(rest)}
          type="file"
          accept={accept || undefined}
          multiple={multiple}
          disabled={disabled}
          onChange={(event) => {
            const picked = [...(event.currentTarget.files ?? [])];
            onChange?.(event);
            putFiles(event.currentTarget, files);
            if (picked.length > 0) add(picked);
          }}
          onDragEnter={(event) => {
            onDragEnter?.(event);
            setOver(true);
          }}
          onDragLeave={(event) => {
            onDragLeave?.(event);
            setOver(false);
          }}
          onDrop={(event) => {
            onDrop?.(event);
            setOver(false);
          }}
        />
      </div>
      {files.length > 0 ? (
        <ul className="nd-files nd">
          {files.map((file) => (
            <FileItem key={fileKey(file)} file={file} state={fileState?.(file)}>
              <FrameButton
                label={words.remove(file.name)}
                disabled={disabled}
                onClick={() => {
                  setRefused([]);
                  setFiles(files.filter((other) => other !== file));
                  // The button goes away, and the focus must not go with it.
                  input.current?.focus();
                }}
              >
                <CloseIcon />
              </FrameButton>
            </FileItem>
          ))}
        </ul>
      ) : null}
      {refused.length > 0 ? (
        <ul className="nd-refused nd" role="alert">
          {refused.map(({ file, reason }) => (
            <li className="nd-part nd" key={fileKey(file)}>
              <strong className="nd-part nd">{file.name}</strong>{' '}
              {refusedText ? refusedText(reason, file) : words.fileRefused[reason]}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
});

interface Refused {
  file: File;
  reason: RefusedReason;
}

const none: readonly File[] = [];

function FileItem({
  file,
  state,
  children,
}: {
  file: File;
  state: FileState | undefined;
  children: ReactNode;
}): ReactElement {
  const { progress, error, note } = state ?? {};
  return (
    <li className="nd-file nd" data-bad={error ? true : undefined}>
      <FileIcon />
      <div className="nd-file-text nd">
        <span className="nd-file-name nd">{file.name}</span>
        <span className="nd-file-detail nd">
          <bdi className="nd-part nd">{fileSize(file.size)}</bdi>
          {note ? <> · {note}</> : null}
        </span>
        {progress === undefined || error ? null : <Progress label={file.name} value={progress} />}
        {error ? (
          <span className="nd-field-error nd" role="alert">
            {error}
          </span>
        ) : null}
      </div>
      {children}
    </li>
  );
}

function fileKey(file: File): string {
  return `${file.name}/${String(file.size)}/${String(file.lastModified)}`;
}

function isSame(a: File, b: File): boolean {
  return fileKey(a) === fileKey(b);
}

function putFiles(input: HTMLInputElement, files: readonly File[]): void {
  const now = [...(input.files ?? [])];
  if (now.length === files.length && now.every((file, index) => file === files[index])) return;
  const list = new DataTransfer();
  for (const file of files) list.items.add(file);
  input.files = list.files;
}

/** The browser does not check the type of a file that the user drops. */
function isAccepted(file: File, accept: string): boolean {
  const rules = accept.split(',').map((rule) => rule.trim().toLowerCase());
  const type = file.type.toLowerCase();
  return rules.some((rule) => {
    if (rule === '') return rules.length === 1;
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    return rule.endsWith('/*') ? type.startsWith(rule.slice(0, -1)) : type === rule;
  });
}

function fileSize(bytes: number): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];
  const at = Math.min(units.length - 1, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  return new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: units[at],
    unitDisplay: at === 0 ? 'long' : 'short',
    maximumFractionDigits: 1,
  }).format(bytes / 1000 ** at);
}
