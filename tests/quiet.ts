import { expect, test as base } from '@playwright/test';

/** Fails if the page breaks its content policy, throws an error or writes a warning. */
export const test = base.extend<{ quiet: undefined }>({
  quiet: [
    async ({ page }, use) => {
      const faults: string[] = [];
      page.on('console', (message) => {
        // Firefox gives this advice for each list that renders only its visible rows.
        if (message.text().includes('scroll-linked positioning effect')) return;
        if (['error', 'warning'].includes(message.type())) faults.push(message.text());
      });
      page.on('pageerror', (error) => faults.push(error.message));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          console.error(`Content policy: ${event.violatedDirective} ${event.sourceFile} ${event.sample}`);
        });
      });
      await use(undefined);
      expect(faults).toEqual([]);
    },
    { auto: true },
  ],
});

export const looks = ['paper', 'transit'].flatMap((look) =>
  ['light', 'dark'].map((scheme) => ({ look, scheme })),
);
