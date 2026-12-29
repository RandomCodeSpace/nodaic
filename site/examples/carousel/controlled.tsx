import { Carousel, Stat, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Report(): ReactElement {
  const [slide, setSlide] = useState(0);
  return (
    <>
      <Carousel label="Report of December" value={slide} onValueChange={setSlide}>
        <Stat key="runs" label="Runs" value="612" />
        <Stat key="passed" label="Passed" value="96%" />
      </Carousel>
      <Text tone="neutral">Page {slide + 1} of the report</Text>
    </>
  );
}
