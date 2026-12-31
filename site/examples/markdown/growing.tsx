import { Markdown, type MarkdownRules } from '@nodaic/chat/markdown';
import { Button, createTexts, Stack } from '@nodaic/ui';
import { useEffect, useState, type ReactElement } from 'react';

const answer = `The build is **green** again. The slow step was in \`src/build.ts:25\`, see !72.

1. The cache has its own job now.
2. The tests start **without** the network.

> [!TIP]
> Run \`pnpm build\` one time to fill the cache.

\`\`\`ts
export const jobs = ['cache', 'build', 'test'];
\`\`\`

| Step | Before | Now |
| --- | ---: | ---: |
| Install | 48 s | 12 s |
| Build | 95 s | 31 s |

The time is \\(t = t_0 + n \\cdot 0.4\\) for n files.`;

// Outside of the component, so that the text does not draw again.
const rules: MarkdownRules = {
  code: (words) => (words.includes('/') ? { kind: 'file', href: `#${words}` } : undefined),
  words: [{ find: /!\d+/, link: ([words]) => ({ kind: 'link', href: `#${words}`, detail: 'merged' }) }],
};
const texts = createTexts();

export default function Growing(): ReactElement {
  const [run, setRun] = useState(0);
  const id = String(run);
  useEffect(() => {
    let at = 0;
    const timer = setInterval(() => {
      texts.append(id, answer.slice(at, at + 12));
      at += 12;
      if (at < answer.length) return;
      texts.end(id);
      clearInterval(timer);
    }, 60);
    return () => {
      clearInterval(timer);
      texts.delete(id);
    };
  }, [id]);
  return (
    <Stack align="stretch">
      <Markdown key={id} text={texts.of(id)} rules={rules} size="large" />
      <Button onClick={() => setRun(run + 1)}>Write it again</Button>
    </Stack>
  );
}
