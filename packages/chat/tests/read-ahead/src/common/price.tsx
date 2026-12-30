import { Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { round } from './size.tsx';

export const Price = ({ value }: { value: number }): ReactElement => <Tag>{round(value)} credits</Tag>;
