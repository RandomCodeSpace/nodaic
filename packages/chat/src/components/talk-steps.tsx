'use client';

import { useMenu, type ItemAction } from '@nodaic/ui';
import { keepSame, RowTools } from '@nodaic/ui/internal';
import { useMemo, useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { plainText } from './plain-text.tsx';
import type { StepHead, StepScale } from './step-lane.tsx';
import type { Entry, InnerEntry, OwnEntry, TurnEntry } from './talk-entries.ts';
import { planner } from './talk-plan.ts';
import { focusPiece, useStops } from './talk-stops.ts';
import { drawPiece, isForBrowser, opens, Steps } from './talk-views.tsx';
import type { TextFormat } from './text-format.ts';
import { useChatWords } from './words.tsx';

export interface ConversationStepsProps {
  /** The same steps as in the `turn` of a conversation. A new list with the same values draws nothing. */
  steps: readonly InnerEntry[];
  /** The steps show when they were at work: give each one a `bar`. */
  scale?: StepScale | undefined;
  /** A line above the steps, with the ends of the scale above the bars. */
  head?: StepHead | undefined;
  /** The form of the lines between the steps, for example `markdown`. */
  format?: TextFormat | undefined;
  /** Draws a step of the kind `own`. */
  own?: ((entry: OwnEntry) => ReactNode) | undefined;
  /** The content of an open step. */
  detail?: ((entry: InnerEntry) => ReactNode) | undefined;
  /** A press, as in the conversation. */
  onAction?: ((action: string, entry: InnerEntry, place: { target: HTMLElement | null }) => void) | undefined;
  /** What a person can do with a step. */
  actions?: ((entry: InnerEntry) => readonly ItemAction[]) | undefined;
  /** The name of the list for a screen reader. Without it, "Steps". */
  label?: string | undefined;
}

/** The steps are the content of this turn, which nobody sees. */
const turnId = ' turn';
/** All steps are in the page, because the box around them scrolls. So of a long list, only the end shows at first. */
const mostSteps = 60;

const mapOf = (steps: readonly InnerEntry[]): ReadonlyMap<string, InnerEntry> =>
  new Map(steps.map((step) => [step.id, step]));
const elementsOf = (body: HTMLElement): readonly Element[] => [...(body.firstElementChild?.children ?? [])];

/**
 * The steps of one turn, without the conversation around them: for example above the message field while the turn runs, as the
 * `detail` of the live line of a `Composer`.
 */
export function ConversationSteps({
  steps: given,
  scale,
  head,
  format = plainText,
  own,
  detail,
  onAction,
  actions,
  label,
}: ConversationStepsProps): ReactElement {
  const words = useChatWords();
  const menu = useMenu();
  const body = useRef<HTMLDivElement>(null);
  const [plan] = useState(() => planner<Entry>());
  const [chosen, setChosen] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [isAll, setAll] = useState(false);
  const [kept, setKept] = useState(() => ({ given, steps: given, byId: mapOf(given) }));
  let { steps } = kept;
  if (kept.given !== given) {
    steps = keepSame(kept.byId, given);
    setKept({ given, steps, byId: mapOf(steps) });
  }
  const hidden = isAll ? 0 : Math.max(steps.length - mostSteps, 0);
  const { pieces, boxes, byId } = useMemo(() => {
    const turn: TurnEntry = {
      kind: 'turn',
      id: turnId,
      steps: hidden > 0 ? steps.slice(hidden) : steps,
      scale,
      head,
    };
    const isOpen = (entry: Entry): boolean =>
      entry.id === turnId || (chosen.get(entry.id) ?? ('open' in entry && entry.open === true));
    const all = plan({ entries: [turn], isOpen, wordsOf: () => ({ cut: { blocks: [] } }) });
    const from = all.pieces.findIndex((piece) => piece.key === turnId) + 1;
    const end = all.pieces.findIndex((piece) => piece.kind === 'less');
    return {
      pieces: all.pieces.slice(from, end < 0 ? undefined : end),
      boxes: all.boxes.slice(from, end < 0 ? undefined : end),
      byId: all.byId,
    };
  }, [plan, steps, hidden, scale, head, chosen]);
  useStops({
    view: body,
    body,
    elementsOf,
    pieces,
    boxes,
    first: 0,
    goTo: (key, arrive) => {
      const { current: element } = body;
      const line = element && elementsOf(element)[pieces.findIndex((piece) => piece.key === key)];
      if (line) arrive(line);
    },
  });

  const entryOf = (id: string): InnerEntry | undefined => {
    const entry = byId.get(id);
    return entry && entry.kind !== 'user' && entry.kind !== 'answer' && entry.kind !== 'asked'
      ? entry
      : undefined;
  };
  const actionsOf = (id: string): readonly ItemAction[] => {
    const entry = entryOf(id);
    return entry && actions ? actions(entry) : [];
  };
  const run = (value: string, id: string, target: HTMLElement | null): void => {
    const entry = entryOf(id);
    if (entry) onAction?.(value, entry, { target });
  };
  const press = (event: MouseEvent): void => {
    const { target } = event;
    const part = target instanceof Element ? target.closest<HTMLElement>('[data-act], [data-do]') : null;
    const { act, do: wish, id = '' } = part?.dataset ?? {};
    if (wish !== undefined) {
      if (isForBrowser(event, part, onAction !== undefined)) return;
      if (part instanceof HTMLAnchorElement) event.preventDefault();
      run(wish, id, part);
    } else if (act === opens) {
      const entry = entryOf(id);
      const isOpen = chosen.get(id) ?? (entry && 'open' in entry && entry.open === true);
      setChosen(new Map(chosen).set(id, !isOpen));
    }
  };
  return (
    <div className="nd-talk nd-talk-alone nd">
      {hidden > 0 ? (
        <button
          type="button"
          className="nd-talk-fix nd"
          onClick={() => {
            flushSync(() => setAll(true));
            // The button is gone. The person goes on at the first one of the steps that came.
            if (body.current) focusPiece(elementsOf(body.current)[0]);
          }}
        >
          {words.earlierSteps(hidden)}
        </button>
      ) : null}
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- one listener for the buttons in it */}
      <div ref={body} className="nd-talk-list nd" onClick={press}>
        <Steps scale={scale} label={label ?? words.steps}>
          {pieces.map((piece) =>
            drawPiece(piece, {
              format,
              userFormat: format,
              own,
              detail: detail && (({ id }) => detailOf(entryOf(id), detail)),
              menu: actions && menu,
              hasActions: ({ id }) => actionsOf(id).length > 0,
              touch: undefined,
              filesAt: 'start',
            }),
          )}
        </Steps>
      </div>
      {actions ? <RowTools list={body} menu={menu} actionsOf={actionsOf} size="tiny" onAction={run} /> : null}
    </div>
  );
}

const detailOf = (entry: InnerEntry | undefined, detail: (entry: InnerEntry) => ReactNode): ReactNode =>
  entry && detail(entry);
