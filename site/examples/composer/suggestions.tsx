import { Composer, Suggestions } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Commands(): ReactElement {
  return (
    <Suggestions
      triggers={[
        {
          char: '/',
          label: 'Commands',
          options: [
            { value: 'summary', label: 'Summary', detail: 'of this run' },
            { value: 'compare', label: 'Compare', detail: 'with the last run' },
          ],
        },
        {
          char: '@',
          label: 'People',
          options: [
            { value: 'amara', label: 'Amara Diallo' },
            { value: 'jon', label: 'Jon Bell' },
          ],
        },
      ]}
    >
      <Composer label="Comment" placeholder="Type / or @" />
    </Suggestions>
  );
}
