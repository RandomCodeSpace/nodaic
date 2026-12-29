// Writes the table of the CSS files into the documentation: `pnpm --dir packages/ui css-table`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { familyTable, tableInPage } from '../../../scripts/css-parts.ts';

const page = join(import.meta.dirname, '../../../site/docs/styles.md');
writeFileSync(page, readFileSync(page, 'utf8').replace(tableInPage, familyTable));
