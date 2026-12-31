import { Markdown, type MarkdownRules } from '@nodaic/chat/markdown';
import type { ReactElement } from 'react';

const text = `**TL;DR:** The cache works, and the build needs 12 s.

The tests are green again: 214 passed, 0 failed. Before, it was 209 passed, 5 failed.

- **Branch:** faster-cache
- **Time:** 48 s → 12 s
- **Size:** 14.6 MB → 12.1 MB

The files:

- \`src/cache.ts\` (+212 −38): keeps the last run
- \`src/index.ts\` (+4 −1)
- \`docs/cache.md\` — new

The checks:

- ✅ The build
- ✅ The types
- ❌ The page of the settings is slow
- ⚠️ One test needs a network
- ⏭️ The test on a phone

**Not tested:**

- A build on Windows

Two ways to go on:

- **A. Keep the old cache** for one more week.
- **B. Remove it now.** Nobody needs it.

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
