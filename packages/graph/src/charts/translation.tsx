'use client';

import { createWords } from '@nodaic/ui/internal';
import type { ComponentProps } from 'react';
import { chartEnglish } from './words.ts';

/** Gives the charts below it their texts in a different language. */
export const { Translation: ChartTranslation, useWords: useChartWords } = createWords(chartEnglish);
export type ChartTranslationProps = ComponentProps<typeof ChartTranslation>;
