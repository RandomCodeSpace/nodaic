/** A long text that lives outside of the state of React, so that a new word draws only what shows this text. */
export interface TextSource {
  /** The complete text now. */
  read: () => string;
  /** False after the last piece. */
  growing: () => boolean;
  /** Calls `change` after each piece and after the end. Returns how to stop. */
  watch: (change: () => void) => () => void;
}

/** Many texts, each one with the id that the application has for it. */
export interface Texts {
  /** A new piece at the end. Call it for each event of the server: the page draws at its own pace. */
  append: (id: string, part: string) => void;
  /** The complete text, for example after a new connection. It can still grow after that. */
  set: (id: string, text: string) => void;
  /** The text is complete. */
  end: (id: string) => void;
  /** Forgets the text. A part of the page that still shows it keeps what it has. */
  delete: (id: string) => void;
  /** The source for one text. It is always the same object for one id, also before the first piece. */
  of: (id: string) => TextSource;
}

class Source implements TextSource {
  #text = '';
  /** The pieces since the last `read`. To join them each time would copy a long answer again and again. */
  #parts: string[] = [];
  #growing = true;
  readonly #watchers = new Set<() => void>();

  readonly read = (): string => {
    if (this.#parts.length > 0) {
      this.#text += this.#parts.join('');
      this.#parts = [];
    }
    return this.#text;
  };

  readonly growing = (): boolean => this.#growing;

  readonly watch = (change: () => void): (() => void) => {
    // A function can watch two times, so each call has an entry of its own.
    const own = (): void => change();
    this.#watchers.add(own);
    return () => void this.#watchers.delete(own);
  };

  append(part: string): void {
    if (part === '') return;
    this.#parts.push(part);
    this.#growing = true;
    this.#tell();
  }

  set(text: string): void {
    if (this.read() === text) return;
    this.#text = text;
    this.#tell();
  }

  end(): void {
    if (!this.#growing) return;
    this.#growing = false;
    this.#tell();
  }

  #tell(): void {
    for (const change of this.#watchers) change();
  }
}

/**
 * Texts that grow, for example the answers of an assistant. Give `texts.of(id)` to each part that takes a `TextSource`, and
 * call `append` for each piece from the server. Keep only "this answer is there" in the state of your application.
 */
export function createTexts(): Texts {
  const sources = new Map<string, Source>();
  const of = (id: string): Source => {
    const source = sources.get(id) ?? new Source();
    sources.set(id, source);
    return source;
  };
  return {
    append: (id, part) => of(id).append(part),
    set: (id, text) => of(id).set(text),
    end: (id) => of(id).end(),
    delete: (id) => void sources.delete(id),
    of,
  };
}
