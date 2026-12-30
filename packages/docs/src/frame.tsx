// Makes the page of the Go program from the components, so the program has no HTML of its own that can become
// old: `pnpm --dir packages/docs assets`. `{{…}}` is the language of Go templates.
import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  Bar,
  Button,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  ExternalIcon,
  EyeIcon,
  EyeOffIcon,
  FileIcon,
  IconButton,
  MenuIcon,
  MinusIcon,
  MoonIcon,
  NavItem,
  NavList,
  PlusIcon,
  SearchIcon,
  SearchInput,
  Segmented,
  Shell,
  Spacer,
  SunIcon,
  SystemIcon,
  UploadIcon,
} from '@nodaic/ui';
import { pagePolicy } from './policy.ts';

const draw = (element: ReactElement): string => renderToStaticMarkup(element);

/** A place for a part of the template that React cannot write, for example a loop around an element. */
const places = new Map<string, string>();
function Go({ children }: { children: string }) {
  const name = `go-place-${String(places.size)}`;
  places.set(name, children);
  return <i id={name} />;
}
const fill = (html: string): string =>
  html.replaceAll(/<i id="(go-place-\d+)"><\/i>/g, (_, name: string) => fill(places.get(name) ?? ''));

function Named({ icon, name }: { icon: ReactNode; name: string }) {
  return (
    <>
      {icon}
      <span className="nd-hidden nd">{name}</span>
    </>
  );
}

const item = (current: boolean) => (
  <NavItem href="{{.URL}}" current={current}>
    {'{{.Title}}'}
  </NavItem>
);
/** One line of the navigation: a page, a group that is open, or a group with a link to its first page. */
const line = `{{if .Items}}<li><details class="docs-group-list"{{if .Open}} open{{end}}><summary>${draw(
  <ChevronRightIcon />,
)}<span>{{.Title}}</span></summary><ul>{{range .Items}}{{template "line" .}}{{end}}</ul></details></li>{{else if .Here}}${draw(
  item(true),
)}{{else if .Group}}${draw(
  <NavItem href="{{.URL}}" detail={<ChevronRightIcon />}>
    {'{{.Title}}'}
  </NavItem>,
)}{{else}}${draw(item(false))}{{end}}`;

const navigation = `{{range .Nav}}${draw(
  <NavList title="{{.Title}}">
    <Go>{'{{range .Items}}{{template "line" .}}{{end}}'}</Go>
  </NavList>,
)}{{end}}`;

