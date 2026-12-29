'use client';

import { IconButton, Menu } from '@nodaic/ui';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { MoreIcon } from './icons.tsx';
import { useChatWords } from './words.tsx';

export interface ComposerTool {
  /** A unique key. */
  id: string;
  /** The tool in the line below the text, for example a `Button`. */
  button: ReactNode;
  /** The same tool in the menu, for example a `MenuItem`. It shows there when the line has no room. */
  item: ReactNode;
}

/**
 * The tools are in a box of one line. What has no room goes to a second line, which nobody sees. So the browser does the
 * work, and the script only looks which ones are there.
 */
export function ComposerTools({ tools }: { tools: readonly ComposerTool[] }): ReactElement {
  const words = useChatWords();
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(tools.length);
  const names = tools.map(({ id }) => id).join('\n');
  useEffect(() => {
    const element = box.current;
    if (!element || names === '') return undefined;
    const all = [...element.querySelectorAll<HTMLElement>(':scope > .nd-composer-tool')];
    const look = (): void => {
      const top = all[0]?.offsetTop ?? 0;
      const out = all.findIndex((tool) => tool.offsetTop > top || tool.offsetWidth > element.clientWidth + 1);
      setRoom(out < 0 ? all.length : out);
    };
    const observer = new ResizeObserver(look);
    for (const target of [element, ...all]) observer.observe(target);
    return () => observer.disconnect();
  }, [names]);
  const rest = tools.slice(room);
  return (
    <>
      {rest.length > 0 ? (
        <Menu
          trigger={
            <IconButton label={words.moreTools}>
              <MoreIcon />
            </IconButton>
          }
        >
          {rest.map(({ id, item }) => (
            <ToolItem key={id}>{item}</ToolItem>
          ))}
        </Menu>
      ) : null}
      <div ref={box} className="nd-composer-tools nd">
        {tools.map(({ id, button }, index) => (
          <div key={id} className="nd-composer-tool nd" data-out={index >= room ? '' : undefined}>
            {button}
          </div>
        ))}
      </div>
    </>
  );
}

/** Only for the key. */
function ToolItem({ children }: { children: ReactNode }): ReactNode {
  return children;
}
