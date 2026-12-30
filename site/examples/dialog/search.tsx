import {
  Button,
  Dialog,
  Dot,
  EmptyState,
  Row,
  RowGroup,
  RowList,
  SearchFilter,
  SearchInput,
  Stack,
  Text,
  type Tone,
} from '@nodaic/ui';
import { useRef, useState, type KeyboardEvent, type ReactElement } from 'react';

const projects: readonly { name: string; tone: Tone }[] = [
  { name: 'Website', tone: 'info' },
  { name: 'Online shop', tone: 'success' },
];
const documents = [
  { name: 'Release notes', project: 'Website' },
  { name: 'Report of March', project: 'Online shop' },
  { name: 'List of servers', project: 'Website' },
];
const settings = ['Notices', 'Language', 'Shortcuts'];

export default function SearchAll(): ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [project, setProject] = useState<(typeof projects)[number]>();
  const [last, setLast] = useState('nothing');
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const has = (name: string): boolean => name.toLowerCase().includes(query.trim().toLowerCase());
  const take = (name: string): void => {
    setLast(name);
    setOpen(false);
  };
  // The arrow keys go from the field into the rows, and back.
  const move = (event: KeyboardEvent): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const rows = [...(results.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const next =
      rows.findIndex((row) => row === document.activeElement) + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) field.current?.focus();
    else rows[Math.min(next, rows.length - 1)]?.focus();
  };

  const found = [
    {
      title: 'Projects',
      rows: project
        ? []
        : projects
            .filter(({ name }) => has(name))
            .map((one) => (
              <Row
                key={one.name}
                mark={<Dot tone={one.tone} />}
                end="Search in it"
                onClick={() => {
                  setProject(one);
                  setQuery('');
                  field.current?.focus();
                }}
              >
                {one.name}
              </Row>
            )),
    },
    {
      title: 'Documents',
      rows: documents
        .filter((one) => has(one.name) && (!project || one.project === project.name))
        .map((one) => (
          <Row key={one.name} end={one.project} onClick={() => take(one.name)}>
            {one.name}
          </Row>
        )),
    },
    {
      title: 'Settings',
      rows: project
        ? []
        : settings.filter(has).map((name) => (
            <Row key={name} onClick={() => take(name)}>
              {name}
            </Row>
          )),
    },
  ].filter(({ rows }) => rows.length > 0);

  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>Search in everything</Button>}
        open={open}
        onOpenChange={setOpen}
        onClosed={() => {
          setQuery('');
          setProject(undefined);
        }}
        aria-label="Search in everything"
        search={
          <SearchInput
            ref={field}
            label="Search"
            placeholder={project ? 'Search in this project' : 'Search in everything'}
            filter={
              project && (
                <SearchFilter
                  label={project.name}
                  mark={<Dot tone={project.tone} />}
                  onRemove={() => setProject(undefined)}
                />
              )
            }
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Backspace' && query === '') setProject(undefined);
              else move(event);
            }}
          />
        }
        results={{ ref: results, onKeyDown: move }}
        hints={[
          { keys: '↑ ↓', label: 'Move' },
          { keys: 'Enter', label: 'Open' },
          { keys: 'Esc', label: 'Close' },
        ]}
      >
        {found.length > 0 ? (
          <RowList label="Results">
            {found.map(({ title, rows }) => (
              <RowGroup key={title} title={title} fixed>
                {rows}
              </RowGroup>
            ))}
          </RowList>
        ) : (
          <EmptyState title="Nothing found">Use a different word.</EmptyState>
        )}
      </Dialog>
      <Text tone="neutral">Opened: {last}</Text>
    </Stack>
  );
}
