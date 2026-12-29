'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { IconButton, PlusIcon } from '@nodaic/ui';
import {
  Children,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { SendIcon, StopIcon } from './icons.tsx';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

interface ComposerBase extends Omit<NativeProps<'form'>, 'children' | 'defaultValue' | 'onSubmit'> {
  /** The name of the text area. A placeholder is not a name, because it goes away. */
  label?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  /** Gets the text. A composer without `value` then removes its text. */
  onSend: (text: string) => void;
  disabled?: boolean;
  /** The largest number of characters. A longer text stays, but it cannot be sent. */
  maxLength?: number;
  /** Enter sends and Shift+Enter starts a line. With `false`, only the button and Ctrl+Enter send. */
  sendOnEnter?: boolean;
  /** The files that wait, for example `FileCard`. With a file, an empty text can be sent. */
  attachments?: ReactNode;
  /** Buttons at the start of the line below the text. */
  start?: ReactNode;
  /** Buttons at the end of the line, before the send button. */
  end?: ReactNode;
}

/** The application has the draft, or the composer has it. */
type Draft =
  | {
      /** The draft. Give `value` to keep it in the application, for example for each conversation. */
      value: string;
      defaultValue?: undefined;
    }
  | { value?: undefined; defaultValue?: string | undefined };

type Answer =
  | {
      /** An answer arrives. The send button becomes a stop button. */
      running: boolean;
      onStop: () => void;
    }
  | { running?: false | undefined; onStop?: (() => void) | undefined };

type Files =
  | {
      /** Gets the files of the button, of a drop and of a paste. Without it, the composer takes no files. */
      onFiles: (files: File[]) => void;
      /** The kinds of files that the button offers, as the `accept` attribute of an input. */
      accept?: string | undefined;
    }
  | { onFiles?: undefined; accept?: undefined };

export type ComposerProps = ComposerBase & Draft & Answer & Files;

/** Where the user writes a message. */
export const Composer = withRef(function Composer(
  {
    label,
    placeholder,
    value,
    defaultValue = '',
    onValueChange,
    onSend,
    running = false,
    onStop,
    disabled = false,
    maxLength,
    sendOnEnter = true,
    onFiles,
    accept,
    attachments,
    start,
    end,
    className,
    ...rest
  }: ComposerProps,
  ref: ForwardedRef<HTMLFormElement>,
): ReactElement {
  const words = useChatWords();
  const [own, setOwn] = useState(defaultValue);
  const [drop, setDrop] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const text = value ?? own;

  // A browser without `field-sizing` needs the height of the text. This is not in server HTML.
  useEffect(() => {
    const element = area.current;
    if (!element || CSS.supports('field-sizing', 'content')) return;
    element.style.height = 'auto';
    element.style.height = `${String(element.scrollHeight)}px`;
  }, [text]);

  const tooLong = maxLength !== undefined && text.length > maxLength;
  const ready = !disabled && !running && !tooLong && (text.trim() !== '' || Children.count(attachments) > 0);

  const change = (next: string): void => {
    setOwn(next);
    onValueChange?.(next);
  };

  const send = (): void => {
    if (!ready) return;
    // An application in JavaScript can forget it. Then the text must not go away.
    if (typeof onSend !== 'function') return;
    onSend(text);
    if (value === undefined) setOwn('');
    area.current?.focus();
  };

  const submit = (event: FormEvent): void => {
    event.preventDefault();
    send();
  };

  const key = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (event.key !== 'Enter' || event.shiftKey || event.altKey) return;
    // An input method uses Enter to accept a word. Safari sends that Enter after the end of the
    // composition, and only the key code 229 shows it.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (!sendOnEnter && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    send();
  };

  const take = (files: FileList | null | undefined): boolean => {
    if (!onFiles || !files || files.length === 0) return false;
    onFiles([...files]);
    return true;
  };

  const paste = (event: ClipboardEvent): void => {
    // A picture in the clipboard is a file. A text goes into the text area as always.
    if (take(event.clipboardData.files)) event.preventDefault();
  };

  const over = (event: DragEvent): void => {
    if (!onFiles || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    setDrop(true);
  };

  const leave = (event: DragEvent): void => {
    if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
      setDrop(false);
    }
  };

  const dropped = (event: DragEvent): void => {
    setDrop(false);
    if (take(event.dataTransfer.files)) event.preventDefault();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a drop of files has no keyboard form, and the button does the same
    <form
      {...rest}
      ref={ref}
      className={cx('nd-composer nd-chat', className)}
      data-drop={drop || undefined}
      data-invalid={tooLong || undefined}
      onSubmit={submit}
      onDragOver={over}
      onDragLeave={leave}
      onDrop={dropped}
    >
      {attachments ? <div className="nd-composer-files nd">{attachments}</div> : null}
      <textarea
        ref={area}
        className="nd-composer-text nd"
        rows={1}
        aria-label={label ?? words.message}
        aria-invalid={tooLong || undefined}
        placeholder={placeholder}
        disabled={disabled}
        value={text}
        onChange={(event) => {
          change(event.currentTarget.value);
        }}
        onKeyDown={key}
        onPaste={paste}
      />
      <div className="nd-composer-bar nd">
        {onFiles ? (
          <>
            <input
              ref={picker}
              className="nd-part nd"
              type="file"
              hidden
              multiple
              accept={accept}
              disabled={disabled}
              onChange={(event) => {
                take(event.currentTarget.files);
                // The same file can be selected a second time.
                event.currentTarget.value = '';
              }}
            />
            <IconButton label={words.addFiles} disabled={disabled} onClick={() => picker.current?.click()}>
              <PlusIcon />
            </IconButton>
          </>
        ) : null}
        {start}
        <span className="nd-composer-space nd" />
        {maxLength !== undefined && text.length >= maxLength * 0.8 ? (
          <span className="nd-composer-count nd" aria-hidden="true" data-over={tooLong || undefined}>
            {text.length} / {maxLength}
          </span>
        ) : null}
        {end}
        {running ? (
          <IconButton variant="primary" label={words.stop} disabled={!onStop} onClick={onStop}>
            <StopIcon />
          </IconButton>
        ) : (
          <IconButton variant="primary" type="submit" label={words.send} disabled={!ready}>
            <SendIcon />
          </IconButton>
        )}
      </div>
      <output className="nd-hidden nd">{tooLong ? words.tooLong : ''}</output>
    </form>
  );
});
