import { Markdown } from '@nodaic/chat/markdown';
import type { ReactElement } from 'react';

const text = `The run of today:

| Package | Size | Time | Result |
| --- | ---: | ---: | --- |
| ui | 168 KB | 41 s | passed |
| chat | 29 KB | 22 s | passed |
| table | 38 KB | 9 s | failed |
| dates | 24 KB | 7 s | passed |
| graph | 91 KB | 33 s | passed |
| charts | 296 KB | 38 s | skipped |
| docs | 12 KB | 4 s | passed |
| cli | 60 KB | 12 s | passed |`;

export default function Results(): ReactElement {
  return <Markdown text={text} size="large" />;
}
