'use client';

import { Prose, useText, type ProseProps, type TextSource } from '@nodaic/ui';
import { useJoinedRef } from '@nodaic/ui/internal';
import {
  forwardRef,
  useRef,
  useState,
  type ForwardedRef,
  type ForwardRefExoticComponent,
  type MouseEvent,
  type ReactElement,
} from 'react';
import { cut, cutter, type MarkdownBlock } from './markdown-cut.ts';
import { guess } from './markdown-guess.ts';
import { seenWords } from './markdown-seen.ts';
import type { TextBlock, TextFormat } from './text-format.ts';
import { blockWith, goTo, hasPlace, isOwnLink } from './markdown-block.tsx';
import { MarkdownBorder } from './markdown-border.tsx';
import { hasForm, type MarkdownForms } from './markdown-forms.ts';
import { lineWith, lineWords } from './markdown-line.tsx';
import type { PartsWanted } from './markdown-parts.ts';
import { withoutFormulas } from './markdown-tree.ts';
import { mostBlocks, useNear } from './markdown-near.ts';
import { MarkdownProvider, useRules, type MarkdownRules } from './markdown-rules.tsx';

/** Markdown as a `TextFormat`, also for one line. */
export type MarkdownFormat = Required<TextFormat>;

const partsOf = (forms: MarkdownForms | undefined): PartsWanted => ({
  index: hasForm(forms, 'index'),
  lead: hasForm(forms, 'lead'),
  points: hasForm(forms, 'points'),
});

const bareWords = (block: TextBlock): string =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
  seenWords(withoutFormulas(block as MarkdownBlock));

/** Markdown with rules of its own, for a part that takes a `TextFormat`. Call it outside of your components. */
export function markdownWith(rules?: MarkdownRules): MarkdownFormat {
  const Line = lineWith(rules);
  const wanted = partsOf(rules?.forms);
  return {
    // A provider can still want what these rules do not say.
    cut: rules?.forms === undefined ? cut : (text, growing, last) => cut(text, growing, last, wanted),
    guess,
    words: hasForm(rules?.forms, 'formulas') ? seenWords : bareWords,
    has: hasPlace,
    Block: blockWith(rules),
    line: (text, about, inButton) => <Line text={text} about={about} inButton={inButton} />,
    lineWords,
  };
}

/** Markdown for a part that takes a `TextFormat`. It has the rules of `MarkdownProvider`. */
export const markdown: MarkdownFormat = /* @__PURE__ */ markdownWith();

const Block = /* @__PURE__ */ blockWith();

export type MarkdownProps = ProseProps & {
  children?: never;
  /** The complete text until now, or a text of `createTexts`, which grows without a new drawing of your component. */
  text: string | TextSource;
  /** More of the text comes. A `TextSource` says it itself. */
  growing?: boolean;
  /** For this text, in front of the ones of `MarkdownProvider` */
  rules?: MarkdownRules;
  /** What the text belongs to, for example an answer. The rules get it as `entry`. */
  about?: unknown;
};

/**
 * Shows a Markdown text, also while it grows. HTML in the text stays a text, and no picture loads without a rule of your
 * application, so the text can come from a program that you do not trust.
 */
// Not `withRef`: it takes `rules` away, which is also an old attribute of a table. `Prose` has it for all others.
export const Markdown: ForwardRefExoticComponent<MarkdownProps> = forwardRef(function Markdown(
  { text, growing = false, rules, about, compact = true, onClick, ...rest }: MarkdownProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const shown = useText(text);
  const [cutNext] = useState(cutter);
  const all = useRules(rules);
  const { blocks } = cutNext(
    shown.text,
    typeof text === 'string' ? growing : shown.growing,
    partsOf(all.forms),
  );
  const near = useNear(root, blocks);
  const isLong = blocks.length > mostBlocks;
  const content = (
    <Prose
      {...rest}
      ref={joined}
      compact={compact}
      onClick={(event: MouseEvent<HTMLDivElement>) => {
        onClick?.(event);
        const { target } = event;
        const link = target instanceof Element ? target.closest('a') : null;
        if (!isLong || event.defaultPrevented || !link || !isOwnLink(link)) return;
        // The place is not on the page yet.
        near.showAll();
        goTo(event);
      }}
    >
      {isLong ? <div key="above" ref={near.above} className="nd-markdown-far nd" aria-hidden="true" /> : null}
      {blocks.slice(near.from, near.to).map((block) => (
        <MarkdownBorder key={block.at} isBlock of={[block, all]}>
          <Block block={block} about={about} />
        </MarkdownBorder>
      ))}
      {isLong ? <div key="below" ref={near.below} className="nd-markdown-far nd" aria-hidden="true" /> : null}
    </Prose>
  );
  return rules ? <MarkdownProvider rules={rules}>{content}</MarkdownProvider> : content;
});
