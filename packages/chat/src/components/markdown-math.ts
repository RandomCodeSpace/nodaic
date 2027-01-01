import type { Node } from 'mdast';
import type { CompileContext, Extension as TreeExtension, Token } from 'mdast-util-from-markdown';
import type { Code, Construct, Effects, Extension, State, TokenizeContext } from 'micromark-util-types';

// Formulas: `$$…$$`, `\(…\)` and `\[…\]` in a line, and `$$` or `\[` alone in a line above a block. One `$` is money.

declare module 'micromark-util-types' {
  interface TokenTypeMap {
    mathBlock: 'mathBlock';
    mathInline: 'mathInline';
    mathMark: 'mathMark';
    mathData: 'mathData';
  }
}

export interface MathNode extends Node {
  type: 'math';
  value: string;
  /** The text has it as a block of code. */
  isCode?: boolean;
}

export interface InlineMathNode extends Node {
  type: 'inlineMath';
  value: string;
  /** It stands in a line of its own. */
  display: boolean;
}

declare module 'mdast' {
  interface RootContentMap {
    math: MathNode;
    inlineMath: InlineMathNode;
  }
  interface PhrasingContentMap {
    inlineMath: InlineMathNode;
  }
}

const dollar = 36;
const slash = 92;
const isEnd = (code: Code): boolean => code === null || code < -2;
const isSpace = (code: Code): boolean => code === -2 || code === -1 || code === 32;

/** What ends a formula: `)`, `]`, or this many `$`. */
type Mark = ')' | ']' | number;

/** Reads the sign at the start or at the end of a formula, without its token. */
function mark(effects: Effects, wanted: Mark | undefined, ok: (found: Mark) => State, nok: State): State {
  let count = 0;
  const dollars: State = (code) => {
    if (code === dollar) {
      count += 1;
      effects.consume(code);
      return dollars;
    }
    return count > 1 && (wanted === undefined || wanted === count) ? ok(count)(code) : nok(code);
  };
  const bracket: State = (code) => {
    // `(` or `)`, `[` or `]`
    const found =
      code === (wanted === undefined ? 40 : 41) ? ')' : code === (wanted === undefined ? 91 : 93) ? ']' : 0;
    if (found === 0 || (wanted !== undefined && found !== wanted)) return nok(code);
    effects.consume(code);
    return ok(found);
  };
  return (code) => {
    if (code === dollar && typeof wanted !== 'string') return dollars(code);
    if (code !== slash || typeof wanted === 'number') return nok(code);
    effects.consume(code);
    return bracket;
  };
}

/** The end of a formula, as a part that the parser can try. */
const closing = (wanted: Mark, isBlock: boolean): Construct => ({
  partial: true,
  tokenize(effects, ok, nok) {
    const spaces: State = (code) => {
      if (isBlock && isSpace(code)) {
        effects.consume(code);
        return spaces;
      }
      if (isBlock && !isEnd(code)) return nok(code);
      effects.exit('mathMark');
      return ok(code);
    };
    return (code) => {
      effects.enter('mathMark');
      return mark(effects, wanted, () => spaces, nok)(code);
    };
  },
});

/** Texts where a formula has no end. Without this, 100,000 starts would each look for one. */
const withoutEnd = new WeakMap<TokenizeContext, Set<Mark>>();

const inline: Construct = {
  name: 'mathInline',
  // The second `$` of a sign is not a start.
  previous(code) {
    return code !== dollar || this.events.at(-1)?.[1].type === 'characterEscape';
  },
  tokenize(effects, ok, nok) {
    const failed = withoutEnd.get(this) ?? new Set();
    withoutEnd.set(this, failed);
    let wanted: Mark = 0;
    let inData = false;
    const leave = (): void => {
      if (inData) effects.exit('mathData');
      inData = false;
    };
    const done: State = (code) => {
      effects.exit('mathInline');
      return ok(code);
    };
    const take: State = (code) => {
      if (!inData) effects.enter('mathData');
      inData = true;
      effects.consume(code);
      // `\\)` is a new line and a bracket.
      return code === slash ? escaped : between;
    };
    const dollars: State = (code) => (code === dollar ? take(code) : between(code));
    const escaped: State = (code) => {
      if (code !== slash) return between(code);
      effects.consume(code);
      return between;
    };
    const between: State = (code) => {
      if (code === null) {
        failed.add(wanted);
        return nok(code);
      }
      if (isEnd(code)) {
        leave();
        effects.enter('lineEnding');
        effects.consume(code);
        effects.exit('lineEnding');
        return between;
      }
      const isMark = typeof wanted === 'number' ? code === dollar : code === slash;
      if (!isMark) return take(code);
      leave();
      return effects.attempt(closing(wanted, false), done, code === dollar ? dollars : take)(code);
    };
    return (code) => {
      effects.enter('mathInline');
      effects.enter('mathMark');
      return mark(
        effects,
        undefined,
        (found) => (next) => {
          if (failed.has(found)) return nok(next);
          wanted = found;
          effects.exit('mathMark');
          return between(next);
        },
        nok,
      )(code);
    };
  },
};

