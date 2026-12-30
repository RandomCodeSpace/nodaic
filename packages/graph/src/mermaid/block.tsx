'use client';

import { CopyButton, IconButton, Segmented, type NativeProps } from '@nodaic/ui';
import { cx, icon, useLayoutEffect, withRef } from '@nodaic/ui/internal';
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { watchSize } from '../near.ts';
import { useGraphWords } from '../translation.tsx';
import { guessSize } from './guess.ts';
import { kindOf, spokenName } from './kind.ts';
import type { MermaidProps } from './mermaid.tsx';
import { bestFor, heightOf, highest, mostLive, stepped } from './plan.ts';
import type { Loaded } from './load.ts';
import { Picture } from './shown.tsx';
import { Place, Source } from './source.tsx';
import { useDrawing, useReserved } from './use-drawing.ts';

const LiveFlow = lazy(async () => ({ default: (await import('./live-flow.tsx')).LiveFlow }));
const LargeView = lazy(async () => ({ default: (await import('./large-view.tsx')).LargeView }));

const LargeIcon = icon('LargeIcon', 'M9.5 3H13v3.5M6.5 13H3V9.5M13 3L9 7M3 13l4-4');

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
  const {
    loaded,
    fault,
    near: isNear,
    limits: allowed,
    fail,
  } = useDrawing(body, { text, growing, limits, words, bare: true, onFault });
  const kind = kindOf(text);

  const wanted = view ?? chosen;
  const flow = loaded && 'chart' in loaded ? loaded : undefined;
  /** Until the text is read, only its kind says if it can be live. */
  const viewsFor = (nodes = flow?.chart.nodes.length): MermaidView[] => {
    const canLive = nodes === undefined ? kind === 'flowchart' && !loaded : nodes <= mostLive;
    return allViews.filter((one) => views.includes(one) && (one !== 'live' || canLive));
  };
  const viewFor = (nodes?: number): MermaidView => {
    const possible = viewsFor(nodes);
    return possible.includes(wanted) ? wanted : (possible.find((one) => one !== 'live') ?? 'picture');
  };
  const canDraw = !growing && !fault;

  const width = useWidth(body);
  const {
    height: reserved,
    view: now,
    found,
  } = useReserved(body, {
    viewFor,
    text,
    isDrawn: canDraw && loaded !== undefined,
    first: height,
    onDrawn,
    ahead: ahead && !isNear && canDraw && !loaded ? { limits: allowed, bare: true, fail } : undefined,
    guess: (room, shown) => {
      const size = guessSize(text);
      return shown === 'live'
        ? heightOf(size, room)
        : Math.min(highest.picture, size.height * Math.min(1, room / size.width));
    },
  });

  const possible = viewsFor(found?.nodes);
  const isText = !canDraw || now === 'source';
  const picture = usePicture(loaded, width);
  const name = spokenName(text, loaded, label, words);
  const given = title ?? titleOf(loaded) ?? found?.label;
  const heading = given ?? (kind ? words.diagrams[kind] : words.diagram);
  const place = <Place height={reserved}>{fallback}</Place>;
  return (
    <figure
      {...rest}
      ref={ref}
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
            aria-label={words.viewsOf}
            options={possible.map((value) => ({ value, label: words.views[value] }))}
            value={now}
            onValueChange={(next) => {
              setChosen(next);
              onViewChange?.(next);
            }}
          />
        ) : null}
        <span className="nd-diagram-buttons nd">
          <IconButton
            size="small"
            label={words.largeView}
            disabled={!loaded || growing}
            onClick={() => {
              setLarge(true);
            }}
          >
            <LargeIcon />
          </IconButton>
          <CopyButton size="small" text={text} label={words.copySource} />
        </span>
      </figcaption>
      <div
        ref={body}
        className={cx('nd-diagram-body nd-diagram', !isText && loaded && now === 'picture' && 'nd-mermaid')}
        data-view={isText ? 'source' : now}
      >
        {isText ? (
          <Source text={text} fault={fault} words={words} />
        ) : !loaded || !picture ? (
          place
        ) : now === 'live' && flow ? (
          <Suspense fallback={place}>
            <LiveFlow {...flow} label={name} words={words} width={width} />
          </Suspense>
        ) : (
          // A press on the picture is only a short way. The button in the head does the same, also from the keyboard.
          <div
            className="nd-diagram-press nd-graph-picture nd"
            role="presentation"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest('a')) return;
              setLarge(true);
            }}
          >
            <Picture loaded={picture} text={text} label={name} words={words} fit />
          </div>
        )}
      </div>
      {large && loaded ? (
        <Suspense>
          <LargeView
            loaded={loaded}
            text={text}
            title={typeof heading === 'string' && heading !== '' ? heading : name}
            label={name}
            words={words}
            onClose={() => {
              setLarge(false);
            }}
          />
        </Suspense>
      ) : null}
    </figure>
  );
});

/** A flowchart as a picture, in the direction that is easier to read in this width. */
function usePicture(loaded: Loaded | undefined, width: number): Loaded | undefined {
  const [best, setBest] = useState<{ from: Loaded; to: Loaded } | null>(null);
  useEffect(() => {
    if (!loaded || !('chart' in loaded)) return undefined;
    let active = true;
    const choose = async (): Promise<void> => {
      const chart = await bestFor(loaded.items, loaded.chart, width, 'picture');
      if (active) setBest({ from: loaded, to: chart === loaded.chart ? loaded : { ...loaded, chart } });
    };
    void choose();
    return () => {
      active = false;
    };
  }, [loaded, width]);
  if (!loaded || 'drawing' in loaded) return loaded;
  return best?.from === loaded ? best.to : undefined;
}

function titleOf(loaded: ReturnType<typeof useDrawing>['loaded']): string | undefined {
  return loaded && ('drawing' in loaded ? loaded.drawing.label : loaded.chart.label);
}

function useWidth(area: { current: HTMLElement | null }): number {
  const [width, setWidth] = useState(640);
  useLayoutEffect(() => {
    // The first width comes from the page, before it shows.
    if (area.current) setWidth(stepped(area.current.clientWidth || 640));
  }, [area]);
  useEffect(
    () => (area.current ? watchSize(area.current, (value) => setWidth(stepped(value))) : undefined),
    [area],
  );
  return width;
}
