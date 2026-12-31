'use client';

import { ExpandIcon, CopyButton, IconButton, say, Segmented, type NativeProps } from '@nodaic/ui';
import {
  cx,
  late,
  onSomethingElse,
  useHidden,
  useJoinedRef,
  useWords,
  WaitMark,
  withRef,
} from '@nodaic/ui/internal';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useGraphWords } from '../translation.tsx';
import { guessSize } from './guess.ts';
import { kindOf, spokenName } from './kind.ts';
import type { MermaidProps } from './mermaid.tsx';
import { flowHeight, flowRoom, heightOf, mostLive, roomFor, sizeOf, stepped } from './plan.ts';
import { Picture } from './shown.tsx';
import { Place, Source } from './source.tsx';
import { useDrawing, useFlow, useRoom, useReserved, useWidth } from './use-drawing.ts';

const liveFlow = late(() => import('./live-flow.tsx'));
const largeView = late(() => import('./large-view.tsx'));

/**
 * `live`: a flowchart that the user can move and zoom. `picture`: a drawing. `source`: the text. Only a flowchart with 60
 * steps or less can be live, and each other diagram is a picture then.
 */
export type MermaidView = 'live' | 'picture' | 'source';
const allViews: readonly MermaidView[] = ['live', 'picture', 'source'];

type Shown =
  | {
      view?: never;
      /** What the block shows first. Without it, it is a picture. */
      defaultView?: MermaidView | undefined;
      onViewChange?: (view: MermaidView) => void;
    }
  | { view: MermaidView; defaultView?: never; onViewChange: (view: MermaidView) => void };

interface BlockBase extends Omit<MermaidProps, 'title'>, Omit<NativeProps<'figure'>, 'children' | 'title'> {
  /** The title in the head. Without it, the head has the title of the text or the kind of the diagram. */
  title?: ReactNode;
  /** Things of the application in the head, for example a `Tag` or an `IconButton`. */
  aside?: ReactNode;
  /** The ways to see the diagram, for the switch in the head. With one of them, there is no switch. */
  views?: readonly MermaidView[];
}

export type MermaidBlockProps = BlockBase & Shown;

/**
 * A Mermaid diagram with a head, for an answer of an assistant: a switch between the live graph, the picture and the
 * text, a button that copies the text, and a large view.
 */
/** A longer press is a hold, in milliseconds: the person looks, or wants the menu of the browser. */
const hold = 500;
/** A press that goes farther is a swipe or a selection of text, in pixels. */
const still = 10;

type Press = Pick<MouseEvent, 'timeStamp' | 'clientX' | 'clientY'>;

/** Says if a click is the end of a short press in one place. */
function useTap() {
  const down = useRef<{ time: number; x: number; y: number } | null>(null);
  const [tap] = useState(() => ({
    start: ({ timeStamp: time, clientX: x, clientY: y }: Press): void => {
      down.current = { time, x, y };
    },
    end: ({ timeStamp, clientX, clientY }: Press): boolean => {
      const { current } = down;
      down.current = null;
      // A program that reads the page can make a click without a press.
      if (!current) return true;
      const { time, x, y } = current;
      return timeStamp - time < hold && Math.hypot(clientX - x, clientY - y) <= still;
    },
  }));
  return tap;
}

/** Runs `lose` if a part waits for its code and the code does not load. */
function useLoss(isWaiting: boolean, code: { load: () => Promise<unknown> }, lose: () => void): void {
  const latest = useRef(lose);
  useEffect(() => {
    latest.current = lose;
  });
  useEffect(() => {
    if (!isWaiting) return undefined;
    let waits = true;
    const wait = async (): Promise<void> => {
      if (!(await code.load()) && waits) latest.current();
    };
    void wait();
    return () => {
      waits = false;
    };
  }, [isWaiting, code]);
}

