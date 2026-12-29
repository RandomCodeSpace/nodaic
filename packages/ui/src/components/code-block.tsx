'use client';
import { useState, type ComponentProps, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface CodeToken {
  text: string;
  tone?: Tone;
}
export interface CodeBlockProps extends Omit<ComponentProps<'figure'>, 'children'> {
  /** One text, or lines of tokens with a tone each. */
  code: string | readonly (readonly CodeToken[])[];
  lineNumbers?: boolean;
  /** The lines with a mark. Line numbers start at one. */
  marked?: readonly number[];
}
export const CodeBlock = withRef(function CodeBlock(
  { code, title, lineNumbers, marked, className, ...rest }: CodeBlockProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = useWords();
  const lines = typeof code === 'string' ? code.split('\n').map((text): CodeToken[] => [{ text }]) : code;
  const [result, setResult] = useState('');
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        lines.map((line) => line.map((token) => token.text).join('')).join('\n'),
      );
      setResult(words.copied);
    } catch {
      setResult(words.copyFailed);
    }
  }
  return (
    <figure {...rest} ref={ref} className={cx('nd-code-block', className)}>
      <figcaption className="nd-code-head">
        {title}
        <button
          type="button"
          className="nd-button"
          data-variant="quiet"
          onBlur={() => setResult('')}
          onClick={() => void copy()}
        >
          <span aria-live="polite">{result || words.copy}</span>
        </button>
      </figcaption>
      <pre
        dir="ltr"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
        tabIndex={0}
        aria-label={title || words.codeBlock}
      >
        <code>
          {lines.map((line, i) => (
            // oxlint-disable-next-line react/no-array-index-key -- a line is identified by its number
            <span className="nd-code-line" key={i} data-marked={marked?.includes(i + 1) || undefined}>
              {lineNumbers ? (
                <span aria-hidden="true" className="nd-line-number">
                  {i + 1}
                </span>
              ) : null}
              {line.map(({ text, tone }, j) => (
                // oxlint-disable-next-line react/no-array-index-key -- tokens have only a position
                <span key={j} data-tone={tone}>
                  {text}
                </span>
              ))}
              {i < lines.length - 1 ? '\n' : null}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
});
