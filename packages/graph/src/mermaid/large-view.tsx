import { Dialog, useBackButton } from '@nodaic/ui';
import { useWindow, ViewerContext, type ViewerHost } from '@nodaic/ui/internal';
import { useContext, type ReactElement, type RefObject } from 'react';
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
  /** The button in the head of the diagram */
  opener: RefObject<HTMLElement | null>;
  onClose: () => void;
}

/** The drawing in a window that is as large as the screen, or in the `ViewerPlace` around it. */
export function LargeView(props: LargeViewProps): ReactElement {
  const place = useContext(ViewerContext);
  const { loaded, text, title, label, words, onClose } = props;
  useBackButton(!place, onClose);
  const size = 'drawing' in loaded ? loaded.drawing : sizeOf(loaded.chart);
  const drawing = (
    <div className="nd-graph-picture nd-diagram nd-zoom-drawing nd">
      <Picture loaded={loaded} text={text} label={label} words={words} fit />
    </div>
  );
  if (place)
    return (
      <InPlace {...props} Opening={place.Opening} size={size}>
        {drawing}
      </InPlace>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      closeOnBack={false}
      size="full"
      title={title}
    >
      <ZoomView size={size} label={label} words={words}>
        {drawing}
      </ZoomView>
    </Dialog>
  );
}

interface InPlaceProps extends Pick<LargeViewProps, 'title' | 'label' | 'opener' | 'onClose'> {
  Opening: ViewerHost['Opening'];
  size: { width: number; height: number };
  children: ReactElement;
}

function InPlace({ Opening, title, label, opener, onClose, size, children }: InPlaceProps): ReactElement {
  // The place hears the Back button for all.
  const state = useWindow({
    open: true,
    onOpenChange: (open) => {
      if (!open) onClose();
    },
    closeOnBack: false,
  });
  return (
    <Opening state={state} opener={opener} title={title} label={label} size={size}>
      {children}
    </Opening>
  );
}
