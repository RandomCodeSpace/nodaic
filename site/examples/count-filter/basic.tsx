import { CountFilter, Rows, Stack, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

type State = 'work' | 'danger' | 'success';
const runs: { id: string; title: string; state: State }[] = [
  { id: 'site', title: 'Publish the website', state: 'work' },
  { id: 'letter', title: 'Send the newsletter', state: 'danger' },
  { id: 'backup', title: 'Back up the database', state: 'success' },
  { id: 'bills', title: 'Check the invoices', state: 'success' },
];
const words = { work: 'running', danger: 'failed', success: 'ended' } as const;
const row = ({ id, title, state }: (typeof runs)[number]): RowItem => ({
  id,
  title,
  state: { tone: state, label: words[state] },
});
const count = (state: State): number => runs.filter((run) => run.state === state).length;

export default function Runs(): ReactElement {
  const [shown, setShown] = useState<State | null>(null);
  return (
    <Stack gap="s">
      <CountFilter
        label="Show only"
        options={[
          { value: 'work', label: words.work, count: count('work'), tone: 'work' },
          { value: 'danger', label: words.danger, count: count('danger'), tone: 'danger' },
          { value: 'success', label: words.success, count: count('success') },
        ]}
        value={shown}
        onValueChange={setShown}
      />
      <Rows label="Runs" fits rows={runs.filter(({ state }) => shown === null || state === shown).map(row)} />
    </Stack>
  );
}