const page = (
  // oxlint-disable-next-line jsx-a11y/lang -- the program writes the language here
  <html lang="{{.Language}}" data-nd-look="{{.Look}}" data-nd-scheme="{{.Scheme}}" data-root="{{.Root}}">
    <head>
      <meta charSet="utf-8" />
      <meta httpEquiv="Content-Security-Policy" content={pagePolicy} />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{'{{.HeadTitle}}'}</title>
      <Go>{'{{if .Description}}<meta name="description" content="{{.Description}}"/>{{end}}'}</Go>
      <Go>
        {
          '{{if .Canonical}}<link rel="canonical" href="{{.Canonical}}"/>{{end}}{{if .Missing}}<meta name="robots" content="noindex"/>{{end}}'
        }
      </Go>
      <Go>{'{{if .Icon}}<link rel="icon" href="{{.Icon}}"/>{{end}}'}</Go>
      <script src="{{.Root}}assets/boot.js"></script>
      <link rel="stylesheet" href="{{.Root}}assets/style.css" />
      <Go>{'{{range .Styles}}<link rel="stylesheet" href="{{.}}"/>{{end}}'}</Go>
      <script type="module" src="{{.Root}}assets/client.js"></script>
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
              <a href="{{.Root}}{{.Index}}">
                <Go>{'{{.Mark}}'}</Go>
                <span>{'{{.Site}}'}</span>
              </a>
            }
          >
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
          </Bar>
        }
        rail={
          <>
            {/* The browser closes the drawer. `frame` writes the id of the rail. */}
            <IconButton
              label="Close navigation"
              size="small"
              className="docs-close"
              popoverTarget="docs:rail"
              popoverTargetAction="hide"
            >
              <CloseIcon />
            </IconButton>
            <Go>{navigation}</Go>
          </>
        }
        panel={
          <Go>
            {`{{if .Contents}}${draw(
              <nav aria-labelledby="docs:contents" className="docs-toc">
                <h2 id="docs:contents" className="nd-rail-title nd">
                  On this page
                </h2>
                <ol>
                  <Go>
                    {
                      '{{range $i, $h := .Contents}}<li data-level="{{$h.Level}}"><a href="#{{$h.ID}}"{{if not $i}} aria-current="location"{{end}}>{{$h.Title}}</a></li>{{end}}'
                    }
                  </Go>
                </ol>
              </nav>,
            )}{{end}}`}
          </Go>
        }
        panelLabel="Contents"
      >
        <article id="docs:main" className="docs-page" tabIndex={-1}>
          <Go>
            {
              '{{if .Title}}<header>{{if .Group}}<p class="docs-group">{{.Group}}</p>{{end}}<h1{{if .TitleID}} id="{{.TitleID}}"{{end}}>{{.Title}}</h1>{{if .Summary}}<p class="docs-summary">{{.Summary}}</p>{{end}}</header>{{end}}{{.Body}}'
            }
          </Go>
          <Go>
            {`{{if or .Previous .Next}}<nav class="docs-more" aria-label="More pages">{{with .Previous}}${draw(
              <a rel="prev" href="{{.URL}}">
                <ArrowLeftIcon />
                <span>
                  <small>Previous</small> {'{{.Title}}'}
                </span>
              </a>,
            )}{{end}}{{with .Next}}${draw(
              <a rel="next" href="{{.URL}}">
                <span>
                  <small>Next</small> {'{{.Title}}'}
                </span>
                <ArrowRightIcon />
              </a>,
            )}{{end}}</nav>{{end}}`}
          </Go>
          <footer>
            <Go>
              {
                '{{if .Source}}<a href="{{.Source}}">Source of this page</a>{{end}}{{if .Markdown}}<a href="{{.Markdown}}">This page as Markdown</a>{{end}}{{if .Copyright}}<small>{{.Copyright}}</small>{{end}}'
              }
            </Go>
          </footer>
        </article>
      </Shell>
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
    </body>
  </html>
);

/** The text of `cli/internal/site/frame.gohtml`. */
export function frame(): string {
  const drawn = fill(draw(page));
  const rail = /<section id="([^"]+)" popover=/.exec(drawn)?.[1];
  if (rail === undefined) throw new Error('The page has no navigation.');
  const html = drawn
    .replace('popoverTarget="docs:rail"', `popovertarget="${rail}"`)
    .replace('popovertarget="docs:rail"', `popovertarget="${rail}"`)
    // Each list of the navigation has its own number.
    .replaceAll(
      /(<nav aria-labelledby=")[^"]+(" class="nd-nav-list nd"><h2 id=")[^"]+"/g,
      '$1docs:nav{{.ID}}$2docs:nav{{.ID}}"',
    )
    // The author can permit more servers for pictures.
    .replace('img-src &#x27;self&#x27;', '{{.Pictures}}')
    // A page without headings has no contents.
    .replace(' data-panel="true"', '{{if .Contents}} data-panel="true"{{end}}')
    .replace(/<aside.*?<\/aside>/s, '{{if .Contents}}$&{{end}}');
  return `{{define "line"}}${fill(line)}{{end}}<!doctype html>${html}\n`;
}

/** The icons of Nodaic with the names that a MkDocs page uses: `cli/internal/site/icons.json`. */
export function icons(): string {
  const names = {
    'arrow-down': ArrowDownIcon,
    'arrow-left': ArrowLeftIcon,
    'arrow-right': ArrowRightIcon,
    'arrow-up': ArrowUpIcon,
    check: CheckIcon,
    'chevron-down': ChevronDownIcon,
    'chevron-right': ChevronRightIcon,
    close: CloseIcon,
    'content-copy': CopyIcon,
    pencil: EditIcon,
    'open-in-new': ExternalIcon,
    eye: EyeIcon,
    'eye-off': EyeOffIcon,
    file: FileIcon,
    menu: MenuIcon,
    minus: MinusIcon,
    'weather-night': MoonIcon,
    plus: PlusIcon,
    magnify: SearchIcon,
    'weather-sunny': SunIcon,
    monitor: SystemIcon,
    upload: UploadIcon,
  };
  const all = Object.fromEntries(Object.entries(names).map(([name, Icon]) => [name, draw(<Icon />)]));
  return `${JSON.stringify(all, undefined, 2)}\n`;
}
