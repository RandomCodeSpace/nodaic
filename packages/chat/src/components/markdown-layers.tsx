'use client';

import { MenuGroup, MenuItem, SharedMenu, useMenu, type MenuLink } from '@nodaic/ui';
import { ListTip, safeHref, tipAttribute, type MenuButton } from '@nodaic/ui/internal';
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { MarkdownLink } from './markdown-rules.tsx';
import { useMarkdownWords } from './markdown-words.tsx';

// The list of a word with more targets, and the tip with facts. One of each serves all words below a `MarkdownProvider`. They
// are there from the first word on that needs them, and they have no element until they open.

interface Host {
  menu: MenuLink;
  /** The name of the tip */
  tip: string;
  links: Map<string, MarkdownLink>;
  /** A word needs the layers. */
  start: () => void;
}

const Hosts = createContext<Host | undefined>(undefined);
const keyAttribute = 'data-nd-word';

const isOutside = (href: string): boolean => /^\s*(?:https?:|\/\/)/i.test(href);

/** The word that opened the list. The list is gone when its choice runs, and the word has no focus. */
function openChoice({ menu }: Host, key: string, onOpen: (from: HTMLElement) => void): void {
  const { 'data-nd-menu': name } = menu.button(key);
  const word = document.querySelector<HTMLElement>(`[data-nd-menu="${CSS.escape(name)}"]`);
  onOpen(word ?? document.body);
}

function Layers({ host }: { host: Host }): ReactElement {
  const words = useMarkdownWords();
  const { menu, tip, links } = host;
  return (
    <>
      <SharedMenu menu={menu}>
        {(key) => {
          const { choices = [], choicesLabel = words.choices } = links.get(key) ?? {};
          return (
            <MenuGroup label={choicesLabel}>
              {choices.map(({ label, href, onOpen, icon, detail }, at) => {
                const address = safeHref(href);
                const look = { icon, detail };
                // Two files can have the same name.
                const id = `${String(at)} ${label}`;
                if (address === undefined)
                  return (
                    <MenuItem
                      key={id}
                      {...look}
                      movesFocus
                      onClick={onOpen && (() => openChoice(host, key, onOpen))}
                      disabled={!onOpen}
                    >
                      {label}
                    </MenuItem>
                  );
                return (
                  <MenuItem
                    key={id}
                    {...look}
                    href={address}
                    {...(isOutside(address) && { target: '_blank' })}
                    movesFocus={onOpen !== undefined}
                    onClick={(event) => {
                      if (!onOpen || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      event.preventDefault();
                      openChoice(host, key, onOpen);
                    }}
                  >
                    {label}
                  </MenuItem>
                );
              })}
            </MenuGroup>
          );
        }}
      </SharedMenu>
      <ListTip
        name={tip}
        side="top"
        textOf={() => ''}
        factsOf={(element) => {
          const facts = links.get(element.getAttribute(keyAttribute) ?? '')?.tip;
          return typeof facts === 'function' ? facts() : facts;
        }}
      />
    </>
  );
}

export function LayerHost({ children }: { children: ReactNode }): ReactElement {
  const menu = useMenu();
  const [isUsed, setUsed] = useState(false);
  const host = useMemo<Host>(
    () => ({ menu, tip: `${menu.id}tip`, links: new Map(), start: () => setUsed(true) }),
    [menu],
  );
  return (
    <Hosts.Provider value={host}>
      {children}
      {isUsed ? <Layers host={host} /> : null}
    </Hosts.Provider>
  );
}

/** What the control of a word gets for its list and its tip. */
export type WordLayers = Partial<MenuButton> &
  Partial<Record<typeof tipAttribute | typeof keyAttribute, string>>;

function Hosted({
  link,
  host,
  children,
}: {
  link: MarkdownLink;
  host: Host;
  children: (layers: WordLayers) => ReactElement;
}): ReactElement {
  const key = useId();
  // Before the first picture, so that the first press or hover counts
  useLayoutEffect(() => {
    host.links.set(key, link);
    host.start();
    return () => void host.links.delete(key);
  }, [host, key, link]);
  return children({
    ...(link.choices && host.menu.button(key)),
    ...(link.tip !== undefined && { [tipAttribute]: host.tip, [keyAttribute]: key }),
  });
}

/** Joins a word with the one list and the one tip of its page. Without a provider, the word has its own ones. */
export function LayeredWord({
  link,
  children,
}: {
  link: MarkdownLink;
  children: (layers: WordLayers) => ReactElement;
}): ReactElement {
  const host = useContext(Hosts);
  if (host)
    return (
      <Hosted link={link} host={host}>
        {children}
      </Hosted>
    );
  return (
    <LayerHost>
      <LayeredWord link={link}>{children}</LayeredWord>
    </LayerHost>
  );
}
