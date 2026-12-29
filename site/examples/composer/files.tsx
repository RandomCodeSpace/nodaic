import { Composer, FileCard } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

export default function Files(): ReactElement {
  const [files, setFiles] = useState([{ name: 'error.log', size: 12_400 }]);
  return (
    <Composer
      label="Message with files"
      placeholder="Add a log or a picture"
      accept=".log,.txt,image/*"
      onFiles={(added) => setFiles((now) => [...now, ...added.map(({ name, size }) => ({ name, size }))])}
      onSend={() => setFiles([])}
      attachments={
        files.length > 0
          ? files.map((file, index) => (
              <FileCard
                key={file.name}
                name={file.name}
                size={file.size}
                onRemove={() => setFiles(files.filter((_, other) => other !== index))}
              />
            ))
          : null
      }
    />
  );
}
