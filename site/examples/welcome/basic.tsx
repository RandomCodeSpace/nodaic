import { Prompts, Welcome } from '@nodaic/chat';
import { FileIcon, SearchIcon, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Start(): ReactElement {
  const [idea, setIdea] = useState('none');
  return (
    <Welcome title="How can I help?" description="Ask about your runs, files and invoices.">
      <Prompts
        title="Ideas"
        onSelect={setIdea}
        options={[
          { value: 'failed', label: 'Why did the last run fail?', icon: <SearchIcon /> },
          { value: 'unpaid', label: 'Show unpaid invoices', detail: 'Of this month', icon: <FileIcon /> },
          { value: 'notes', label: 'Write the release notes', detail: 'For version 2.4.0' },
        ]}
      />
      <Text tone="neutral" aria-live="polite">
        Idea: {idea}
      </Text>
    </Welcome>
  );
}
