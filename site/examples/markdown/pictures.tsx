import { Markdown, type MarkdownRules } from '@nodaic/chat/markdown';
import type { ReactElement } from 'react';

const text = `The runs of today:

![A list of four runs](runs.svg)

![A list of four runs that has no size](runs.svg?small)

![The state of the build](https://example.com/build.svg)`;

// Outside of the component, so that the text does not draw again.
const rules: MarkdownRules = {
  image: (address) => {
    if (address.startsWith('https://')) return { src: address, asks: true };
    const src = `/nodaic/pictures/${address}`;
    return { src, original: src, width: 960, height: 540 };
  },
};

export default function Pictures(): ReactElement {
  return <Markdown text={text} rules={rules} size="large" />;
}
