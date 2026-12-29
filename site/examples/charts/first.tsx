import { Chart } from '@nodaic/graph/charts';
import { Stack, Text } from '@nodaic/ui';
import { useState } from 'react';

const categories = ['January', 'February', 'March', 'April', 'May', 'June'];
const runs = [120, 180, 150, 210, 260, 240];

export default function First() {
  const [row, setRow] = useState<number | null>(null);
  return (
    <Stack>
      <Chart
        kind="bar"
        title="Runs and faults"
        xTitle="Month"
        yTitle="Number"
        categories={categories}
        series={[
          { name: 'Runs', values: runs },
          { name: 'Faults', values: [12, 24, null, 30, 21, 8] },
        ]}
        selected={row}
        onSelectedChange={setRow}
      />
      <Text>
        {row === null
          ? 'Press a month in the chart.'
          : `${String(categories[row])} has ${String(runs[row])} runs.`}
      </Text>
    </Stack>
  );
}
