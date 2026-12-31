// The answers that grow. A new piece of an answer changes only its last block, and the list draws again only when a block
// is complete.
import type { TextSource } from '@nodaic/ui';
import { shownText, watchText } from '@nodaic/ui/internal';
import type { Tail, Words } from './talk-plan.ts';
import type { TextBlock, TextCut, TextFormat } from './text-format.ts';

interface Live {
  text: string;
  growing: boolean;
  words: Words;
  tail: OwnTail;
}

interface OwnTail extends Tail {
  set: (block: TextBlock) => void;
}

function tailOf(first: TextBlock): OwnTail {
  let block = first;
  const parts = new Set<() => void>();
  return {
    read: () => block,
    watch: (change) => {
      parts.add(change);
      return () => void parts.delete(change);
    },
    set: (next) => {
      if (next === block) return;
      block = next;
      for (const change of parts) change();
    },
  };
}

const none: TextBlock = { text: '' };

/** So many letters stay cut for the next visit. */
const mostLetters = 4_000_000;

/** The complete texts of one format, with the newest one at the end. */
class Known {
  readonly #texts = new Map<string, Words>();
  #letters = 0;

  of(format: TextFormat, text: string): Words {
    const known = this.#texts.get(text);
    const words = known ?? { cut: format.cut(text, false) };
    if (known) this.#texts.delete(text);
    else this.#letters += text.length;
    this.#texts.set(text, words);
    for (const old of this.#texts.keys()) {
      if (this.#letters <= mostLetters || old === text) break;
      this.#texts.delete(old);
      this.#letters -= old.length;
    }
    return words;
  }
}
const known = new WeakMap<TextFormat, Known>();

/** The parts of a complete text. All conversations share them, so a conversation that comes back needs no parser. */
export function wordsOf(format: TextFormat, text: string): Words {
  const texts = known.get(format) ?? new Known();
  known.set(format, texts);
  return texts.of(format, text);
}

export interface LiveWords {
  /** The words of an answer as the page shows them now. */
  of: (text: string | TextSource) => Words;
  /** Watches these sources, and no others. */
  watch: (sources: ReadonlySet<TextSource>, events: LiveEvents) => void;
  stop: () => void;
}

export interface LiveEvents {
  /** The list needs a new plan. */
  changed: () => void;
  /** An answer that grew has its end. */
  complete: (text: string) => void;
}

export function liveWords(format: TextFormat): LiveWords {
  /** A source stays cut while the list has it. */
  const lives = new WeakMap<TextSource, Live>();
  const stops = new Map<TextSource, () => void>();

  const cut = (source: TextSource): { live: Live; isNew: boolean } => {
    const { text, growing } = shownText(source);
    const last = lives.get(source);
    if (last && last.text === text && last.growing === growing) return { live: last, isNew: false };
    const next: TextCut = format.cut(text, growing, last?.words.cut);
    const end = next.blocks.at(-1) ?? none;
    // The list has a block for each one of the last cut, so only another number of them is a change for it.
    const same = last !== undefined && growing && last.words.cut.blocks.length === next.blocks.length;
    const tail = same ? last.tail : tailOf(end);
    const words = growing ? { cut: next, tail } : { cut: next };
    const live = { text, growing, words, tail };
    lives.set(source, live);
    if (same) tail.set(end);
    return { live, isNew: !same };
  };

  return {
    of: (text) => (typeof text === 'string' ? wordsOf(format, text) : cut(text).live.words),
    watch: (sources, { changed, complete }) => {
      for (const [source, stop] of stops) {
        if (sources.has(source)) continue;
        stop();
        stops.delete(source);
      }
      for (const source of sources) {
        if (stops.has(source)) continue;
        const stop = watchText(source, () => {
          const grew = lives.get(source)?.growing ?? false;
          const { live, isNew } = cut(source);
          if (isNew) changed();
          if (grew && !live.growing) complete(live.text);
        });
        stops.set(source, stop);
      }
    },
    stop: () => {
      for (const stop of stops.values()) stop();
      stops.clear();
    },
  };
}
