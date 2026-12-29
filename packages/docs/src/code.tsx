import { createCssVariablesTheme, createHighlighter, bundledLanguages, type BundledLanguage } from 'shiki';
import { Button } from '@nodaic/ui';
import type { ReactNode } from 'react';

const theme = createCssVariablesTheme();
const highlighter = createHighlighter({ themes: [theme], langs: [] });

function supported(lang: string): lang is BundledLanguage {
  return Object.hasOwn(bundledLanguages, lang);
}

export async function codeBlock(source: string, language: string) {
  const shiki = await highlighter;
  const tokens: ReactNode[] = [];
  if (supported(language)) {
    await shiki.loadLanguage(language);
    const { tokens: lines } = shiki.codeToTokens(source, { lang: language, theme });
    for (const [i, line] of lines.entries()) {
      if (i) tokens.push('\n');
      for (const token of line) {
        const name = token.color?.slice(6, -1);
        tokens.push(
          <span key={token.offset} className={name}>
            {token.content}
          </span>,
        );
      }
    }
  }
  return (
    <div className="docs-code">
      <Button type="button" size="small" data-copy="" className="docs-js">
        Copy
      </Button>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard users must be able to scroll long lines */}
      <pre tabIndex={0}>
        <code>{tokens.length ? tokens : source}</code>
      </pre>
    </div>
  );
}
