import { dirname } from 'node:path/posix';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bar, Button, NavItem, NavList, SearchInput, Select, Shell, Spacer } from '@nodaic/ui';
import { pagePolicy } from './policy.ts';
import { basePath, type DocsConfig } from './config.ts';
import type { compile } from './compiler.tsx';

type Pages = Awaited<ReturnType<typeof compile>>['pages'];

function navigation(pages: Pages, current: string, base: string) {
  const groups = new Map<string, Pages>();
  for (const page of pages) {
    const group = dirname(page.file);
    const items = groups.get(group) ?? [];
    items.push(page);
    groups.set(group, items);
  }
  return [...groups].map(([folder, items]) => (
    <NavList
      key={folder}
      title={folder === '.' ? 'Guide' : folder.replaceAll('/', ' / ').replaceAll('-', ' ')}
    >
      {items.map((item) => (
        <NavItem key={item.url} href={base + item.url} current={current === item.url}>
          {item.title}
        </NavItem>
      ))}
    </NavList>
  ));
}

function Controls() {
  return (
    <>
      <Button className="docs-js" type="button" id="docs:search" aria-haspopup="dialog">
        Search
      </Button>
      <Select
        className="docs-js"
        aria-label="Look"
        id="docs:look"
        options={[
          { value: 'paper', label: 'Paper' },
          { value: 'transit', label: 'Transit' },
        ]}
      />
      <Select
        className="docs-js"
        aria-label="Scheme"
        id="docs:scheme"
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />
    </>
  );
}

function Search() {
  return (
    <dialog aria-label="Search documentation">
      <div className="docs-query">
        <SearchInput label="Search documentation" placeholder="Search documentation" />
        <Button type="button" id="docs:close">
          Close
        </Button>
      </div>
      <output />
      <nav aria-label="Search results" />
    </dialog>
  );
}

export function html(config: DocsConfig, pages: Pages, index: number, dev: boolean) {
  const base = basePath(config);
  const page = pages[index];
  const previous = pages[index - 1];
  const next = pages[index + 1];
  const title = page?.title ?? 'Page not found';
  const description = page?.description ?? 'Check the address or select a page in the guide.';
  const url = page?.url ?? '/404.html';
  const markup = renderToStaticMarkup(
    <html lang="en" data-nd-look="paper" data-nd-scheme="system" data-dev={dev || undefined}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="Content-Security-Policy" content={pagePolicy} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title + ' · ' + config.name}</title>
        <meta name="description" content={description} />
        {page ? (
          <link rel="canonical" href={new URL(base + url, config.url).href} />
        ) : (
          <meta name="robots" content="noindex" />
        )}
        <link rel="icon" href={base + '/icon.svg'} type="image/svg+xml" />
        <script src={base + '/assets/boot.js'}></script>
        <link rel="stylesheet" href={base + '/assets/style.css'} />
        <script type="module" src={base + '/assets/client.js'}></script>
      </head>
      <body>
        <a className="docs-skip" href="#docs:main">
          Skip to content
        </a>
        <Shell
          bar={
            <Bar
              brand={
                <a href={base + '/'}>
                  <img width="26" height="26" loading="lazy" src={base + '/icon.svg'} alt="" />
                  {config.name}
                </a>
              }
            >
              <Spacer />
              <Controls />
            </Bar>
          }
          rail={navigation(pages, url, base)}
          panel={
            page?.headings.length ? (
              <nav aria-label="On this page" className="docs-toc">
                <h2 className="nd-rail-title">On this page</h2>
                {page.headings.map((h) => (
                  <a
                    key={h.id}
                    aria-current={h === page.headings[0] ? 'location' : undefined}
                    data-level={h.level}
                    href={'#' + h.id}
                  >
                    {h.title}
                  </a>
                ))}
              </nav>
            ) : null
          }
        >
          <article id="docs:main" tabIndex={-1}>
            <h1 id={page?.titleId}>{title}</h1>
            <p className="docs-summary">{description}</p>
            {page ? (
              <>
                {page.body}
                <footer>
                  <a href={config.source + '/' + page.file.split('/').map(encodeURIComponent).join('/')}>
                    Source on GitHub
                  </a>
                  <a href={base + markdownUrl(url)}>Markdown</a>
                </footer>
                <nav className="docs-pages" aria-label="More pages">
                  {previous && (
                    <a rel="prev" href={base + previous.url}>
                      Previous · {previous.title}
                    </a>
                  )}
                  {next && (
                    <a rel="next" href={base + next.url}>
                      Next · {next.title}
                    </a>
                  )}
                </nav>
              </>
            ) : (
              <a href={base + '/'}>Go to the home page</a>
            )}
          </article>
        </Shell>
        <Search />
      </body>
    </html>,
  );
  // Each island has its own React ID sequence. Insert only React's server output.
  return (
    '<!doctype html>' +
    markup.replace(
      /data-index="(\d+)"><\/div>/g,
      (_match, id: string) => 'data-index="' + id + '">' + (page?.islands[Number(id)] ?? '') + '</div>',
    )
  );
}

export function markdownUrl(url: string) {
  return url === '/' ? '/index.md' : url.slice(0, -1) + '.md';
}
