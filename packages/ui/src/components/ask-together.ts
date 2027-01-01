import { flushSync } from 'react-dom';

/** What a part wants to know about its size. The answer is a change, or nothing. */
export type Question = () => (() => void) | undefined;

interface Asked {
  question: Question;
  prepare: (() => () => void) | undefined;
}

let questions: Asked[] = [];

/**
 * Asks after the complete drawing and before the picture. Each question alone would make the browser do a layout. `prepare`
 * changes the page for the question, and gives what changes it back.
 */
export function askTogether(question: Question, prepare?: () => () => void): void {
  questions.push({ question, prepare });
  if (questions.length > 1) return;
  queueMicrotask(() => {
    const all = questions;
    questions = [];
    const undo = all.flatMap((one) => one.prepare?.() ?? []);
    const changes = all.flatMap((one) => one.question() ?? []);
    for (const back of undo) back();
    if (changes.length > 0)
      flushSync(() => {
        for (const change of changes) change();
      });
  });
}
