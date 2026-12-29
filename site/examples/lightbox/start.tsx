import { Lightbox } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { pictures } from './pictures.ts';

export default function LogView(): ReactElement {
  return <Lightbox label="Show the log view" images={pictures} defaultValue={1} />;
}
