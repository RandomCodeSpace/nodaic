import { detectType, parse, render } from 'pele';
import type { ForwardedRef, ReactElement } from 'react';
import { cx, withRef } from '@nodaic/ui/internal';
import { GraphContent } from '../picture.tsx';
import { english, type GraphWords } from '../words.ts';
import { draw } from './draw.ts';
import { DrawingFigure } from './figure.tsx';
import { readForPicture } from './both.ts';
import type { NativeProps } from '@nodaic/ui';

export interface MermaidPictureProps extends Omit<NativeProps<'figure'>, 'children'> {
  /** The text of a Mermaid diagram. */
  text: string;
  /** What the diagram shows. Without it, a screen reader says the title that is in the text. */
  label?: string;
  /** Your texts, for a different language. */
  words?: Partial<GraphWords>;
}

/**
 * A Mermaid diagram in the HTML of a server. It needs no script and works in server components. It has all
 * kinds of diagrams in it, so in a browser use `Mermaid`, which loads only what the text needs.
 *
 * It throws an error with the line if the text is wrong.
 */
export const MermaidPicture = withRef(function MermaidPicture(
  { text, label, words, ...rest }: MermaidPictureProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const name = label ?? words?.diagram ?? english.diagram;
  if (detectType(text) === 'flowchart') {
    const { chart, places, turned } = readForPicture(text);
    const { label: title, description: _, ...graph } = chart;
    return (
      <figure
        {...rest}
        ref={ref}
        className={cx('nd-graph-picture nd-diagram', rest.className)}
        data-turn={turned?.below}
      >
        <GraphContent
          {...graph}
          label={label ?? title ?? name}
          words={words}
          reading
          places={places}
          turned={turned && { nodes: turned.chart.nodes, places: turned.places }}
        />
      </figure>
    );
  }
  const drawing = draw(text, { parse, render });
  return (
    <DrawingFigure
      {...rest}
      figure={ref}
      drawing={drawing}
      text={text}
      label={label ?? drawing.label ?? name}
    />
  );
});
