import { CodeView, Tabs } from '@nodaic/ui';
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import './height.css';

const files = {
  'cart.ts': Array.from({ length: 900 }, (_, at) => `addToCart(${String(at)});`),
  'store.ts': Array.from({ length: 700 }, (_, at) => `save(${String(at)});`),
};

type Name = keyof typeof files;

export default function Place(): ReactElement {
  const [name, setName] = useState<Name>('cart.ts');
  const places = useRef(new Map<Name, number>([['cart.ts', 4250]]));
  const box = useRef<HTMLDivElement>(null);

  // Before the browser draws, so nobody sees the start of the file.
  useLayoutEffect(() => {
    box.current?.scrollTo({ top: places.current.get(name) ?? 0 });
  }, [name]);

  useEffect(() => {
    const element = box.current;
    const keep = (): void => {
      if (element) places.current.set(name, element.scrollTop);
    };
    element?.addEventListener('scroll', keep);
    return () => element?.removeEventListener('scroll', keep);
  }, [name]);

  return (
    <Tabs
      label="Files"
      value={name}
      onValueChange={setName}
      options={(['cart.ts', 'store.ts'] as const).map((value) => ({
        value,
        label: value,
        content: (
          <CodeView
            label={value}
            className="code-view-example"
            code={files[value]}
            {...(value === name && { scrollRef: box })}
          />
        ),
      }))}
    />
  );
}
