import { Lightbox } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { pictures } from './pictures.ts';

export default function Screenshots(): ReactElement {
  return <Lightbox label="Show screenshots" images={pictures} />;
}
