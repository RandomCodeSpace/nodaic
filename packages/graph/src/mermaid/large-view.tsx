import { Dialog } from '@nodaic/ui';
import type { ReactElement } from 'react';
import type { GraphWords } from '../words.ts';
import type { Loaded } from './load.ts';
import { sizeOf } from './plan.ts';
import { Picture } from './shown.tsx';
import { ZoomView } from './zoom-view.tsx';

interface LargeViewProps {
  loaded: Loaded;
  text: string;
  title: string;
  label: string;
  words: GraphWords;
  onClose: () => void;
}

/** The drawing in a window that is as large as the screen. */
export function LargeView({ loaded, text, title, label, words, onClose }: LargeViewProps): ReactElement {
  const size = 'drawing' in loaded ? loaded.drawing : sizeOf(loaded.chart);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      size="full"
      title={title}
    >
      <ZoomView size={size} label={label} words={words}>
        <div className="nd-graph-picture nd-diagram nd">
          <Picture loaded={loaded} text={text} label={label} words={words} fit />
        </div>
      </ZoomView>
    </Dialog>
  );
}
