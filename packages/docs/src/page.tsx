import { basename, dirname } from 'node:path/posix';
import type { ComponentType, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Bar,
  Button,
  MoonIcon,
  NavItem,
  NavList,
  SearchIcon,
  SearchInput,
  Segmented,
  Shell,
  Spacer,
  SunIcon,
  SystemIcon,
} from '@nodaic/ui';
import { pagePolicy } from './policy.ts';
import { basePath, styleUrl, type DocsConfig } from './config.ts';
import type { compile } from './compiler.tsx';

type Pages = Awaited<ReturnType<typeof compile>>['pages'];
type Page = Pages[number];

/** The name of the folder of a page. It is the title of a group in the navigation. */
function groupOf(page: Page) {
  const name = basename(dirname(page.file)).replaceAll('-', ' ');
  return name === '.' ? 'Guide' : name.charAt(0).toUpperCase() + name.slice(1);
}

function Navigation({ pages, current, base }: { pages: Pages; current: string; base: string }) {
  const groups = new Map<string, Pages>();
  for (const page of pages) groups.set(groupOf(page), [...(groups.get(groupOf(page)) ?? []), page]);
  return [...groups].map(([title, items]) => (
    <NavList key={title} title={title}>
      {items.map((item) => (
        <NavItem key={item.url} href={base + item.url} current={current === item.url}>
          {item.title}
        </NavItem>
      ))}
    </NavList>
  ));
}

/** These controls need the script of the page. Without it, they are hidden. */
function Controls() {
  return (
    <>
      <button type="button" id="docs:search" className="docs-search docs-js" aria-haspopup="dialog">
        <SearchIcon />
        <span>Search</span>
        <kbd>/</kbd>
      </button>
      <Spacer />
      <Segmented
        className="docs-look docs-js"
        aria-label="Look"
        name="look"
        defaultValue="paper"
        options={[
          { value: 'paper', label: 'Paper' },
          { value: 'transit', label: 'Transit' },
        ]}
      />
      <Segmented
        className="docs-js"
        aria-label="Scheme"
        name="scheme"
        defaultValue="system"
        options={[
          { value: 'light', label: <Named icon={<SunIcon />} name="Light" /> },
          { value: 'dark', label: <Named icon={<MoonIcon />} name="Dark" /> },
          { value: 'system', label: <Named icon={<SystemIcon />} name="As the system" /> },
        ]}
      />
    </>
  );
}

function Named({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <>
      {icon}
      <span className="nd-hidden">{name}</span>
    </>
  );
}

function Search() {
  return (
    <dialog className="docs-dialog" aria-label="Search the documentation">
      <div className="docs-query">
        <SearchInput label="Search the documentation" placeholder="Search the documentation" />
        <Button variant="quiet" id="docs:close">
          Close
        </Button>
      </div>
      <output />
      <nav aria-label="Search results" />
    </dialog>
  );
}

function Contents({ page }: { page: Page }) {
  return (
    <nav aria-labelledby="docs:contents" className="docs-toc">
      <h2 id="docs:contents" className="nd-rail-title">
        On this page
      </h2>
      <ol>
        {page.headings
          .filter((heading) => heading.level < 4)
          .map((heading) => (
            <li key={heading.id} data-level={heading.level}>
              <a href={'#' + heading.id} aria-current={heading === page.headings[0] ? 'location' : undefined}>
                {heading.title}
              </a>
            </li>
          ))}
      </ol>
    </nav>
  );
}

function More({ previous, next, base }: { previous?: Page; next?: Page; base: string }) {
  return (
    <nav className="docs-more" aria-label="More pages">
      {previous ? (
        <a rel="prev" href={base + previous.url}>
          <ArrowLeftIcon />
          <span>
            <small>Previous</small> {previous.title}
          </span>
        </a>
      ) : null}
      {next ? (
        <a rel="next" href={base + next.url}>
          <span>
            <small>Next</small> {next.title}
          </span>
          <ArrowRightIcon />
        </a>
      ) : null}
    </nav>
  );
}

export function html(config: DocsConfig, pages: Pages, index: number, dev: boolean, Mark?: ComponentType) {
  const base = basePath(config);
  const page = pages[index];
  const title = page?.title ?? 'Page not found';
  const description = page?.description ?? 'Check the address or select a page in the guide.';
  const url = page?.url ?? '/404.html';
  const home = url === '/';
  const markup = renderToStaticMarkup(
    <html lang="en" data-nd-look="paper" data-nd-scheme="system" data-dev={dev || undefined}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="Content-Security-Policy" content={pagePolicy} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{home ? config.name + ' · ' + description : title + ' · ' + config.name}</title>
        <meta name="description" content={description} />
        {page ? (
          <link rel="canonical" href={new URL(base + url, config.url).href} />
        ) : (
          <meta name="robots" content="noindex" />
        )}
        <link rel="icon" href={base + '/icon.svg'} type="image/svg+xml" />
        <script src={base + '/assets/boot.js'}></script>
        <link rel="stylesheet" href={base + '/assets/style.css'} />
        {page?.styles.map((name) => (
          <link key={name} rel="stylesheet" href={base + styleUrl(name)} />
        ))}
        <script type="module" src={base + '/assets/client.js'}></script>
      </head>
      <body>
        <a className="docs-skip" href="#docs:main">
          Skip to content
        </a>
        <Shell
          className="docs-shell"
          bar={
            <Bar
              brand={
                <a href={base + '/'}>
                  {Mark ? <Mark /> : null}
                  <span>{config.name}</span>
                </a>
              }
            >
              <Controls />
            </Bar>
          }
          rail={<Navigation pages={pages} current={url} base={base} />}
          panel={page?.headings.length ? <Contents page={page} /> : null}
          panelLabel="Contents"
        >
          <article id="docs:main" className="docs-page" tabIndex={-1} data-home={home || undefined}>
            <header>
              {page && !home ? <p className="docs-group">{groupOf(page)}</p> : null}
              <h1 id={page?.titleId}>{title}</h1>
              <p className="docs-summary">{description}</p>
            </header>
            {page ? (
              <>
                {page.body}
                <More previous={pages[index - 1]} next={pages[index + 1]} base={base} />
                <footer>
                  <a href={config.source + '/' + page.file.split('/').map(encodeURIComponent).join('/')}>
                    Source on GitHub
                  </a>
                  <a href={base + markdownUrl(url)}>This page as Markdown</a>
                </footer>
              </>
            ) : (
              <p>
                <a href={base + '/'}>Go to the home page</a>
              </p>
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
