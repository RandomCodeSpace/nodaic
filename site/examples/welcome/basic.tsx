import { Prompts, Welcome } from '@nodaic/chat';
import { FileIcon, SearchIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Start(): ReactElement {
  return (
    <Welcome title="How can I help?" description="Ask about your runs, files and invoices.">
      <Prompts
        title="Ideas"
        options={[
          { value: 'failed', label: 'Why did the last run fail?', icon: <SearchIcon /> },
          { value: 'unpaid', label: 'Show unpaid invoices', detail: 'Of this month', icon: <FileIcon /> },
          { value: 'notes', label: 'Write the release notes', detail: 'For version 2.4.0' },
        ]}
      />
    </Welcome>
  );
}
