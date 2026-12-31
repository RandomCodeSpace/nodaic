'use client';

import { toneOrNone, useScrollMark } from '@nodaic/ui/internal';
import { ArrowRightIcon, IconButton, type NativeProps, type Tone } from '@nodaic/ui';
import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { useChatWords } from './words.tsx';

/** A part of the text with a color behind it, for example a command or a name. */
export interface ComposerMark {
  /** The first character. */
  from: number;
  /** The character after the last one. */
  to: number;
  tone?: Tone;
}

/** What an application can give to the text area itself. The composer has the text and the design. */
export type ComposerTextArea = Omit<
  NativeProps<'textarea'>,
  | 'aria-label'
  | 'children'
  | 'className'
  | 'disabled'
  | 'maxLength'
  | 'onChange'
  | 'placeholder'
  | 'ref'
  | 'rows'
  | 'value'
> &
  Pick<ComponentProps<'textarea'>, 'ref'>;

interface FieldProps extends Omit<NativeProps<'textarea'>, 'ref' | 'value'> {
  area: (element: HTMLTextAreaElement | null) => void;
  text: string;
  marks: ((text: string) => readonly ComposerMark[]) | undefined;
  ghost: string | undefined;
  onTake: () => void;
}

/**
 * The text area is as high as its text, and the box around it scrolls. So the marks behind the text are always in the
 * correct place, also while the box scrolls.
 */
export function ComposerField({
  area,
  text,
  marks,
  ghost,
  onTake,
  placeholder,
  ...rest
}: FieldProps): ReactElement {
  useScrollMark();
  const words = useChatWords();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  useVisibleHeight(box);
  const found = useMemo(() => marks?.(text) ?? [], [marks, text]);
  const high = useSyncExternalStore(never, canFollowText, () => false);
  const hint = ghost === undefined ? undefined : `${id}ghost`;
  const about = [rest['aria-describedby'], hint].filter(Boolean).join(' ');
  return (
    <div ref={box} className="nd-composer-field nd">
      <div className="nd-composer-sheet nd" data-ghost={ghost === undefined ? undefined : ''}>
        {/* The same text. It gives the height in a browser without `field-sizing`, and it has the marks. */}
        {high && found.length === 0 ? null : (
          <div className="nd-composer-mirror nd" aria-hidden="true">
            {linesOf(text === '' && ghost === undefined ? (placeholder ?? '') : text, found)}
          </div>
        )}
        {/* It is no placeholder, because the text area would be as high as the complete suggestion. */}
        {ghost === undefined ? null : (
          <div className="nd-composer-ghost nd" aria-hidden="true">
            <span className="nd-composer-hint nd">{ghost}</span>
          </div>
        )}
        <textarea
          {...rest}
          ref={area}
          className="nd-composer-text nd"
          rows={1}
          aria-describedby={about || undefined}
          placeholder={ghost === undefined ? placeholder : undefined}
          value={text}
        />
        {ghost === undefined ? null : (
          <div className="nd-composer-take nd">
            <span id={hint} hidden className="nd-part nd">
              {words.ghostText(ghost)}
            </span>
            <IconButton
              size="tiny"
              tone="neutral"
              label={words.takeGhostText}
              // The arrow key in the field does the same, and is faster.
              title={`${words.takeGhostText} (→)`}
              aria-keyshortcuts="ArrowRight"
              onClick={onTake}
            >
              <ArrowRightIcon />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  );
}

function never(): () => void {
  return () => undefined;
}

let follows: boolean | undefined;

/** The text area has the height of its text without help. */
function canFollowText(): boolean {
  follows ??= CSS.supports('field-sizing', 'content');
  return follows;
}

/** One element for each line, so that a key changes one line and not a long text. */
function linesOf(text: string, marks: readonly ComposerMark[]): ReactNode[] {
  // A mark can be from an older text, or lie in a different one.
  const right = marks.filter(({ from, to }) => from >= 0 && to > from && from < text.length);
  right.sort((a, b) => a.from - b.from);
  let start = 0;
  let next = 0;
  return text.split('\n').map((line, index) => {
    const end = start + line.length;
    const parts: Part[] = [];
    let at = start;
    for (let mark = right[next]; mark && mark.from < end; mark = right[next]) {
      const from = Math.max(mark.from, start);
      const to = Math.min(mark.to, end);
      if (from >= at && to > from) {
        parts.push({ from: from - start, to: to - start, tone: toneOrNone(mark.tone) ?? 'info' });
        at = to;
      }
      // The rest of a long mark is in the next line.
      if (mark.to > end) break;
      next += 1;
    }
    start = end + 1;
    // oxlint-disable-next-line react/no-array-index-key -- a line has no other name
    return <Line key={index} text={line} parts={parts} />;
  });
}

type Part = Required<ComposerMark>;

const Line = memo(
  function Line({ text, parts }: { text: string; parts: readonly Part[] }): ReactElement {
    const result: ReactNode[] = [];
    let at = 0;
    for (const { from, to, tone } of parts) {
      result.push(
        text.slice(at, from),
        <span key={from} className="nd-composer-mark nd" data-tone={tone}>
          {text.slice(from, to)}
        </span>,
      );
      at = to;
    }
    return (
      <div className="nd-composer-line nd">
        {result}
        {text.slice(at) || '\u200B'}
      </div>
    );
  },
  (before, after) =>
    before.text === after.text &&
    before.parts.length === after.parts.length &&
    before.parts.every((part, index) => {
      const other = after.parts[index];
      return part.from === other?.from && part.to === other.to && part.tone === other.tone;
    }),
);

/** The keyboard of a phone makes only the visual part of the window smaller, and CSS does not know it. */
function useVisibleHeight(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return undefined;
    const update = (): void => {
      // With two fingers, the user also makes this part smaller. That is no keyboard.
      const height = Math.round(view.height * view.scale);
      const full = document.documentElement.clientHeight;
      // The part above the text has a largest height too.
      const composer = box.current?.parentElement;
      if (height < full - 1) composer?.style.setProperty('--nd-composer-view', `${String(height)}px`);
      else composer?.style.removeProperty('--nd-composer-view');
    };
    update();
    view.addEventListener('resize', update);
    return () => view.removeEventListener('resize', update);
  }, [box]);
}