const sameContainer: Construct = {
  partial: true,
  tokenize(effects, ok, nok) {
    return (code) => {
      effects.enter('lineEnding');
      effects.consume(code);
      effects.exit('lineEnding');
      return (next) => (this.parser.lazy[this.now().line] ? nok(next) : ok(next));
    };
  },
};

const block: Construct = {
  name: 'mathBlock',
  concrete: true,
  tokenize(effects, ok, nok) {
    let wanted: Mark = 0;
    let inData = false;
    const leave = (): void => {
      if (inData) effects.exit('mathData');
      inData = false;
    };
    const done: State = (code) => {
      effects.exit('mathBlock');
      return ok(code);
    };
    const lineEnd: State = (code) =>
      code === null ? done(code) : effects.attempt(sameContainer, inLine, done)(code);
    const take: State = (code) => {
      if (!inData) effects.enter('mathData');
      inData = true;
      effects.consume(code);
      return code === slash ? escaped : code === dollar ? dollars : inLine;
    };
    const dollars: State = (code) => (code === dollar ? take(code) : inLine(code));
    const escaped: State = (code) => {
      if (code !== slash) return inLine(code);
      effects.consume(code);
      return inLine;
    };
    const inLine: State = (code) => {
      if (isEnd(code)) {
        leave();
        return lineEnd(code);
      }
      if (code !== (typeof wanted === 'number' ? dollar : slash)) return take(code);
      leave();
      return effects.attempt(closing(wanted, true), done, take)(code);
    };
    const afterMark: State = (code) => {
      if (isSpace(code)) {
        effects.consume(code);
        return afterMark;
      }
      // A `\(` is never a block.
      if (!isEnd(code) || wanted === ')') return nok(code);
      effects.exit('mathMark');
      return this.interrupt ? done(code) : lineEnd(code);
    };
    return (code) => {
      effects.enter('mathBlock');
      effects.enter('mathMark');
      return mark(
        effects,
        undefined,
        (found) => (next) => {
          // The end is `$$`, also after a longer start.
          wanted = typeof found === 'number' ? 2 : found;
          return afterMark(next);
        },
        nok,
      )(code);
    };
  },
};

/** For the parser: finds formulas. */
export const mathSyntax: Extension = {
  flow: { [dollar]: block, [slash]: block },
  text: { [dollar]: inline, [slash]: inline },
};

function valueOf(context: CompileContext): string {
  return context.resume().replaceAll(/^\s*\n|\n\s*$/g, '');
}

/** For the tree: makes a node from each formula. */
export const mathTree: TreeExtension = {
  enter: {
    mathBlock(token: Token) {
      this.enter({ type: 'math', value: '' }, token);
      this.buffer();
    },
    mathInline(token: Token) {
      this.enter({ type: 'inlineMath', value: '', display: false }, token);
      this.buffer();
    },
    mathData(token: Token) {
      this.config.enter.data?.call(this, token);
    },
  },
  exit: {
    mathData(token: Token) {
      this.config.exit.data?.call(this, token);
    },
    mathBlock(token: Token) {
      const value = valueOf(this);
      const node = this.stack.at(-1);
      if (node?.type === 'math') node.value = value;
      this.exit(token);
    },
    mathInline(token: Token) {
      const source = this.sliceSerialize(token);
      const value = valueOf(this);
      const node = this.stack.at(-1);
      if (node?.type === 'inlineMath') {
        node.value = value.trim();
        node.display = /^(?:\\\[|\${2,}[ \t]*[\r\n])/.test(source);
      }
      this.exit(token);
    },
  },
};
