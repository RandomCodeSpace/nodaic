'use client';
import { useEffect, useState, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface CodeToken {
  text: string;
  tone?: Tone;
}
export interface CodeBlockProps extends Omit<NativeProps<'figure'>, 'children'> {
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
  const [result, setResult] = useState({ id: 0, text: '' });
  useEffect(() => {
    if (!result.text) return undefined;
    const timer = setTimeout(() => setResult({ id: result.id, text: '' }), 2000);
    return () => clearTimeout(timer);
  }, [result]);
  function announce(text: string): void {
    setResult((old) => ({ id: old.id + 1, text }));
  }
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(
        lines.map((line) => line.map((token) => token.text).join('')).join('\n'),
      );
      announce(words.copied);
    } catch {
      announce(words.copyFailed);
    }
  }
  return (
    <figure {...rest} ref={ref} className={cx('nd-code-block', className)}>
      <figcaption className="nd-code-head">
        {title}
        <button type="button" className="nd-button" data-variant="quiet" onClick={() => void copy()}>
          <span className="nd-part" aria-hidden="true">
            {result.text || words.copy}
          </span>
          <span className="nd-hidden">{words.copy}</span>
        </button>
        <output className="nd-hidden">
          {result.text ? (
            <span className="nd-part" key={result.id}>
              {result.text}
            </span>
          ) : null}
        </output>
      </figcaption>
      <pre
        className="nd-part"
        dir="ltr"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
        tabIndex={0}
        aria-label={title || words.codeBlock}
      >
        <code className="nd-part">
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
