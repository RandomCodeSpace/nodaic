import { Kbd } from '@nodaic/ui';
import type { ReactElement } from 'react';

export const round = (value: number): string => value.toFixed(2);
export const Size = ({ value }: { value: number }): ReactElement => <Kbd>{round(value)}</Kbd>;
