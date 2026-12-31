import { useEffect, useMemo, type ReactElement } from 'react';
import { IconButton } from './button.tsx';
import { CloseButton } from './close-button.tsx';
import { ArrowLeftIcon } from './icons.tsx';
import { menuCode } from './menu-code.ts';
import type { MenuPopupProps } from './menu-list.tsx';
import { onSomethingElse } from './something-else.ts';
import { usePortalContainer } from './theme.tsx';
import { useHidden } from './use-hidden.ts';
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
  const isHere = code !== undefined;
  const container = usePortalContainer();
  const { latestRef } = props.shown;
  // Only a menu that the application opened comes here before its code. A person who does something else closes it, as with
  // an open menu.
  useEffect(() => {
    if (isHere) return undefined;
    return onSomethingElse(() => void latestRef.current(null, 'outside'));
  }, [isHere, latestRef]);
  // The list closes itself.
  useHidden(() => {
    if (!isHere) latestRef.current(null, 'hidden');
  });
  const host = useMemo(() => ({ container, Back, Close }), [container]);
  return code ? <code.MenuPopup {...props} host={host} /> : null;
}
