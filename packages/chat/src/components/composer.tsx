'use client';

import {
  announce,
  cx,
  focusCameByKey,
  useCountText,
  useJoinedRef,
  useLayoutEffect,
  ScrollMore,
  useScrollStop,
  watchInput,
  withRef,
  useScrollMark,
  isRtl,
} from '@nodaic/ui/internal';
import {
  SendIcon,
  StopIcon,
  Button,
  ButtonGroup,
  ChevronDownIcon,
  IconButton,
  Kbd,
  Menu,
  MenuItem,
  PlusIcon,
  Tooltip,
} from '@nodaic/ui';
import {
  Children,
  useCallback,
  isValidElement,
  useEffect,
  useId,
  useMemo,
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
import {
  Answers,
  AskPart,
  Question,
  useAskGuard,
  useSaidNote,
  useSaidQuestion,
  useLeftText,
  useSame,
  type ComposerAsk,
} from './composer-ask.tsx';
import { LiveHead, LiveRest, useLiveRoom, type ComposerLive } from './composer-live.tsx';
import { ComposerField, type ComposerMark, type ComposerTextArea } from './composer-field.tsx';
import { ComposerTools, type ComposerTool } from './composer-tools.tsx';
import { given } from './step-content.ts';
import { FilesContext } from './files-context.ts';
import { insertText } from './insert-text.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export type { ComposerAsk } from './composer-ask.tsx';
export type { ComposerMark, ComposerTextArea } from './composer-field.tsx';
export type { ComposerLive, ComposerProgress } from './composer-live.tsx';
export type { ComposerTool } from './composer-tools.tsx';

/** One more way to send, for example "Put it in the queue". */
export interface SendOption {
  label: string;
  /** Gets the text, as `onSend`. */
  onSend: (text: string) => void;
}

const rowCounts = [1, 2, 3, 4] as const;

interface ComposerBase extends Omit<NativeProps<'form'>, 'children' | 'defaultValue' | 'onSubmit'> {
  /** The name of the text area. A placeholder is not a name, because it goes away. */
  label?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
  /** More ways to send, in a menu beside the button. Ctrl+Enter or Cmd+Enter does the first one. */
  sendOptions?: readonly SendOption[];
  /** The message is on its way. The button keeps its width, and nothing more goes out. */
  busy?: boolean;
  /** The largest number of characters. A longer text stays, but it cannot be sent. */
  maxLength?: number;
  /** Enter sends and Shift+Enter starts a line. With `false`, only the button and Ctrl+Enter send. */
  sendOnEnter?: boolean;
  /**
   * A suggestion that an empty field shows, in two lines or less. The right arrow key or End takes the complete text, and
   * a screen reader says all of it.
   */
  ghostText?: string | undefined;
  /** The parts of the text with a color behind them. Keep the same function between two renders. */
  marks?: (text: string) => readonly ComposerMark[];
  /**
   * For the text area itself: a `ref`, an `id`, `readOnly`, `aria-…` and handlers. `onKeyDown` gets a key first, and
   * `preventDefault()` stops the work of the composer.
   */
  textArea?: ComposerTextArea;
  /**
   * What works now, as the top edge of the field: the one mark that moves, what it does, the time, and how far it is. Then
   * the conversation needs no line for the turn that runs. Keep the same object while nothing changes.
   */
  live?: ComposerLive | undefined;
  /**
   * A question that waits for the person: a permission, a choice, a form, a password or a plan. While it is there, its buttons
   * take the place of `tools`, `end`, `bar` and the send button, and `start` and the stop button are at the start. Say in
   * `live` who asks and for what.
   */
  ask?: ComposerAsk | undefined;
  /** What is above the text, for example a quoted text. It scrolls if it is high. For a question, use `ask`. */
  above?: ReactNode;
  /** It lies over the page, for example over a conversation, so it has a larger shadow. */
  raised?: boolean;
  /**
   * The letters of the draft. In a `Conversation`, the draft has the size of the messages. `large` is for a field that is
   * alone on a page.
   */
  size?: 'medium' | 'large';
  /** How many lines the empty field has, for example 4 on a page for a new message. It grows with the text. */
  rows?: (typeof rowCounts)[number] | undefined;
  /**
   * The text and the buttons are in one line of 44 px, for example in a panel. From about 30rem, `live` is at the start of this
   * line. With a question, the text is beside the buttons if the window or the pane is low, and above them if not.
   */
  inline?: boolean;
  /** More about the stop button: what it stops, that it stops now, or why it is off. */
  stop?: ComposerStop | undefined;
  /** The files that wait, for example `FileCard`, which is small and flat here. With a file, an empty text can be sent. */
  attachments?: ReactNode;
}

/** The line below the text. */
type Line =
  | {
      field?: true | undefined;
      /** Gets the text. A composer without `value` then removes its text. */
      onSend: (text: string) => void;
      bar?: undefined;
      /** What is at the start of the line below the text. It gets narrower if the line has no room. */
      start?: ReactNode;
      /** Buttons that go into a menu if the line has no room, the last one first. */
      tools?: readonly ComposerTool[];
      /** Buttons at the end of the line, before the send button. They always keep their place. */
      end?: ReactNode;
      /** A word in the button and not the icon, for example "Answer". */
      sendLabel?: string;
    }
  | {
      field?: true | undefined;
      onSend: (text: string) => void;
      /**
       * Your own line below the text, in place of all buttons of the composer. A button with `type="submit"` in it sends.
       * Enter, a drop and a paste work as before.
       */
      bar: ReactNode;
      start?: undefined;
      tools?: undefined;
      end?: undefined;
      sendLabel?: undefined;
    }
  | {
      /**
       * There is no field for a text, for example below a conversation that takes no message. `bar` is then the line of the
       * composer, and `above` and `live` stand above it. A draft stays.
       */
      field: false;
      /** Your own line. It has the complete width. */
      bar: NonNullable<ReactNode>;
      /** Only for a button with `type="submit"` in `bar`. It gets an empty text. */
      onSend?: ((text: string) => void) | undefined;
      start?: undefined;
      tools?: undefined;
      end?: undefined;
      sendLabel?: undefined;
      // Without a text, these have nothing to do. A draft (`value`) stays for the time when the field comes back.
      ghostText?: undefined;
      inline?: undefined;
      marks?: undefined;
      maxLength?: undefined;
      placeholder?: undefined;
      rows?: undefined;
      sendOnEnter?: undefined;
      sendOptions?: undefined;
      size?: undefined;
    };

/** What the stop button says. */
export interface ComposerStop {
  /** Its name, for example "Stop turn". Without it, "Stop". */
  label?: string | undefined;
  /** The work stops now. The button takes no more press. */
  busy?: boolean | undefined;
  /** Why the person cannot stop it now. The button is then off, and says it. */
  reason?: string | undefined;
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
      /** The user can also send while an answer arrives. The stop button is then beside the send button. */
      sendWhileRunning?: boolean | undefined;
    }
  | {
      running?: false | undefined;
      onStop?: (() => void) | undefined;
      sendWhileRunning?: boolean | undefined;
    };

type Permission =
  | {
      /**
       * The complete field is off, for example in a view that takes no messages. It takes no words and no files, and it
       * cannot send. Your own buttons in it still work. If only the sending is off, use `canSend`. Together with `busy`, it
       * looks ready, so that nothing flashes while a message goes out.
       */
      disabled?: boolean | undefined;
      /** If the message can be sent. Without it, a text or a file is necessary. */
      canSend?: boolean | undefined;
      reason?: undefined;
    }
  | {
      disabled?: boolean | undefined;
      canSend: boolean;
      /** Why the user cannot send now. The button says it, and so does Enter. */
      reason: string | undefined;
    }
  | { disabled: boolean; canSend?: boolean | undefined; reason: string | undefined };

type Files =
  | {
      /** Gets the files of the button, of a drop and of a paste. Without it, the composer takes no files. */
      onFiles: (files: File[]) => void;
      /** The kinds of files that the button offers, as the `accept` attribute of an input. */
      accept?: string | undefined;
      /** Takes no files now, and says why, for example "This model reads only text". */
      filesOff?: string | undefined;
    }
  | {
      onFiles?: undefined;
      accept?: undefined;
      /** Without `onFiles`, there is no button for files. A drop and a paste of files then say why nothing happens. */
      filesOff?: string | undefined;
    };

export type ComposerProps = ComposerBase & Line & Draft & Answer & Permission & Files;

/** Where the user writes a message. */
export const Composer = withRef(function Composer(
  {
    label,
    placeholder,
    value,
    defaultValue = '',
    onValueChange,
    field: hasField = true,
    onSend,
    sendLabel,
    sendOptions,
    sendWhileRunning = false,
    running = false,
    onStop,
    stop,
    busy = false,
    disabled = false,
    canSend,
    reason,
    maxLength,
    sendOnEnter = true,
    ghostText,
    marks,
    textArea,
    onFiles,
    accept,
    filesOff,
    live,
    ask,
    above,
    raised = false,
    size,
    rows,
    inline = false,
    attachments,
    bar,
    start,
    tools,
    end,
    className,
    ...rest
  }: ComposerProps,
  ref: ForwardedRef<HTMLFormElement>,
): ReactElement {
  useScrollMark();
  const words = useChatWords();
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const [drop, setDrop] = useState(false);
  // The user tried something that is off now. The line below the text says why, until the text changes.
  const [tried, setTried] = useState<'send' | 'files' | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const { ref: givenArea = null, ...field } = textArea ?? {};
  const joinedArea = useJoinedRef(area, typeof givenArea === 'string' ? null : givenArea);
  const picker = useRef<HTMLInputElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const text = value ?? own;

  useEffect(() => watchInput(), []);
  const [byKey, setByKey] = useState(false);
  /** The person went to a different window, and comes back to the same field. */
  const away = useRef(false);

  const [foldedId, setFoldedId] = useState<string>();
  const askId = ask?.folds && live ? ask.id : undefined;
  const folded = askId !== undefined && foldedId === askId;
  const fold = useCallback(() => setFoldedId(folded ? undefined : askId), [folded, askId]);
  const guard = useAskGuard(ask?.id, ask?.draft === 'known', text, folded);
  const question = useSame(ask?.question);
  useSaidQuestion(ask, live, area);
  useSaidNote(ask, area);
  const { room, keepRoom, sentRoom, checkRoom } = useLiveRoom(
    area,
    text,
    inline && hasField && !ask && !live,
  );
  const stops = running && stop?.busy === true;
  const stoppedNow = useRef(stops);
  useEffect(() => {
    if (stops && !stoppedNow.current && area.current) announce(area.current, words.stopping);
    stoppedNow.current = stops;
  }, [stops, words.stopping]);
  const name = useMemo(() => [`${id}state`, `${id}text`] as const, [id]);
  const hidden = !hasField || ask?.field === false;
  useLeftText(hidden || folded, area);
  const tooLong = !hidden && maxLength !== undefined && text.length > maxLength;
  const written = !hasField || (!hidden && (text.trim() !== '' || Children.count(attachments) > 0));
  // A question waits for its answer, also while the work goes on.
  const stopped = running && !sendWhileRunning && !ask;
  // While the application sends, the field can be off for a moment. The complete card must not go grey for that.
  const looksOff = disabled && !busy;
  const free = !disabled && !busy && !stopped && !tooLong;
  const ready = free && (canSend ?? written);
  const why = !disabled && (canSend ?? true) ? undefined : reason;
  const ghost = text === '' && ghostText && !disabled && !field.readOnly ? ghostText : undefined;
  const options = sendOptions ?? [];

  const change = (next: string): void => {
    if (text === '') guard.startDraft();
    setOwn(next);
    setTried(null);
    onValueChange?.(next);
  };

  const send = (way: ((text: string) => void) | undefined, may = ready): void => {
    if (!may) {
      setTried('send');
      return;
    }
    // An application in JavaScript can forget it. Then the text must not go away.
    if (typeof way !== 'function') return;
    way(hidden ? '' : text);
    if (value === undefined && !hidden) setOwn('');
    sentRoom();
    area.current?.focus();
  };

  const take = (): void => {
    if (area.current && ghost !== undefined) insertText(area.current, ghost, 0, 0);
  };

  const key = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    field.onKeyDown?.(event);
    // An input method uses Enter to accept a word. Safari sends that Enter after the end of the
    // composition, and only the key code 229 shows it.
    if (event.defaultPrevented || event.nativeEvent.isComposing || event.keyCode === 229 || event.altKey) {
      return;
    }
    const strong = event.ctrlKey || event.metaKey;
    if (ghost !== undefined && !strong && !event.shiftKey) {
      const forward = isRtl(event.currentTarget) ? 'ArrowLeft' : 'ArrowRight';
      if (event.key === 'End' || event.key === forward) {
        event.preventDefault();
        take();
        return;
      }
    }
    if (event.key !== 'Enter') return;
    const [second] = options;
    let way: ((text: string) => void) | undefined;
    if (sendOnEnter) way = event.shiftKey ? undefined : strong && second ? second.onSend : onSend;
    else if (strong) way = event.shiftKey ? second?.onSend : onSend;
    if (!way) return;
    event.preventDefault();
    // A key that is held down belongs to what was here before.
    if (ask && (event.repeat || guard.refuses(event.timeStamp, text))) return;
    send(way);
  };

  /** Also to refuse it: without this, the browser would leave the page and open the file. */
  const takesDrop = Boolean(onFiles ?? filesOff);
  const attach = (files: FileList | null | undefined): boolean => {
    if (!takesDrop || !files || files.length === 0) return false;
    if (!onFiles || filesOff || disabled) setTried('files');
    else onFiles([...files]);
    return true;
  };

  const paste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    field.onPaste?.(event);
    if (event.defaultPrevented) return;
    // A picture in the clipboard is a file. A text beside it goes into the text area as always.
    if (attach(event.clipboardData.files) && !event.clipboardData.types.includes('text/plain')) {
      event.preventDefault();
    }
  };

  const over = (event: DragEvent): void => {
    if (!takesDrop || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    if (filesOff || disabled) event.dataTransfer.dropEffect = 'none';
    // The note must not ask for files if the field is off.
    setDrop(!disabled || Boolean(filesOff));
  };

  const leave = (event: DragEvent): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    // Safari does not say where the pointer goes. The note covers all, so only it can be left.
    if (cover.current && event.target !== cover.current && event.relatedTarget === null) return;
    setDrop(false);
  };

  const dropped = (event: DragEvent): void => {
    setDrop(false);
    if (attach(event.dataTransfer.files)) event.preventDefault();
  };

  // The same element, so that a key in the text does not draw the button again.
  const sendButton = useMemo(
    () =>
      sendLabel ? (
        <Button
          variant="primary"
          type="submit"
          busy={busy}
          disabled={!ready}
          round
          className="nd-composer-send nd-composer-go nd"
        >
          {sendLabel}
        </Button>
      ) : (
        <IconButton
          variant="primary"
          type="submit"
          label={words.send}
          busy={busy}
          disabled={!ready}
          round
          className="nd-composer-go nd"
        >
          <SendIcon />
        </IconButton>
      ),
    [busy, ready, sendLabel, words.send],
  );
  const sendPart = why ? (
    <Tooltip text={why} openOnPress>
      {sendButton}
    </Tooltip>
  ) : (
    sendButton
  );
  const numberText = useCountText();
  const said = guard.early ? words.newQuestion : tried === 'send' ? why : tried === 'files' ? filesOff : null;
  const count =
    maxLength !== undefined && text.length >= maxLength * 0.8 ? (
      <span className="nd-composer-count nd" aria-hidden="true" data-over={tooLong || undefined}>
        {numberText(text.length)} / {numberText(maxLength)}
      </span>
    ) : null;
  const filesButton = (
    <IconButton
      label={words.addFiles}
      // The input behind it is off all the time.
      disabled={looksOff || Boolean(filesOff)}
      onClick={() => picker.current?.click()}
    >
      <PlusIcon />
    </IconButton>
  );

  const files = onFiles ? (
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
          attach(event.currentTarget.files);
          // The same file can be selected a second time.
          event.currentTarget.value = '';
        }}
      />
      {filesOff ? (
        <Tooltip text={filesOff} openOnPress>
          {filesButton}
        </Tooltip>
      ) : (
        filesButton
      )}
    </>
  ) : null;
  const stopName = stop?.label ?? words.stop;
  const stopSays = stop?.reason ?? (stop?.busy ? words.stopping : undefined);
  const stopButton = running ? (
    <Tooltip text={stopSays ?? stopName} openOnPress={stopSays !== undefined}>
      <IconButton
        variant="secondary"
        label={stopName}
        busy={stop?.busy}
        disabled={!onStop || stop?.reason !== undefined}
        onClick={onStop}
        tone="danger"
        round
        className="nd-composer-stop nd"
      >
        <StopIcon />
      </IconButton>
    </Tooltip>
  ) : null;

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a drop of files has no keyboard form, and the button does the same
    <form
      {...rest}
      ref={ref}
      className={cx('nd-composer nd-chat', className)}
      data-drop={drop || undefined}
      data-invalid={tooLong || undefined}
      data-ask={ask && (ask.wider ? 'wider' : '')}
      data-hide={hidden ? '' : undefined}
      data-folded={folded ? '' : undefined}
      data-line={hasField || ask ? undefined : ''}
      data-rows={rowCounts.find((one) => one === rows)}
      data-raised={raised ? '' : undefined}
      data-off={looksOff ? '' : undefined}
      data-by-key={byKey ? '' : undefined}
      data-beside={inline && ask && !hidden ? '' : undefined}
      data-inline={inline && hasField && !ask ? (live || room !== undefined ? 'live' : '') : undefined}
      data-size={size === 'large' || size === 'medium' ? size : undefined}
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (guard.refuses(event.timeStamp, hidden ? '' : text)) return;
        // The application has the button that says yes, so it knows if the answer is complete.
        send(onSend, ask ? free && (canSend ?? true) : ready);
      }}
      onDragOver={over}
      onDragLeave={leave}
      onDrop={dropped}
    >
      {live ? (
        <LiveHead
          live={live}
          name={name}
          area={area}
          onEnd={inline && !ask ? keepRoom : undefined}
          // The question below shows a command completely, and a folded question takes as little room as possible.
          whole={ask !== undefined && !folded && !(live.code && given(question))}
          folded={folded}
          onFold={askId === undefined ? undefined : fold}
        />
      ) : room === undefined ? null : (
        <LiveRest width={room} />
      )}
      {(ask && given(question)) || above || attachments ? (
        // A new key says that the question is a different one, for example the next of some questions with one answer.
        <Above of={ask && `${ask.id} ${(isValidElement(question) && question.key) || ''}`}>
          {ask && given(question) ? (
            // A new question starts with nothing of the one before, for example its chosen version.
            <Question key={ask.id} area={area} guard={guard}>
              {question}
            </Question>
          ) : null}
          {above}
          {attachments ? (
            <FilesContext.Provider value="compact">
              <div className="nd-composer-files nd">{attachments}</div>
            </FilesContext.Provider>
          ) : null}
        </Above>
      ) : null}
      <ComposerField
        {...field}
        area={joinedArea}
        text={text}
        marks={marks}
        ghost={ghost}
        onTake={take}
        aria-label={label ?? words.message}
        aria-invalid={tooLong || field['aria-invalid']}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => {
          change(event.currentTarget.value);
        }}
        onFocus={(event) => {
          field.onFocus?.(event);
          if (!away.current) setByKey(focusCameByKey());
          away.current = false;
        }}
        onBlur={(event) => {
          field.onBlur?.(event);
          away.current = document.activeElement === event.currentTarget;
          checkRoom();
        }}
        onPointerDown={(event) => {
          field.onPointerDown?.(event);
          setByKey(false);
        }}
        onKeyDown={key}
        onPaste={paste}
      />
      {ask ? (
        <AskPart className="nd-composer-foot nd" area={area} of={ask.id}>
          {start || files || stopButton ? (
            <div className="nd-composer-side nd">
              {start}
              {files}
              {stopButton}
            </div>
          ) : null}
          <output className="nd-composer-why nd" data-own="">
            {said}
          </output>
          {count}
          <Answers id={id} name={live && name[0]} ask={ask} guard={guard} />
        </AskPart>
      ) : bar !== undefined ? (
        <div className="nd-composer-own nd">
          <output className="nd-composer-why nd" data-own="">
            {said}
          </output>
          {count}
          {bar}
        </div>
      ) : (
        <div className="nd-composer-bar nd">
          {files}
          {start ? <div className="nd-composer-start nd">{start}</div> : null}
          {tools?.length ? <ComposerTools tools={tools} /> : null}
          <output className="nd-composer-why nd">{said}</output>
          {count}
          {end}
          {stopButton}
          {stopped ? null : options.length > 0 ? (
            <ButtonGroup label={sendLabel ?? words.send}>
              {sendPart}
              <Menu
                align="end"
                trigger={
                  <IconButton
                    variant="primary"
                    label={words.sendOptions}
                    disabled={!ready}
                    round
                    className="nd-composer-options nd-composer-go nd"
                  >
                    <ChevronDownIcon />
                  </IconButton>
                }
              >
                {options.map((option, index) => (
                  <MenuItem
                    key={option.label}
                    aria-label={option.label}
                    onClick={() => {
                      send(option.onSend);
                    }}
                  >
                    <span className="nd-composer-option nd">{option.label}</span>
                    {index === 0 ? <Kbd>{keys(sendOnEnter)}</Kbd> : null}
                  </MenuItem>
                ))}
              </Menu>
            </ButtonGroup>
          ) : (
            sendPart
          )}
        </div>
      )}
      {drop ? (
        <div ref={cover} className="nd-composer-drop nd" data-off={filesOff ? '' : undefined}>
          {filesOff ?? words.dropFiles}
        </div>
      ) : null}
      <output className="nd-hidden nd">{tooLong ? words.tooLong : ''}</output>
    </form>
  );
});

/** The keys of the second way to send. The menu is open, so this is in a browser. */
function keys(sendOnEnter: boolean): string {
  const mac = /mac|iphone|ipad/i.test(navigator.platform);
  return [mac ? '⌘' : 'Ctrl', ...(sendOnEnter ? [] : ['Shift']), 'Enter'].join(' ');
}

function Above({ of, children }: { of: string | undefined; children: ReactNode }): ReactElement {
  const words = useChatWords();
  const asks = of !== undefined;
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(of);
  useLayoutEffect(() => {
    if (last.current === of) return;
    last.current = of;
    // The person reads a new question from its start.
    box.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [of]);
  // The keyboard must be able to scroll it.
  useScrollStop(box);
  return (
    <div
      ref={box}
      className={asks ? 'nd-composer-above nd-scroll-fade nd' : 'nd-composer-above nd'}
      role={asks ? 'group' : undefined}
      // A name in front of each field of a question says nothing. It is for the box that has the focus itself.
      data-nd-stop={asks ? words.questionDetails : ''}
    >
      <div className="nd-composer-over nd">{children}</div>
      {/* Also in a low pane, a person must know that they do not see all of the question. */}
      {asks ? <ScrollMore text lowest={80} /> : null}
    </div>
  );
}
