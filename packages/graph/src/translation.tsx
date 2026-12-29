'use client';

import { createWords } from '@nodaic/ui/internal';
import type { ComponentProps } from 'react';
import { english } from './words.ts';

/** Gives the graphs below it their texts in a different language. */
export const { Translation: GraphTranslation, useWords: useGraphWords } = createWords(english);
export type GraphTranslationProps = ComponentProps<typeof GraphTranslation>;
