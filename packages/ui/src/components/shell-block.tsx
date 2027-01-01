'use client';

import { memo, useRef, type ForwardedRef, type ReactElement } from 'react';
import { heightOf, linesIn, useCut } from './code-cut.ts';
import { Part, parts, useFollow, whole } from './code-text.tsx';
import { CopyButton } from './copy-button.tsx';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { Dot } from './dot.tsx';
import { terminalText } from './terminal-text.ts';
import { useScrollStop } from './use-scroll-stop.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface ShellEntry {
  /** What a person types, without the `$`. It can have some lines. */
  command: string;
  /** What the command wrote. It can grow, and it can have the codes of a terminal: nobody sees them. */
  output?: string | undefined;
}

export interface ShellBlockProps extends Omit<NativeProps<'div'>, 'children'> {
  /** The commands in their order. A new command comes at the end. */
  entries: readonly ShellEntry[];
  /** What the session is, for a screen reader, for example "The build". */
  label?: string;
  /** The last command still runs. Moving points stand in the place of its `$`, so nothing moves when it ends. */
  running?: boolean;
  /**
   * The largest height, about 8, 16 or 32 lines. Then the block scrolls. If only some more lines had no room, it shows all of
   * them.
   */
  height?: 'small' | 'medium' | 'large';
  /** A button below the session copies all commands, each one on its own line. It shows from two commands on. */
  copyAll?: boolean;
  /** As wide as its content, and never wider than its place. */
  fit?: boolean;
  /** Keeps the newest line in view while the output grows. If a person scrolls up, the block stays there. */
  follow?: boolean;
}

/** A session in a shell: commands with their output in one block. Each command has a button that copies it. */
export const ShellBlock = withRef(function ShellBlock(
  {
    entries,
    label,
    running = false,
    height,
    copyAll = false,
    fit = false,
    follow = false,
    className,
    ...rest
  }: ShellBlockProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const words = useWords();
  const scroll = useRef<HTMLDivElement>(null);
  const most = heightOf(height);
  let [lines, letters] = [0, 0];
  if (most)
    for (const { command, output } of entries) {
      // The space above and below an entry is 0.875rem.
      lines += linesIn(command) + (output ? linesIn(output) : 0) + 0.66;
      letters += command.length + (output?.length ?? 0);
    }
  const cut = useCut(scroll, most, { lines, letters });
  useScrollStop(scroll);
  useFollow(scroll, follow);
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-shell-block', className)}
      data-fit={fit ? '' : undefined}
      data-height={most}
      data-cut={cut}
    >
      <div ref={scroll} className="nd-shell-scroll nd">
        {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points */}
        <ul role="list" className="nd-shell-list nd" dir="ltr" aria-label={label || words.shellBlock}>
          {entries.map(({ command, output }, at) => (
            <Entry
              // oxlint-disable-next-line react/no-array-index-key -- a command is identified by its place
              key={at}
              command={command}
              output={output}
              running={running && at === entries.length - 1}
            />
          ))}
        </ul>
      </div>
      {copyAll && entries.length > 1 ? (
        <div className="nd-shell-foot nd">
          <CopyButton
            showLabel
            variant="quiet"
            tone="neutral"
            size="small"
            label={words.copyCommands}
            text={() => entries.map(({ command }) => command).join('\n')}
          />
        </div>
      ) : null}
    </div>
  );
});

interface EntryProps {
  command: string;
  output: string | undefined;
  running: boolean;
}

/** The first words of a command, for the name of its button. */
function nameOf(command: string): string {
  const line = command.trim().split('\n', 1)[0] ?? '';
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line;
}

/** While the last output grows, the entries before it do not draw again. */
const Entry = memo(function Entry({ command, output, running }: EntryProps): ReactElement {
  const words = useWords();
  return (
    <li className="nd-shell-entry nd" data-running={running ? '' : undefined}>
      {running ? <Dot tone="work" label={words.commandRuns} className="nd-shell-run nd" /> : null}
      <pre className="nd-shell-command nd">
        <code className="nd-shell-text nd">{whole([{ text: command }])}</code>
      </pre>
      <CopyButton
        size="small"
        label={words.copyCommand(nameOf(command))}
        text={command}
        className="nd-shell-copy nd"
      />
      {output ? (
        <pre className="nd-shell-output nd">
          <samp className="nd-shell-text nd">
            {/* A line break at the end is no line. */}
            {parts(terminalText(output.replace(/\n$/, ''))).map((text, at) => (
              // oxlint-disable-next-line react/no-array-index-key -- a part is identified by its place
              <Part key={at} text={text} wrap={false} />
            ))}
          </samp>
        </pre>
      ) : null}
    </li>
  );
});