export const MermaidBlock = withRef(function MermaidBlock(
  {
    text,
    title,
    aside,
    label,
    words: own,
    growing = false,
    limits,
    height,
    ahead = false,
    fallback,
    onDrawn,
    onFault,
    views = allViews,
    view,
    defaultView = 'picture',
    onViewChange,
    className,
    ...rest
  }: MermaidBlockProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const near = useGraphWords();
  const words = useMemo(() => ({ ...near, ...own }), [near, own]);
  const body = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<MermaidView>(defaultView);
  const [large, setLarge] = useState(false);
  const kind = kindOf(text);
  const where = kind === 'flowchart' ? 'flow' : 'other';
  const {
    loaded,
    fault,
    near: isNear,
    limits: allowed,
    fail,
  } = useDrawing(body, { text, where, growing, limits, words, bare: true, onFault });

  const wanted = view ?? chosen;
  /** The code of the live view did not load. Only a new choice tries it again, so the view does not change by itself. */
  const [isLiveLost, setLiveLost] = useState(false);
  if (isLiveLost && wanted !== 'live') setLiveLost(false);
  const flow = loaded && 'chart' in loaded ? loaded : undefined;
  /** Until the text is read, only its kind says if it can be live. */
  const viewsFor = (nodes = flow?.chart.nodes.length): MermaidView[] => {
    const canLive = nodes === undefined ? kind === 'flowchart' && !loaded : nodes <= mostLive;
    return allViews.filter((one) => views.includes(one) && (one !== 'live' || canLive));
  };
  const viewFor = (nodes?: number): MermaidView => {
    const possible = viewsFor(nodes);
    return possible.includes(wanted) && !(wanted === 'live' && isLiveLost)
      ? wanted
      : (possible.find((one) => one !== 'live') ?? 'picture');
  };
  const canDraw = !growing && !fault;
  // A press that waits for a drawing ends with a mistake. The view must not open later by itself.
  if (large && fault) setLarge(false);
  const largeCode = largeView.use(large);
  const opener = useRef<HTMLButtonElement>(null);
  const { loadingFailed } = useWords();
  const isWaiting = large && !(largeCode && loaded && !growing);
  // The window takes the focus. A person who does something else now must not lose the next keys to it.
  useEffect(() => (isWaiting ? onSomethingElse(() => setLarge(false)) : undefined), [isWaiting]);
  useLoss(isWaiting, largeView, () => {
    setLarge(false);
    say(opener.current, loadingFailed);
  });
  useHidden(() => {
    if (isWaiting) setLarge(false);
  });

  const measured = useWidth(body, where);
  const { width } = measured;
  const figure = useRef<HTMLElement>(null);
  const joined = useJoinedRef(figure, ref);
  useRoom(figure);
  const isTap = useTap();
  // The person moved a node or the view. Then a new width of the place does not turn the graph.
  const [isHeld, setHeld] = useState(false);
  const shown = useFlow(body, loaded, measured, { isPage: false, isHeld });
  const {
    height: reserved,
    view: now,
    found,
  } = useReserved(body, {
    where,
    viewFor,
    text,
    isDrawn: canDraw && loaded !== undefined && (!flow || shown !== undefined),
    first: height,
    onDrawn,
    ahead: ahead && !isNear && canDraw && !loaded ? { limits: allowed, bare: true, fail } : undefined,
    guess: (room) =>
      kind === 'flowchart'
        ? flowHeight(guessSize(text), guessSize(text, true), stepped(room), false)
        : heightOf(guessSize(text), stepped(room)),
  });

  const wantsLive = canDraw && now === 'live' && shown !== undefined;
  const liveCode = liveFlow.use(wantsLive);
  const viewSwitch = useRef<HTMLDivElement>(null);
  const didChoose = useRef(false);
  useLoss(wantsLive && !liveCode, liveFlow, () => {
    setLiveLost(true);
    // Without a choice of the person, for example in a page that starts, the picture is enough.
    if (didChoose.current) say(viewSwitch.current, loadingFailed);
  });

  const possible = viewsFor(found?.nodes);
  const isText = !canDraw || now === 'source';
  const name = spokenName(text, loaded, label, words);
  const given = title ?? titleOf(loaded) ?? found?.label;
  const heading = given ?? (kind ? words.diagrams[kind] : words.diagram);
  const place = <Place height={reserved}>{fallback}</Place>;
  return (
    <figure
      {...rest}
      ref={joined}
      className={cx('nd-diagram-block', className)}
      aria-busy={(!loaded && !fault && !growing) || undefined}
    >
      <figcaption className="nd-diagram-head nd">
        <span className="nd-diagram-title nd" data-kind={given === undefined ? '' : undefined}>
          {heading}
        </span>
        {aside}
        {possible.length > 1 && !growing && !fault ? (
          <Segmented
            ref={viewSwitch}
            aria-label={words.viewsOf}
            options={possible.map((value) => ({ value, label: words.views[value] }))}
            value={now}
            onValueChange={(next) => {
              didChoose.current = true;
              setLiveLost(false);
              setChosen(next);
              onViewChange?.(next);
            }}
          />
        ) : null}
        <span className="nd-diagram-buttons nd">
          <IconButton
            ref={opener}
            size="small"
            label={words.largeView}
            // While the drawing is not there, a press waits for it. A button that changes after each drawing costs time while a
            // person scrolls.
            disabled={growing || fault !== undefined}
            onClick={() => {
              setLarge(true);
            }}
          >
            <ExpandIcon />
          </IconButton>
          <CopyButton size="small" text={text} label={words.copySource} />
        </span>
      </figcaption>
      <div
        ref={body}
        className={cx('nd-diagram-body nd-diagram', !isText && loaded && now === 'picture' && 'nd-mermaid')}
        data-view={isText ? 'source' : now}
        data-flow={kind === 'flowchart' || undefined}
      >
        {isText ? (
          <Source text={text} fault={fault} words={words} />
        ) : !loaded || (flow && !shown) ? (
          place
        ) : liveCode && shown ? (
          <liveCode.LiveFlow {...shown} label={name} words={words} width={width} onHold={setHeld} />
        ) : (
          // A press on the picture is only a short way. The button in the head does the same, also from the keyboard. The picture
          // also stands here until the code of the live view comes, with the same height, and then a press does nothing.
          <div
            className="nd-diagram-press nd-graph-picture nd"
            role="presentation"
            onPointerDown={isTap.start}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('a')) return;
              if (isTap.end(event) && now === 'picture') setLarge(true);
            }}
          >
            <Picture
              loaded={loaded}
              text={text}
              label={name}
              words={words}
              flow={shown?.chart}
              fit
              room={shown ? flowRoom(sizeOf(shown.chart), shown.isTurned, width) : roomFor(width, false)}
            />
          </div>
        )}
      </div>
      {isWaiting ? <WaitMark of={() => opener.current} /> : null}
      {largeCode && loaded && !growing ? (
        <largeCode.LargeView
          loaded={loaded}
          text={text}
          title={typeof heading === 'string' && heading !== '' ? heading : name}
          label={name}
          words={words}
          opener={opener}
          onClose={() => {
            setLarge(false);
          }}
        />
      ) : null}
    </figure>
  );
});

function titleOf(loaded: ReturnType<typeof useDrawing>['loaded']): string | undefined {
  return loaded && ('drawing' in loaded ? loaded.drawing.label : loaded.chart.label);
}
