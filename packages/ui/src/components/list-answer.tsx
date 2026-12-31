'use client';

import { useId, useRef, type ReactElement } from 'react';
import { AnswerLine, useSaidAnswer, type Answer } from './answer.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

/** What happened to the last change in a `ListItem`. It finds the title and the buttons itself, so a list has no script without it. */
export function ItemAnswer({ answer }: { answer: Answer | null }): ReactElement {
  const words = useWords();
  const id = useId();
  const own = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLElement>(null);
  const buttons = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const row = own.current?.parentElement;
    title.current = row?.querySelector<HTMLElement>('.nd-list-title') ?? null;
    buttons.current = row?.querySelector<HTMLElement>('.nd-list-actions') ?? null;
    if (title.current) title.current.id ||= `${id}title`;
  });
  useSaidAnswer(answer, title);
  const lasts = answer?.kind === 'refused' || answer?.kind === 'locked';
  return (
    <div
      ref={own}
      className="nd-list-answer nd"
      data-lasts={lasts ? '' : undefined}
      data-room={words.saved + words.undo}
    >
      {answer ? (
        <AnswerLine answer={answer} id={`${id}answer`} labelId={`${id}title`} control={buttons} />
      ) : null}
    </div>
  );
}
