import { AlertIcon, CheckIcon, PinIcon, Rows, type RowSection } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const sections: RowSection[] = [
  {
    id: 'pins',
    title: 'Pinned',
    icon: <PinIcon />,
    look: 'tray',
    rows: [{ id: 'plan', title: 'Plan for the summer', end: '12' }],
  },
  {
    id: 'all',
    title: 'All',
    folds: true,
    count: '2',
    rows: [
      {
        id: 'release',
        title: 'Release 4.2',
        tile: { text: 'R', series: 2 },
        detail: '1 of 2 done',
        meter: {
          states: [
            { value: 'done', label: 'done', tone: 'success' },
            { value: 'failed', label: 'failed', tone: 'danger' },
          ],
          items: ['done', 'failed'],
        },
        rows: [
          { id: 'build', title: 'Build', mark: { icon: <CheckIcon />, tone: 'success', label: 'Done' } },
          {
            id: 'test',
            title: 'Test',
            mark: { icon: <AlertIcon />, tone: 'danger', label: 'Failed' },
            end: { text: 'Failed', tone: 'danger' },
            look: 'strong',
          },
        ],
      },
      { id: 'notes', title: 'Notes', tile: { text: 'N', series: 4 }, detail: 'documents' },
    ],
  },
];

export default function Work(): ReactElement {
  const [open, setOpen] = useState('test');
  return (
    <div className="example-rows">
      <Rows label="Work" sections={sections} cards current={open} onOpen={setOpen} />
    </div>
  );
}
