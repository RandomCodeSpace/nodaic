import type { ReactElement } from 'react';
import type { Room } from '../geometry.ts';
import { GraphContent } from '../picture.tsx';
import type { GraphWords } from '../words.ts';
import { DrawingContent } from './figure.tsx';
import { spokenName } from './kind.ts';
import type { Flowchart } from './flowchart.ts';
import type { Loaded } from './load.ts';

interface PictureProps {
  loaded: Loaded;
  text: string;
  label: string | undefined;
  words: GraphWords;
  /** The complete drawing is in its place. It does not scroll. */
  fit?: boolean;
  /** The flowchart in the direction of its place. Without it, it has the direction of the author. */
  flow?: Flowchart | undefined;
  /** The place in a text. What has no space in it is outside of the window. */
  room?: Room;
}

/** The drawing of a text, in the form of its kind. */
export function Picture({ loaded, text, label, words, flow, fit = false, room }: PictureProps): ReactElement {
  const name = spokenName(text, loaded, label, words);
  if ('drawing' in loaded)
    return <DrawingContent drawing={loaded.drawing} text={text} label={name} fit={fit} room={room} />;
  const { label: _, description: __, ...graph } = flow ?? loaded.chart;
  return <GraphContent {...graph} label={name} words={words} fit={fit} room={room} reading />;
}
