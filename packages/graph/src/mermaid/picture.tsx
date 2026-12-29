import { detectType, parse, render } from 'pele';
import type { ReactElement } from 'react';
import { GraphPicture } from '../picture.tsx';
import { english, type GraphWords } from '../words.ts';
import { draw } from './draw.ts';
import { DrawingFigure } from './figure.tsx';
import { readFlowchart } from './flowchart.ts';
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
export function MermaidPicture({ text, label, words, ...rest }: MermaidPictureProps): ReactElement {
  const name = label ?? words?.diagram ?? english.diagram;
  if (detectType(text) === 'flowchart') {
    const { label: title, description: _, ...graph } = readFlowchart(text);
    return <GraphPicture {...rest} {...graph} label={label ?? title ?? name} {...(words && { words })} />;
  }
  const drawing = draw(text, { parse, render });
  return <DrawingFigure {...rest} drawing={drawing} text={text} label={label ?? drawing.label ?? name} />;
}
