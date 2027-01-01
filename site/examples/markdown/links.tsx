import { Markdown, type MarkdownRules } from '@nodaic/chat/markdown';
import { GitBranchIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

const text = 'The agent **Reader** looked at `config.ts` in Git, see !72.';

const folders = ['web', 'cli', 'docs'];

// Outside of the component, so that the text does not draw again.
const rules: MarkdownRules = {
  bold: (words) => ({ kind: 'link', href: `#${words}`, tip: 'Opens the agent' }),
  code: (words) => ({
    kind: 'file',
    choicesLabel: 'Files with this name',
    choices: folders.map((folder) => ({ label: `${folder}/${words}`, href: `#${folder}/${words}` })),
  }),
  words: [
    { find: /Git(?=,)/, link: () => ({ kind: 'link', icon: <GitBranchIcon /> }) },
    {
      find: /!\d+/,
      link: ([words]) => ({
        kind: 'link',
        href: `#${words}`,
        tip: () => (
          <>
            {words} · merged
            <br />
            Keep the cache between two builds
          </>
        ),
      }),
    },
  ],
};

export default function Links(): ReactElement {
  return <Markdown text={text} rules={rules} size="large" />;
}
