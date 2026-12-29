// An application as a user of the packages writes it. The types and the build must work.
import '@nodaic/ui/styles.css';
import '@nodaic/ui/paper.css';
import '@nodaic/ui/paper-fonts.css';
import { Button, Field, Segmented, Select, Table, TextInput, type Column } from '@nodaic/ui';
import { createRef } from 'react';
import { createRoot } from 'react-dom/client';

const button = createRef<HTMLButtonElement>();
const columns: readonly Column<{ id: string }>[] = [{ key: 'id', header: 'Name', cell: (row) => row.id }];

function save(size: 'small' | 'large'): void {
  document.title = size;
}

const root = document.getElementById('app');
if (root)
  createRoot(root).render(
    <>
      <Field label="Name">
        <TextInput required />
      </Field>
      <Select
        aria-label="Size"
        defaultValue="small"
        options={[
          { value: 'small', label: 'Small' },
          { value: 'large', label: 'Large' },
        ]}
        onValueChange={save}
      />
      <Segmented aria-label="View" options={[{ value: 'list', label: 'List' }]} defaultValue="list" />
      <Table caption="Files" columns={columns} rows={[{ id: 'a' }]} rowKey={(row) => row.id} />
      <Button ref={button} variant="primary">
        Save
      </Button>
    </>,
  );
