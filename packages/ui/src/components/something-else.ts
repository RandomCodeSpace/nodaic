import { onPage, onPageAll } from './page-events.ts';

/** With these alone, a person does nothing yet. A screen reader also uses them to stop its voice. */
const alone = new Set(['Alt', 'AltGraph', 'CapsLock', 'Control', 'Fn', 'Meta', 'NumLock', 'Shift']);

/**
 * Runs `run` when a person does something else while a part waits for its code: a key, a text, a press or a step of the wheel,
 * also in a frame or a different window. A part that opened after that would take the next keys, and `Enter` could run its action. A second press
 * on the same button comes here too, and then it asks for the part again. The result ends this.
 */
export function onSomethingElse(run: () => void): () => void {
  const ends = [
    onPageAll(['pointerdown', 'input', 'wheel'], run, 'first'),
    // A key that a person holds down started before the wait.
    onPage(
      'keydown',
      ({ key, repeat }) => {
        if (!repeat && !alone.has(key)) run();
      },
      'first',
    ),
    onPage(
      'blur',
      ({ target }) => {
        if (target === window) run();
      },
      'first',
    ),
  ];
  return () => {
    for (const end of ends) end();
  };
}
