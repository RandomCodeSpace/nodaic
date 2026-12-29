import { Carousel, Note } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tips(): ReactElement {
  return (
    <Carousel label="Tips">
      <Note key="search" title="Search">
        Press the slash key to search.
      </Note>
      <Note key="logs" title="Logs">
        Open a step to see its log.
      </Note>
      <Note key="retry" title="Retry">
        Run only the steps that failed.
      </Note>
    </Carousel>
  );
}
