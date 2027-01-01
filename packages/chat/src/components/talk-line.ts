// The newest line of a text that grows, for example the output of a command. Lines can come ten times a second.
import type { TextSource } from '@nodaic/ui';

/** A new line comes to the page so often at most, in milliseconds. Nobody can read more. */
const pace = 200;
/** Only so many letters at the end of the text are looked at. */
const most = 4000;

/** The last line with something in it. A program writes its progress again and again after a `\r`. */
export function lastLine(text: string): string {
  const end = text.slice(-most).trimEnd();
  return end.slice(Math.max(end.lastIndexOf('\n'), end.lastIndexOf('\r')) + 1).trimStart();
}

/** Gives the newest line now, and each time it changes. Returns how to stop. */
export function watchLine(source: TextSource, show: (line: string) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = -Infinity;
  const write = (): void => {
    timer = undefined;
    last = performance.now();
    show(lastLine(source.read()));
  };
  write();
  const stop = source.watch(() => {
    timer ??= setTimeout(write, Math.max(last + pace - performance.now(), 0));
  });
  return () => {
    clearTimeout(timer);
    stop();
  };
}
