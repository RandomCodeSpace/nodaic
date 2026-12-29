// An answer with each part of a rich text. The tests make pictures of it.
import {
  DescriptionList,
  EyeIcon,
  FileLink,
  ImageIcon,
  List,
  ListItem,
  Note,
  Prose,
  ProseImage,
  ProseTable,
  Tag,
  Text,
} from '@nodaic/ui';
import type { ReactElement } from 'react';
import { Message } from '../src/index.ts';

const chart = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120"><rect width="320" height="120" fill="#dde"/><path d="M10 100L90 60L170 80L310 20" stroke="#235" fill="none" stroke-width="3"/></svg>')}`;

export function Rich(): ReactElement {
  return (
    <Message from="assistant" author="Assistant">
      <Prose compact>
        <h2>What changed</h2>
        <p>
          The file <FileLink path="src/total.ts" /> had <del>two faults</del> <strong>one fault</strong>, and{' '}
          <FileLink path="src/reports/very-long-folder/monthly-credit-note-report.test.tsx" /> tests it. The
          file <FileLink path="old.ts" missing /> is not there, and <FileLink path="new.ts" busy /> opens now.
        </p>
        <ul>
          <li>
            The sum uses <code>amount</code> and not <code>total</code>.
          </li>
          <li>A second line</li>
        </ul>
        <ol>
          <li>First</li>
          <li>Second</li>
        </ol>
        <h3>The months</h3>
        <ProseTable>
          <thead>
            <tr>
              {['Month', 'File', 'Invoices', 'Credit notes', 'Difference', 'Responsible person'].map(
                (name) => (
                  <th key={name}>{name}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {['January', 'February', 'March'].map((month) => (
              <tr key={month}>
                <td>{month}</td>
                <td>
                  <FileLink path={`src/reports/${month.toLowerCase()}.ts`} />
                </td>
                <td>1,204.00</td>
                <td>−52.10</td>
                <td>0.00</td>
                <td>Ada Lovelace</td>
              </tr>
            ))}
          </tbody>
        </ProseTable>
        <Note tone="warning" title="Make a copy first" icon={<ImageIcon />}>
          The change is final.
        </Note>
        <p>The chart:</p>
        <ProseImage src={chart} alt="Totals of three months" width={320} height={120} />
        <p>The end of the text.</p>
      </Prose>
      <Text caption>Findings</Text>
      <List compact marks="word">
        <ListItem mark={<Tag tone="danger">High</Tag>} title="The total has a wrong sign" />
        <ListItem
          mark={<Tag>Low</Tag>}
          title="The title of the report is long, so that it needs a second line on a small screen"
        >
          In the first page
        </ListItem>
      </List>
      <List compact>
        <ListItem mark={<EyeIcon />} title="Read the report" />
      </List>
      <DescriptionList
        compact
        items={[
          { key: 'a', label: 'Branch', value: 'main' },
          { key: 'b', label: 'Responsible', value: 'Ada Lovelace' },
        ]}
      />
      <Prose compact quiet>
        <h3>Thoughts</h3>
        <p>The sign of a credit note is not the same in the two files.</p>
      </Prose>
    </Message>
  );
}
