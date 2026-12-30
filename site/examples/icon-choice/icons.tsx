import type { ReactElement } from 'react';

/** Your application has the icons, for example from a library. */
const paths = {
  Folder:
    'M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2.5h8.8A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z',
  Star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.8l-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z',
  Heart:
    'M12 20s-7.5-4.6-9-9.2C1.9 7.3 4.2 4.5 7.3 4.500c2 0 3.7 1.1 4.7 2.9 1-1.8 2.7-2.9 4.7-2.9 3.1 0 5.4 2.8 4.3 6.300C19.5 15.4 12 20 12 20z',
  House: 'M4 11l8-7 8 7v8.5a1 1 0 0 1-1 1h-4.500V14h-5v6.500H5a1 1 0 0 1-1-1z',
  Book: 'M12 6.500C10 5 7 4.5 3.5 4.500v13.500C7 18 10 18.5 12 20c2-1.5 5-2 8.5-2V4.500C17 4.5 14 5 12 6.500zM12 6.500V20',
  Camera:
    'M4 8h3.500l1.5-2.500h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  Music:
    'M9 17.500V5.500l10.5-2v12M9 17.500a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19.5 15.500a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  Flag: 'M5 21V4M5 4.500c5-2.5 8 2.5 14 0V14c-6 2.5-9-2.5-14 0',
  Bolt: 'M13 3L5 13.500h6L10.5 21 19 10h-6.500z',
  Leaf: 'M5 19c0-9 5-14 15-14 0 10-5 15-13 14M5 21c1-5 4-8.5 9-10.5',
  Clock: 'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0zM12 7v5l3.5 2',
  Lock: 'M6 11h12a1 1 0 0 1 1 1v7.500a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1zM8 11V8a4 4 0 0 1 8 0v3',
  Chart: 'M4 4v16h16.500M8 16v-4M12.5 16V7.500M17 16v-6',
  Code: 'M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5',
  Mail: 'M4 5.500h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3.5 7l8.5 6 8.5-6',
  Moon: 'M20 14.500A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500z',
  Pin: 'M12 21s7-6 7-11.500a7 7 0 0 0-14 0C5 15 12 21 12 21zM14.5 9.500a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  Sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M5.3 18.700l1.4-1.400M17.3 6.700l1.4-1.4',
  Tag: 'M4 4h7.500l8.5 8.5-7.5 7.500L4 11.500zM8.5 8.500v.1',
} as const;

export const icons = Object.entries(paths).map(([label, path]) => ({
  value: label.toLowerCase(),
  label,
  icon: <Drawing path={path} />,
}));

function Drawing({ path }: { path: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}
