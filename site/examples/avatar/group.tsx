import { Avatar, AvatarGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

const team = ['Amara Diallo', 'Jon Bell', 'Priya Nair', 'Mateo Cruz', 'Lin Wei', 'Sara Holm'];

export default function Team(): ReactElement {
  return (
    <AvatarGroup label="Team" max={4} moreLabel="more people">
      {team.map((name) => (
        <Avatar key={name} name={name} />
      ))}
    </AvatarGroup>
  );
}
