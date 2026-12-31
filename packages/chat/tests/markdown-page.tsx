import './markdown.css';
import type { ReactElement } from 'react';
import { Markdown, type MarkdownRules } from '../src/markdown.ts';

const rules: MarkdownRules = {
  code: (words) => (words.includes('/') ? { kind: 'file', href: `/open/${words}` } : undefined),
  words: [{ find: /!\d+/, link: ([words]) => ({ kind: 'link', href: `/${words}`, detail: 'merged' }) }],
};

/** An answer with each form that is not in a `Prose` alone */
export const answer = `The build is **green** again. I changed \`src/app/build.ts:25\` and \`retry\`, see !72 and [the log](https://example.com/log).[^1]

## What I did

1. Find the slow step
2. Move it to its own job
   - with a cache
   - without the \`network\`

- [x] Tests
- [ ] Release notes with a long text that goes to the next line if the page is narrow, so that you can see where that line starts
- [x] Types

> [!WARNING]
> The old job is still there. Remove it after **one week**.

> [!TIP]
> Use \`pnpm build\`.

> A normal quote stays quiet.

\`\`\`ts
// The time of one run
export async function build(steps: string[]): Promise<number> {
  const start = performance.now();
  for (const step of steps) await run(step, { retry: 3 });
  return performance.now() - start;
}
\`\`\`

| Step | Time | State |
| :--- | ---: | :---: |
| Install | 12 s | ok |
| Build | 48 s | ok |

The mean is \\(\\bar{x} = \\frac{1}{n} \\sum_{i=1}^{n} x_i\\), and it costs $5 a day:

$$
\\sigma = \\sqrt{\\frac{1}{n} \\sum_{i=1}^{n} (x_i - \\bar{x})^2}
$$

<details> is a text. <!-- nobody sees this -->

[^1]: It has all steps, also of the runs that **failed**.
`;

export function MarkdownPage(): ReactElement {
  return (
    <div className="markdown-page">
      <Markdown size="large" text={answer} rules={rules} />
      <Markdown quiet text={'A quiet text with `code`.\n\n- [x] Done\n\n> [!NOTE]\n> A note.'} />
      <Markdown compact={false} text={'# A page\n\nWith **more** space.\n\n- [ ] Open\n\n## Next\n\nText'} />
    </div>
  );
}
