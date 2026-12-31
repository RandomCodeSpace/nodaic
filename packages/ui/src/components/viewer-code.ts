import { late } from './late.ts';

/** The head, the zoom and the states of a viewer. A page starts without one. */
export const viewerCode = late(() => import('./viewer.tsx'));
