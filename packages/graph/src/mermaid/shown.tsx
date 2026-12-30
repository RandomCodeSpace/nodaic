import type { ReactElement } from 'react';
import { GraphContent } from '../picture.tsx';
import type { GraphWords } from '../words.ts';
import { DrawingContent } from './figure.tsx';
import { spokenName } from './kind.ts';
import type { Loaded } from './load.ts';

interface PictureProps {
  loaded: Loaded;
  text: string;
  label: string | undefined;
  words: GraphWords;
  /** The complete drawing is in its place. It does not scroll. */
  fit?: boolean;
}

/** The drawing of a text, in the form of its kind. */
export function Picture({ loaded, text, label, words, fit = false }: PictureProps): ReactElement {
  const name = spokenName(text, loaded, label, words);
  if ('drawing' in loaded)
    return <DrawingContent drawing={loaded.drawing} text={text} label={name} fit={fit} />;
  const { label: _, description: __, ...graph } = loaded.chart;
  return <GraphContent {...graph} label={name} words={words} fit={fit} />;
}
