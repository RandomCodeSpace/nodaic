import { join } from 'node:path';
import { buildCss } from '../../../scripts/build-css.ts';

await buildCss(join(import.meta.dirname, '..'), [
  ['src/styles.css', 'styles.css'],
  ['src/answer/answer.css', 'answer.css'],
  ['src/cells.css', 'cells.css'],
]);
