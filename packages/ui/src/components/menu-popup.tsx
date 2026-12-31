import { useMemo, type ReactElement } from 'react';
import { IconButton } from './button.tsx';
import { CloseButton } from './close-button.tsx';
import { ArrowLeftIcon } from './icons.tsx';
import { menuCode } from './menu-code.ts';
import type { MenuPopupProps } from './menu-list.tsx';
import { usePortalContainer } from './theme.tsx';
import { useWords } from './words.tsx';

function Back({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <IconButton label={useWords().back} tone="neutral" className="nd-menu-back nd" onClick={onClick}>
      <ArrowLeftIcon />
    </IconButton>
  );
}

function Close({ onClick }: { onClick: () => void }): ReactElement {
  return <CloseButton className="nd-modal-close nd" onClick={onClick} />;
}

/** The list of an open menu, as soon as its code is here. A menu that is open from the start waits for it. */
export function MenuPopup(props: Omit<MenuPopupProps, 'host'>): ReactElement | null {
  const code = menuCode.use(true);
  const container = usePortalContainer();
  const host = useMemo(() => ({ container, Back, Close }), [container]);
  return code ? <code.MenuPopup {...props} host={host} /> : null;
}
