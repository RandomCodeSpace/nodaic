'use client';

import { memo, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { heightOf, linesIn, useCut } from './code-cut.ts';
import { Part, parts, useFollow, whole } from './code-text.tsx';
import { drawToken as draw, type CodeToken } from './code-token.tsx';
import { CopyButton } from './copy-button.tsx';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useScrollStop } from './use-scroll-stop.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export type { CodeKind, CodeToken } from './code-token.tsx';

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
  /** Without it, the copy button shows only at the pointer or the focus. A touch screen always shows it. */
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
  /**
   * The largest height, about 8, 16 or 32 lines. Then the block scrolls. If only some more lines had no room, it shows all of
   * them.
   */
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
    copy = 'hover',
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
  useScrollMark();
  const words = useWords();
  const scroll = useRef<HTMLPreElement>(null);
  const most = heightOf(height);
  const cut = useCut(scroll, most, contentOf(code, wrap !== false));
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
      data-height={most}
      data-cut={cut}
      data-digits={lineNumbers ? digitsOf(code) : undefined}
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
        <code className="nd-code-tokens nd">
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

type CodeLine = string | readonly CodeToken[];

function linesOf(code: CodeBlockProps['code']): readonly CodeLine[] {
  return typeof code === 'string' ? code.split('\n') : code;
}

/** One more line for the space above and below the text. */
function contentOf(code: CodeBlockProps['code'], wraps: boolean): { lines: number; letters?: number } {
  if (typeof code === 'string') return { lines: linesIn(code) + 0.9, ...(wraps && { letters: code.length }) };
  let letters = 0;
  if (wraps) for (const line of code) for (const { text } of line) letters += text.length;
  return { lines: code.length + 0.9, ...(wraps && { letters }) };
}

/** How many digits the largest line number has, from 2 to 5, so that all code starts at one place. */
function digitsOf(code: CodeBlockProps['code']): number {
  const lines = typeof code === 'string' ? linesIn(code) : code.length;
  return Math.min(5, Math.max(2, String(lines).length));
}

function textOf(code: CodeBlockProps['code']): string {
  if (typeof code === 'string') return code;
  return code.map((line) => line.map((token) => token.text).join('')).join('\n');
}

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
