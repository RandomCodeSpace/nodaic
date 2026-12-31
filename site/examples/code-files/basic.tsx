import {
  Button,
  Checkbox,
  CodeFiles,
  SearchInput,
  Stack,
  Text,
  type CodeFile,
  type CodeFilesControl,
  type DiffLine,
} from '@nodaic/ui';
import { useMemo, useRef, useState, type ReactElement } from 'react';
import './height.css';

const parts = ['cart', 'order', 'label', 'price', 'store'];

/** 100 files with some thousand lines. */
const changed: CodeFile[] = Array.from({ length: 100 }, (_, index) => {
  const name = `${parts[index % parts.length] ?? ''}-${String(index + 1)}`;
  const hunks = Array.from({ length: 1 + (index % 7) }, (_hunk, part) => {
    const start = part * 40 + 12;
    const lines: DiffLine[] = [
      { kind: 'context', text: `export function ${parts[part % 5] ?? ''}(items: Item[]): number {` },
      { kind: 'removed', text: `  return items.length * ${String(index)};` },
      { kind: 'added', text: `  const all = items.filter((item) => item.count > ${String(index)});` },
      { kind: 'added', text: `  return all.length * ${String(index)};` },
      { kind: 'context', text: '}' },
    ];
    return { oldStart: start, newStart: start + part, lines };
  });
  return { path: `src/${name}.ts`, hunks };
});

export default function Basic(): ReactElement {
  const [viewed, setViewed] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState('');
  const [result, setResult] = useState({ at: 0, count: 0 });
  const control = useRef<CodeFilesControl>(null);
  const files = useMemo(
    () => changed.map((file) => (viewed.has(file.path) ? Object.assign({ viewed: true }, file) : file)),
    [viewed],
  );
  const find = (text: string, step?: 1 | -1): void =>
    setResult(control.current?.find(text, step) ?? { at: 0, count: 0 });
  const toggle = ({ path }: CodeFile): ReactElement => (
    <Checkbox
      checked={viewed.has(path)}
      onCheckedChange={(isViewed) => {
        const next = new Set(viewed);
        if (isViewed) next.add(path);
        else next.delete(path);
        setViewed(next);
      }}
    >
      Viewed
    </Checkbox>
  );
  return (
    <Stack>
      <Stack direction="row" align="center" wrap>
        <SearchInput
          label="Find in all files"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            find(event.target.value);
          }}
        />
        <Button disabled={result.count === 0} onClick={() => find(query, 1)}>
          Next match
        </Button>
        <Button onClick={() => control.current?.nextChange()}>Next change</Button>
        <Button onClick={() => control.current?.goTo('src/store-80.ts', 52)}>Go to file 80</Button>
        <Text>{query === '' ? '' : `${String(result.at)} of ${String(result.count)}`}</Text>
      </Stack>
      <CodeFiles
        label="Changes"
        className="code-files-example"
        files={files}
        control={control}
        aside={toggle}
      />
    </Stack>
  );
}
