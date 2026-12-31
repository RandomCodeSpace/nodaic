import { Markdown, type MarkdownRules } from '@nodaic/chat/markdown';
import type { ReactElement } from 'react';

const text = `The tests are green again: 214 passed, 0 failed. Before, it was 209 passed, 5 failed.

- **Branch:** faster-cache
- **Time:** 48 s → 12 s
- **Files:** \`src/cache.ts\` (+12 −3)

The checks:

- ✅ The build
- ✅ The types
- ❌ The page of the settings is slow
- ⚠️ One test needs a network
- ⏭️ The test on a phone

What comes next:

1. **Keep the cache between two builds.** It is a folder beside the code.
2. **Look at the settings.** The list draws all rows.
3. **Release it.**

> [!QUESTION]
> Do we keep the old cache for one more week?`;

// Only for this page. All forms but `lead` are on without it.
const rules: MarkdownRules = { forms: { lead: true } };

export default function Forms(): ReactElement {
  return <Markdown text={text} rules={rules} size="large" />;
}
