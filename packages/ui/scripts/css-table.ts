// Writes the table of the CSS files into the documentation, and the list of the files for the plugin of Vite:
// `pnpm --dir packages/ui css-table`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { familyTable, styleFilesModule, tableInPage } from '../../../scripts/css-parts.ts';

const page = join(import.meta.dirname, '../../../site/docs/styles.md');
writeFileSync(page, readFileSync(page, 'utf8').replace(tableInPage, familyTable));
writeFileSync(join(import.meta.dirname, '../src/style-files.ts'), styleFilesModule());
