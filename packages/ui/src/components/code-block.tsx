'use client';

import { memo, useRef, type ForwardedRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { CopyButton } from './copy-button.tsx';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import type { Tone } from './tone.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useScrollStop } from './use-scroll-stop.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** What a part of the code is. The look has a color for each. */
export type CodeKind =
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  /** A type or a function */
  | 'name'
  | 'heading'
  | 'added'
  | 'removed';

export type CodeToken = { text: string } & (
  | { tone?: Tone; kind?: never }
  /** What your highlighter found. */
  | { kind?: CodeKind; tone?: never }
);

interface CodeBlockBase extends Omit<NativeProps<'figure'>, 'children' | 'title'> {
  /** One text, or lines of tokens with a tone or a kind each. A line that keeps its array does not draw again. */
  code: string | readonly (readonly CodeToken[])[];
  /** Things at the end of the title line, for example a `Tag`. */
  aside?: ReactNode;
  lineNumbers?: boolean;
  /** The lines with a mark. Line numbers start at one. */
  marked?: readonly number[];
  /** `quiet` has no edge and no shadow, for example for a command in a card. */
  variant?: 'panel' | 'quiet';
  /** `hover` shows the copy button only at the pointer or the focus. A touch screen always shows it. */
  copy?: 'always' | 'hover' | 'none';
  /** The name of the copy button, for example "Copy the command pnpm build". Use it if a page has some blocks. */
  copyLabel?: string;
  /** What the button copies, if this is different from what the block shows. */
  copyText?: string;
  /**
   * Breaks long lines. With `true`, it breaks only at spaces and a longer word scrolls, because a break in `rm -f` changes
   * how a person reads it. `anywhere` is for an output: nothing scrolls to the side.
   */
  wrap?: boolean | 'anywhere';
  /** The largest height, about 8, 16 or 32 lines. Then the block scrolls. */
  height?: 'small' | 'medium' | 'large';
  /** Keeps the newest line in view while the text grows. If a person scrolls up, the block stays there. */
  follow?: boolean;
  /** The block is as wide as its content. */
  fit?: boolean;
}

/** The code has a name for a screen reader: the visible title, or a `label`. */
type CodeName =
  | {
      /** Above the code. It is also the name of the code. */
      title?: string | undefined;
      label?: never;
    }
  | {
      title?: undefined;
      /** The name of the code for a screen reader, if there is no visible title. Without both, it is "Code". */
      label: string | undefined;
    };

export type CodeBlockProps = CodeBlockBase & CodeName;

/** Lines of code or of a log. */
export const CodeBlock = withRef(function CodeBlock(
  {
    code,
    title,
    label,
    aside,
    lineNumbers = false,
    marked,
    variant = 'panel',
    copy = 'always',
    copyLabel,
    copyText,
    wrap = false,
    height,
    follow = false,
    fit = false,
    className,
    ...rest
  }: CodeBlockProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  const scroll = useRef<HTMLPreElement>(null);
  useScrollStop(scroll);
  useFollow(scroll, follow);
  const button =
    copy === 'none' ? null : (
      <CopyButton size="small" label={copyLabel} text={copyText ?? (() => textOf(code))} />
    );
  const head = Boolean(title) || (aside !== undefined && aside !== null);
  return (
    <figure
      {...rest}
      ref={ref}
      className={cx('nd-code-block', className)}
      data-variant={variant === 'quiet' ? 'quiet' : undefined}
      data-copy={copy === 'hover' ? 'hover' : undefined}
      data-wrap={wrap === false ? undefined : wrap === 'anywhere' ? 'anywhere' : 'words'}
      data-height={height && oneOf(height, ['small', 'medium', 'large'], 'medium')}
      data-fit={fit ? '' : undefined}
    >
      {head ? (
        <figcaption className="nd-code-head nd">
          <span className="nd-code-title nd">{title}</span>
          {aside}
          {button}
        </figcaption>
      ) : null}
      <pre
        ref={scroll}
        className="nd-part nd"
        dir="ltr"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- only `pre` keeps the spaces, and a name needs a role
        role="group"
        aria-label={title || label || words.codeBlock}
      >
        <code className="nd-part nd">
          {typeof code === 'string' && !lineNumbers && !marked?.length
            ? parts(code).map((text, at) => (
                // oxlint-disable-next-line react/no-array-index-key -- a part is identified by its place
                <Part key={at} text={text} wrap={wrap === true} />
              ))
            : linesOf(code).map((line, at, all) => (
                <Line
                  // oxlint-disable-next-line react/no-array-index-key -- a line is identified by its number
                  key={at}
                  line={line}
                  number={lineNumbers ? at + 1 : undefined}
                  marked={marked?.includes(at + 1) ?? false}
                  last={at === all.length - 1}
                  wrap={wrap === true}
                />
              ))}
        </code>
      </pre>
      {head || !button ? null : <div className="nd-code-corner nd">{button}</div>}
    </figure>
  );
});

/**
 * Holds the end of the box while its content grows. It compares the position with the height before the change, so it
 * needs no scroll event, and a scroll up counts at once.
 */
function useFollow(box: RefObject<HTMLElement | null>, active: boolean): void {
  const before = useRef(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (!active || !element) return;
    if (element.scrollTop + element.clientHeight >= before.current - 8)
      element.scrollTo({ top: element.scrollHeight, behavior: 'instant' });
    before.current = element.scrollHeight;
  });
}

