import { late } from './late.ts';

/** All of an open menu: its box, its place, its sheet and its keys. A page starts with closed menus. */
export const menuCode = late(() => import('./menu-open.ts'));
