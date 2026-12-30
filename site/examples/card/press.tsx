import { Card, CloseIcon, Grid, IconButton, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const all = [
  { name: 'Harbor', text: 'Four services. The last release was on Monday.' },
  { name: 'Lighthouse', text: 'One service. Nothing changed this week.' },
];

export default function Projects(): ReactElement {
  const [shown, setShown] = useState(all);
  const [open, setOpen] = useState('nothing');
  return (
    <>
      <Grid>
        {shown.map((project) => (
          <Card
            key={project.name}
            title={project.name}
            onClick={() => setOpen(project.name)}
            aside={
              <IconButton
                size="small"
                label={`Hide ${project.name}`}
                onClick={() => setShown(shown.filter((one) => one !== project))}
              >
                <CloseIcon />
              </IconButton>
            }
          >
            <Text>{project.text}</Text>
          </Card>
        ))}
      </Grid>
      <Text>Open: {open}</Text>
    </>
  );
}