type CodeLine = string | readonly CodeToken[];

function linesOf(code: CodeBlockProps['code']): readonly CodeLine[] {
  return typeof code === 'string' ? code.split('\n') : code;
}

function textOf(code: CodeBlockProps['code']): string {
  if (typeof code === 'string') return code;
  return code.map((line) => line.map((token) => token.text).join('')).join('\n');
}

const size = 100;

/** A long text in parts of 100 lines. While a log grows, only its last part draws again. */
function parts(code: string): string[] {
  const lines = code.split('\n');
  const result: string[] = [];
  for (let at = 0; at < lines.length; at += size) result.push(lines.slice(at, at + size).join('\n'));
  return result;
}

const Part = memo(function Part({ text, wrap }: { text: string; wrap: boolean }): ReactElement {
  return <span className="nd-code-part nd">{wrap ? whole([{ text }]) : text}</span>;
});

interface LineProps {
  line: CodeLine;
  number: number | undefined;
  marked: boolean;
  last: boolean;
  wrap: boolean;
}

const Line = memo(function Line({ line, number, marked, last, wrap }: LineProps): ReactElement {
  const tokens = typeof line === 'string' ? [{ text: line }] : line;
  return (
    <span className="nd-code-line nd" data-marked={marked || undefined}>
      {number === undefined ? null : (
        <span aria-hidden="true" className="nd-line-number nd">
          {number}
        </span>
      )}
      {wrap ? whole(tokens) : tokens.map(draw)}
      {last ? null : '\n'}
    </span>
  );
});

function draw({ text, tone, kind }: CodeToken, key: number): ReactNode {
  if (tone === undefined && kind === undefined) return text;
  return (
    <span key={key} data-tone={tone} data-kind={kind}>
      {text}
    </span>
  );
}

/**
 * A browser breaks a line also after the hyphen of `-f`. So each word with such a sign goes into an element that does
 * not break. A word can have some tokens.
 */
function whole(tokens: readonly CodeToken[]): ReactNode[] {
  const result: ReactNode[] = [];
  let word: CodeToken[] = [];
  let free: CodeToken[] = [];
  const add = (list: CodeToken[], token: CodeToken, text: string): void => {
    const last = list.at(-1);
    if (last && last.tone === token.tone && last.kind === token.kind) last.text += text;
    else list.push({ ...token, text });
  };
  const end = (): void => {
    if (word.some(({ text }) => /\W/.test(text))) {
      result.push(...free.map((token, at) => draw(token, result.length + at)));
      free = [];
      result.push(
        <span key={result.length} className="nd-code-word nd">
          {word.map(draw)}
        </span>,
      );
    } else for (const token of word) add(free, token, token.text);
    word = [];
  };
  for (const token of tokens)
    for (const [text] of token.text.matchAll(/\s+|\S+/g)) {
      if (/\S/.test(text)) add(word, token, text);
      else {
        end();
        add(free, token, text);
      }
    }
  end();
  result.push(...free.map((token, at) => draw(token, result.length + at)));
  return result;
}
